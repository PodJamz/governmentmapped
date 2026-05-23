/**
 * Vote-lookup matcher. Recognises questions of the form "who voted X on Y",
 * "which TDs voted against bill Z", "show me division N". Returns one section
 * per vote-choice with the officeholders that cast that vote, plus the bill
 * subject if the division is bound to legislation.
 */
import {
  bills,
  divisions,
  getBill,
  getDivision,
  getOfficeholder,
  votesForDivision,
} from "@/lib/accountability-data";
import type {
  Division,
  EntityRef,
  MemberVote,
  VoteChoice,
} from "@/types/accountability";
import {
  type Report,
  type ReportSection,
  type ReportSourceRef,
  dedupeSources,
  ensureCited,
} from "@/lib/ask/report";

const VOTE_LABELS: Record<VoteChoice, string> = {
  ta: "Voted Tá (yes)",
  nil: "Voted Níl (no)",
  staon: "Voted Staon (abstain)",
  absent: "Absent or not recorded",
};

const KEYWORDS = [
  "vote",
  "voted",
  "voting",
  "division",
  "td",
  "tds",
  "senator",
  "senators",
];

const VOTE_DIRECTION_HINTS: Array<{ re: RegExp; pick: VoteChoice }> = [
  { re: /\bagainst\b|\bvoted? no\b|\bvoted? n[íi]l\b|\bopposed\b/i, pick: "nil" },
  { re: /\bfor\b|\bvoted? yes\b|\bvoted? t[aá]\b|\bin favou?r\b/i, pick: "ta" },
  { re: /\babstain(ed)?\b|\bstaon\b/i, pick: "staon" },
];

/**
 * Lightweight normalisation: lowercase + strip punctuation, used for keyword
 * checks. Kept here rather than in a shared helper because the matchers want
 * tight control over what they recognise.
 */
function normalise(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9á-ÿ\s-]/g, " ").replace(/\s+/g, " ").trim();
}

/** Resolve a division either by its slug id or by a bill-number reference. */
function resolveTargetDivision(
  q: string,
): { division: Division; reasonText: string } | null {
  const norm = normalise(q);

  // Direct division-id mention.
  const idMatch = norm.match(/div-[a-z0-9_-]+/);
  if (idMatch) {
    const d = getDivision(idMatch[0]);
    if (d) return { division: d, reasonText: `division ${d.id}` };
  }

  // Bill-number references like "bill 2026/6" or "bill 2026-6".
  const billMatch = q.match(/bill\s*(\d{4})[\/\-\s](\d{1,4})/i);
  if (billMatch) {
    const billId = `bill-${billMatch[1]}-${billMatch[2]}`;
    const bill = getBill(billId);
    if (bill) {
      const ds = divisions.filter((d) => d.billId === bill.id);
      if (ds.length > 0) {
        // Pick the most recent division on this bill.
        const sorted = ds.slice().sort((a, b) => b.date.localeCompare(a.date));
        return {
          division: sorted[0],
          reasonText: `the most recent division on ${bill.title}`,
        };
      }
    }
  }

  // Bill title keyword search: pull any bill whose title shares a 5+ char
  // distinctive token with the question.
  const tokens = norm.split(" ").filter((t) => t.length >= 5);
  if (tokens.length > 0) {
    for (const bill of bills) {
      const billTitle = normalise(bill.title);
      const hits = tokens.filter((t) => billTitle.includes(t));
      if (hits.length >= 2) {
        const ds = divisions.filter((d) => d.billId === bill.id);
        if (ds.length > 0) {
          const sorted = ds.slice().sort((a, b) => b.date.localeCompare(a.date));
          return {
            division: sorted[0],
            reasonText: `the most recent division on ${bill.title}`,
          };
        }
      }
    }
  }

  return null;
}

/** Build a Report section for one vote-choice's officeholders. */
function buildVoteSection(
  votes: MemberVote[],
  choice: VoteChoice,
): ReportSection | null {
  const filtered = votes.filter((v) => v.vote === choice);
  if (filtered.length === 0) return null;

  const entities: EntityRef[] = filtered.flatMap((v) => {
    const oh = getOfficeholder(v.officeholderId);
    if (!oh) return [];
    const ref: EntityRef = { kind: "officeholder", id: oh.id };
    return [ref];
  });

  return {
    title: `${VOTE_LABELS[choice]} (${filtered.length})`,
    entities,
    collapsible: entities.length > 8,
  };
}

/**
 * Try to recognise a vote-lookup question. Returns null if either the keyword
 * test fails or no concrete division can be resolved from the question.
 */
export function match(question: string): Report | null {
  const norm = normalise(question);
  const keywordHit = KEYWORDS.some((k) => new RegExp(`\\b${k}\\b`).test(norm));
  if (!keywordHit) return null;

  const resolved = resolveTargetDivision(question);
  if (!resolved) return null;
  const { division, reasonText } = resolved;

  const bill = division.billId ? getBill(division.billId) : null;
  const votes = votesForDivision(division.id);

  // Direction hint: if the user asked specifically about against/for/abstain,
  // surface that choice first in the summary.
  let directionHint: VoteChoice | null = null;
  for (const hint of VOTE_DIRECTION_HINTS) {
    if (hint.re.test(question)) {
      directionHint = hint.pick;
      break;
    }
  }

  const orderedChoices: VoteChoice[] = directionHint
    ? [
        directionHint,
        ...(["ta", "nil", "staon", "absent"] as VoteChoice[]).filter(
          (c) => c !== directionHint,
        ),
      ]
    : ["ta", "nil", "staon", "absent"];

  const sections: ReportSection[] = [];
  for (const choice of orderedChoices) {
    const section = buildVoteSection(votes, choice);
    if (section) sections.push(section);
  }

  const sources: ReportSourceRef[] = dedupeSources([
    ...division.sources.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    })),
    ...(bill?.sources.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    })) ?? []),
  ]);

  const subject = bill ? `${bill.title} (${bill.billNumber})` : division.subject;
  const summary =
    `On ${division.date}, the ${division.chamber === "dail" ? "Dáil" : "Seanad"} held ${reasonText} on ${subject}. ` +
    `Outcome: ${division.outcome}. Tallies: ${division.tallies.ta} Tá, ${division.tallies.nil} Níl, ${division.tallies.staon} Staon.`;

  return ensureCited({
    summary,
    sections,
    sources,
    intent: "voteLookup",
  });
}
