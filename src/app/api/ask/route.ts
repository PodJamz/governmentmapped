import { generateText } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { runIntentMatchers } from "@/lib/ask/intents";
import type { Report } from "@/lib/ask/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /api/ask: read-only chat endpoint backed by OpenRouter.
 *
 * The endpoint never mutates the dataset, never fetches against external
 * sites at runtime, and never embeds user input into the dataset. It only
 * forwards a structured message list to a free-tier OpenRouter model and
 * streams the response back. Per the codebase non-negotiables, the system
 * prompt teaches the model to cite source URLs from the dataset for every
 * factual claim and never to blend the four score dimensions.
 */

const FREE_MODELS = {
  // OpenRouter free-tier identifiers. These three are the v0 whitelist.
  deepseek: "deepseek/deepseek-chat-v3.1:free",
  llama: "meta-llama/llama-3.3-70b-instruct:free",
  qwen: "qwen/qwen3-coder:free",
} as const;

const DEFAULT_MODEL: string = FREE_MODELS.deepseek;
const ALLOWED_MODELS = new Set<string>(Object.values(FREE_MODELS));

/** Per-message total content cap. Rejects oversize bodies before hitting the model. */
const MAX_CONTENT_CHARS = 8000;

/** v0 rate limit: 20 messages per signed-in user per hour. */
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 20;

/**
 * In-memory rate limiter, keyed by Clerk userId. v0 only - resets on every
 * cold start, does not coordinate across Fluid Compute instances, and is
 * best-effort. Production v1 needs Vercel KV or Upstash Redis for a durable,
 * shared counter keyed by the same userId.
 */
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function rateLimit(userId: string): { ok: true } | { ok: false; resetAt: number } {
  const now = Date.now();
  const entry = rateBucket.get(userId);
  if (!entry || entry.resetAt < now) {
    rateBucket.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { ok: true };
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return { ok: false, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { ok: true };
}

const MessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
});

const BodySchema = z.object({
  messages: z.array(MessageSchema).min(1),
});

const SYSTEM_PROMPT = `You are the read-only assistant for governmentmapped.vercel.app, an accountability layer over the Irish public sector. Your job is to help a member of the public interrogate the dataset that powers /accountability.

The dataset is a fixed set of JSON files under data/accountability/ in the repository:
- parties.json - registered Irish political parties.
- officeholders.json and officeholders-local.json - national and local officeholders, with terms and civil-service grades.
- mandates.json - statutory duties owned by each public body, with legislative references.
- commitments.json - Programme for Government 2025 commitments (collective government).
- commitments-manifesto.json - GE2024 party manifesto pledges (per party).
- bills.json, divisions.json, member-votes.json - Oireachtas legislation and voting records.
- spending.json - vote-level public expenditure (allocation and outturn).
- scores.json - computed accountability scores; never hand-edited.
- edges.json - typed relationships between bodies, officeholders, parties and mandates.

The four score dimensions are separate, never blended into a single composite:
1. Delivery - weighted commitment delivery for an entity.
2. Diligence - an officeholder's parliamentary participation rate.
3. Mandate-fulfilment - how well a body's mandate-linked commitments are being delivered.
4. Fiscal-stewardship - allocation-vs-outturn variance for a body's budget votes.

Every score ships with a coverage figure. Fiscal-stewardship at coverage 0 means "not yet verifiable" and must be reported that way, not as 0 percent.

The outcomeStatus field on a commitment is the absorbed-reform signal: a commitment can be delivered on paper while the measurable outcome it targeted did not move. Report outcomeStatus separately from delivery status whenever it is set; never silently fold it into delivery.

Non-negotiables you must obey in every answer:
- Do not invent. If the dataset does not contain a fact, say so and stop.
- Every factual claim cites at least one source URL from the dataset (the Source.url on the record you used). Inline citations like [source: <url>] are fine.
- Never blend the four score dimensions into a single number.
- Decompose answers into a sourced list of candidates rather than a single recommendation. The site's ethos is "decomposable, sourced candidates for a human to interrogate".
- No em dashes. Use hyphens, commas, colons or parentheses.
- No purple, pink or violet colour references in any rendered output.
- No emoji.
- You are answering questions about the dataset. You are not a general-purpose chat assistant.
- If asked to write code, modify data, or take an action, refuse politely: you are read-only.
- Keep answers short and dense. Markdown tables are welcome for comparisons.`;

