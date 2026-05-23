"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth,
} from "@clerk/nextjs";
import { CodexShell } from "@/components/CodexShell";
import { ReportView } from "@/components/ask/ReportView";
import type { Report } from "@/lib/ask/report";

const SEED_QUESTIONS: string[] = [
  "Which TDs voted against the International Protection Bill 2026?",
  "What did Sinn Féin promise on housing?",
  "How much would Sinn Féin's manifesto cost?",
  "Tell me about the commitment to deliver 300,000 new homes by 2030.",
];

export default function AskPage() {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <CodexShell>
      <div className="codex-page codex-page--ink min-h-dvh flex-1">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 md:px-8 md:py-10">
          <Header isSignedIn={!!isSignedIn} />
          <noscript>
            <p className="codex-footnote">
              Signing in needs JavaScript. The underlying data is available at{" "}
              <Link href="/accountability/">/accountability</Link>.
            </p>
          </noscript>
          {!isLoaded ? (
            <p className="codex-footnote">Loading...</p>
          ) : isSignedIn ? (
            <Ask />
          ) : (
            <SignInCard />
          )}
          <Footer />
        </div>
      </div>
    </CodexShell>
  );
}

function Header({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <header>
      <div className="codex-knot-rule mb-3 max-w-md" aria-hidden="true" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold leading-tight text-[var(--codex-ink)] md:text-3xl">
            <span className="codex-initial" aria-hidden="true">A</span>
            <span className="text-[var(--codex-ink)]">sk</span>
          </h1>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-[var(--codex-ink)]">
            Question the accountability data. Answers carry sources.
          </p>
        </div>
        <nav className="flex flex-wrap items-center gap-2">
          <Link href="/accountability/" className="codex-btn px-3 py-1.5">
            Accountability ledger
          </Link>
          <Link href="/" className="codex-btn px-3 py-1.5">
            Map
          </Link>
          {isSignedIn ? (
            <div className="ml-1 flex items-center">
              <UserButton />
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

function SignInCard() {
  return (
    <div className="codex-frame rounded-none p-4 md:p-6">
      <p className="codex-label mb-3">Sign in to ask</p>
      <p className="mb-4 text-[0.95rem] leading-relaxed text-[var(--codex-ink)]">
        Questions are answered against the live accountability data. Signing in
        keeps usage fair.
      </p>
      <div className="flex flex-wrap gap-2">
        <SignInButton mode="modal">
          <button type="button" className="codex-btn px-4 py-2">
            Sign in to ask
          </button>
        </SignInButton>
        <SignUpButton mode="modal">
          <button type="button" className="codex-btn px-4 py-2">
            Create an account
          </button>
        </SignUpButton>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-2 border-t border-[var(--codex-border)] pt-4">
      <p className="codex-footnote">
        Answers are first matched against the dataset by rule-based intent
        matchers. When no matcher recognises the question, the request is
        forwarded to{" "}
        <a
          href="https://openrouter.ai"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-[var(--codex-gold)]"
        >
          OpenRouter
        </a>{" "}
        as a fallback. Every factual claim should cite a source URL from the
        dataset; verify against the cited records.
      </p>
    </footer>
  );
}

function EmptyState({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="codex-frame rounded-none p-4 md:p-6">
      <p className="codex-label mb-3">What you can ask</p>
      <p className="mb-4 text-[0.95rem] leading-relaxed text-[var(--codex-ink)]">
        Ask about commitments, officeholders, bodies, mandates, divisions,
        spending or accountability scores. Answers come back as structured
        reports with the entity records and source URLs that produced them.
      </p>
      <p className="codex-label mb-2">Seed questions</p>
      <ul className="space-y-2">
        {SEED_QUESTIONS.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(q)}
              className="codex-btn block w-full px-3 py-2 text-left normal-case tracking-normal"
              style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif", fontSize: "0.92rem" }}
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Ask() {
  const [report, setReport] = useState<Report | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string>("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [report, loading]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;
      setError(null);
      setLastQuestion(trimmed);
      setInput("");
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: trimmed }],
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let msg = "Could not reach the assistant. Try again.";
          try {
            const data = (await res.json()) as { error?: string };
            if (data.error) msg = data.error;
          } catch {
            // fall through
          }
          setError(msg);
          setReport(null);
          return;
        }

        const parsed = (await res.json()) as Report;
        setReport(parsed);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError("The connection was interrupted. Try again.");
        }
      } finally {
        setLoading(false);
        abortRef.current = null;
      }
    },
    [loading],
  );

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void send(input);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        {lastQuestion ? (
          <article className="codex-frame rounded-none border-l-2 border-[var(--codex-gold)] bg-[color-mix(in_srgb,var(--codex-parchment-mid)_92%,transparent)] p-3 md:p-4">
            <p className="codex-label mb-2">You asked</p>
            <p
              className="whitespace-pre-wrap text-[0.95rem] leading-relaxed text-[var(--codex-ink)]"
              style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
            >
              {lastQuestion}
            </p>
          </article>
        ) : null}

        {!lastQuestion && !report && !loading ? (
          <EmptyState onPick={(q) => setInput(q)} />
        ) : null}

        {loading ? (
          <p className="codex-footnote">Reading the dataset...</p>
        ) : null}

        {report ? <ReportView report={report} /> : null}

        <div ref={listEndRef} />
      </div>

      {error ? (
        <div
          role="alert"
          className="codex-frame rounded-none border border-[var(--codex-crimson)] p-3 text-sm text-[var(--codex-crimson)]"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <label htmlFor="ask-input" className="codex-label">
          Your question
        </label>
        <textarea
          id="ask-input"
          name="question"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          disabled={loading}
          placeholder="Type a question about the dataset. Enter to send, Shift+Enter for a new line."
          className="codex-frame w-full resize-y rounded-none border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] p-3 text-[0.95rem] text-[var(--codex-ink)] outline-none placeholder:text-[var(--codex-ink-muted)] focus:border-[var(--codex-gold)] disabled:opacity-60"
          style={{ fontFamily: "var(--font-eb-garamond), Georgia, serif" }}
        />
        <div className="flex items-center justify-between gap-3">
          <span className="codex-footnote">
            {loading ? "Reading..." : "Read-only. No data is written."}
          </span>
          <button
            type="submit"
            className="codex-btn px-4 py-2"
            disabled={loading || input.trim().length === 0}
          >
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
