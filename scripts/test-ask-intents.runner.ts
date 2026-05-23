/**
 * Intent matcher regression runner. Imported from
 * scripts/test-ask-intents.mjs via tsx. Resolves the @/ alias through tsconfig
 * paths the same way Next does.
 */
import { runIntentMatchers, INTENT_MATCHERS } from "@/lib/ask/intents";

const CASES: Array<{ q: string; expect: string | null }> = [
  {
    q: "Which TDs voted against the International Protection Bill 2026?",
    expect: "voteLookup",
  },
  {
    q: "Show me the most recent division on bill 2026/6.",
    expect: "voteLookup",
  },
  {
    q: "How much would Sinn Féin's manifesto cost?",
    expect: "fiscalCost",
  },
  {
    q: "What is the fiscal impact of Fianna Fáil's plan?",
    expect: "fiscalCost",
  },
  {
    q: "Tell me about the commitment to deliver 300,000 new homes by 2030.",
    expect: "entityLookup",
  },
  {
    q: "What did Sinn Féin promise on housing?",
    expect: "partyCommitments",
  },
  {
    q: "List Fianna Fáil manifesto commitments on disability.",
    expect: "partyCommitments",
  },
  {
    q: "What is the weather in Galway today?",
    expect: null,
  },
];

function ellipsis(s: string | undefined, n: number): string {
  if (!s) return "";
  return s.length > n ? `${s.slice(0, n - 1)}...` : s;
}

let failures = 0;
console.log(
  `Loaded ${INTENT_MATCHERS.length} matchers: ${INTENT_MATCHERS.map((m) => m.name).join(", ")}`,
);
console.log("");

for (const c of CASES) {
  const fired = runIntentMatchers(c.q);
  const name = fired?.name ?? null;
  const sections = fired?.report.sections.length ?? 0;
  const snippet = ellipsis(fired?.report.summary, 90);
  const ok = name === c.expect;
  failures += ok ? 0 : 1;
  const status = ok ? "PASS" : "FAIL";
  console.log(
    `[${status}] expect=${c.expect ?? "fallback"} got=${name ?? "fallback"} sections=${sections}`,
  );
  console.log(`        Q: ${c.q}`);
  if (snippet) console.log(`        A: ${snippet}`);
}

console.log("");
if (failures > 0) {
  console.error(`FAILED: ${failures} intent regression(s).`);
  process.exit(1);
}
console.log("All intent regressions passed.");