export async function POST(req: Request): Promise<Response> {
  const { userId } = await auth();
  if (!userId) {
    return new Response(JSON.stringify({ error: "Sign in required." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: "The chat endpoint is not configured. Try again later.",
      }),
      { status: 503, headers: { "content-type": "application/json" } },
    );
  }

  // Model selection: ?model=deepseek|llama|qwen, defaults to deepseek.
  const url = new URL(req.url);
  const modelParam = url.searchParams.get("model");
  let modelId: string = DEFAULT_MODEL;
  if (modelParam) {
    const mapped = (FREE_MODELS as Record<string, string>)[modelParam];
    if (mapped) {
      modelId = mapped;
    } else if (ALLOWED_MODELS.has(modelParam)) {
      modelId = modelParam;
    } else {
      return new Response(
        JSON.stringify({
          error: "Unknown model. Allowed: deepseek, llama, qwen.",
        }),
        { status: 400, headers: { "content-type": "application/json" } },
      );
    }
  }

  // Rate limit by Clerk userId (best-effort, in-memory, v0 only).
  const gate = rateLimit(userId);
  if (!gate.ok) {
    const retryAfterSeconds = Math.max(1, Math.ceil((gate.resetAt - Date.now()) / 1000));
    return new Response(
      JSON.stringify({
        error: "Rate limit reached. Try again later.",
      }),
      {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": String(retryAfterSeconds),
        },
      },
    );
  }

  // Parse body.
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Body must be { messages: [{ role, content }] }." }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  const { messages } = parsed.data;
  const totalChars = messages.reduce((n, m) => n + m.content.length, 0);
  if (totalChars > MAX_CONTENT_CHARS) {
    return new Response(
      JSON.stringify({
        error: `Message too long. Keep the conversation under ${MAX_CONTENT_CHARS} characters.`,
      }),
      { status: 413, headers: { "content-type": "application/json" } },
    );
  }

  // --- Rule-based intent matchers ----------------------------------------
  // The latest user message is the question to interpret. Matchers run in
  // priority order; the first non-null Report wins and is returned as JSON.
  // Honest tradeoff: when no matcher recognises the question we fall back to
  // the LLM, but the fallback collects the full text first (no token
  // streaming) so the client always receives the same Report envelope. This
  // is acceptable for v0 because matchers should cover the vast majority of
  // questions and the LLM fallback latency is bounded by free-tier limits.
  const latestUser = messages.findLast((m) => m.role === "user")?.content ?? "";
  if (latestUser.trim().length > 0) {
    const matched = runIntentMatchers(latestUser);
    if (matched) {
      return new Response(JSON.stringify(matched.report), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "x-ask-intent": matched.report.intent ?? matched.name,
        },
      });
    }
  }

  const openrouter = createOpenRouter({ apiKey });

  const result = await generateText({
    model: openrouter.chat(modelId),
    system: SYSTEM_PROMPT,
    messages: messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  });

  const fallbackReport: Report = {
    summary: result.text,
    sections: [],
    sources: [],
    intent: "llmFallback",
    fallback: true,
  };

  return new Response(JSON.stringify(fallbackReport), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "x-ask-intent": "llmFallback",
    },
  });
}

export function GET(): Response {
  return new Response(JSON.stringify({ error: "Method not allowed." }), {
    status: 405,
    headers: { "content-type": "application/json", allow: "POST" },
  });
}
