/**
 * Ordered registry of rule-based intent matchers. The /api/ask route walks
 * this list top-down and returns the first non-null `Report`. Order matters:
 * the most specific matcher must fire first so that a "how much would Sinn
 * Féin's manifesto cost" question is interpreted as a fiscal-cost lookup, not
 * a generic party-commitments listing.
 */
import { match as voteLookup } from "./voteLookup";
import { match as fiscalCost } from "./fiscalCost";
import { match as entityLookup } from "./entityLookup";
import { match as partyCommitments } from "./partyCommitments";
import type { Report } from "@/lib/ask/report";

export type IntentMatcher = {
  /** Stable identifier surfaced on `Report.intent` and on the x-ask-intent header. */
  name: string;
  /** Returns a Report when the matcher recognises the question, null otherwise. */
  match: (q: string) => Report | null;
};

export const INTENT_MATCHERS: IntentMatcher[] = [
  { name: "voteLookup", match: voteLookup },
  { name: "fiscalCost", match: fiscalCost },
  { name: "entityLookup", match: entityLookup },
  { name: "partyCommitments", match: partyCommitments },
];

/**
 * Run the matchers in priority order and return the first matcher's report
 * along with its name, or null if none fired.
 */
export function runIntentMatchers(
  question: string,
): { name: string; report: Report } | null {
  for (const m of INTENT_MATCHERS) {
    const r = m.match(question);
    if (r) return { name: m.name, report: r };
  }
  return null;
}
