/**
 * Lightweight in-tree regression. The canonical script for `pnpm test:ask` is
 * scripts/test-ask-intents.mjs (run via node + tsx loader). This file exists
 * so the same expectations are co-located with the matchers themselves and
 * can be imported by tests or future test runners.
 */
import { runIntentMatchers } from "../index";

export const CASES: Array<{ q: string; expect: string | null }> = [
  { q: "Which TDs voted against the International Protection Bill 2026?", expect: "voteLookup" },
  { q: "Show me the most recent division on bill 2026/6.", expect: "voteLookup" },
  { q: "How much would Sinn Féin's manifesto cost?", expect: "fiscalCost" },
  { q: "What is the fiscal impact of Fianna Fáil's plan?", expect: "fiscalCost" },
  { q: "Tell me about the commitment to deliver 300,000 new homes by 2030.", expect: "entityLookup" },
  { q: "What did Sinn Féin promise on housing?", expect: "partyCommitments" },
  { q: "List Fianna Fáil manifesto commitments on disability.", expect: "partyCommitments" },
  { q: "What is the weather in Galway today?", expect: null },
];

/** Run every case and return failures. Used by the standalone test script. */
export function runAll(): Array<{ q: string; expect: string | null; got: string | null }> {
  const failures: Array<{ q: string; expect: string | null; got: string | null }> = [];
  for (const c of CASES) {
    const fired = runIntentMatchers(c.q);
    const got = fired?.name ?? null;
    if (got !== c.expect) failures.push({ q: c.q, expect: c.expect, got });
  }
  return failures;
}
