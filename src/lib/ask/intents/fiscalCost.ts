/**
 * Fiscal-cost matcher. Recognises questions of the form "how much would
 * [party]'s manifesto cost", "what is the fiscal impact of [party]'s plan".
 * Sums `claimAnnualNetEuros` across `claimsForParty(partyId)` and produces a
 * single section that links to the interactive coalition builder.
 */
import { claimAnnualNetEuros, claimsForParty, parties } from "@/lib/accountability-data";
import { claimHref, fiscalModelHref } from "@/lib/accountability-routes";
import type { Claim, EntityRef } from "@/types/accountability";
import {
  type Report,
  type ReportSection,
  type ReportSourceRef,
  dedupeSources,
  ensureCited,
} from "@/lib/ask/report";

const COST_KEYWORDS = [
  "cost",
  "costs",
  "cost of",
  "fiscal cost",
  "fiscal impact",
  "expensive",
  "afford",
  "price tag",
  "budget impact",
  "exchequer",
  "spend",
];

function normalise(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9á-ÿ\s-]/g, " ").replace(/\s+/g, " ").trim();
}

function resolveParty(q: string) {
  const norm = normalise(q);
  for (const p of parties) {
    if (norm.includes(p.id)) return p;
    if (p.name && norm.includes(normalise(p.name))) return p;
    if (p.abbreviation && new RegExp(`\\b${p.abbreviation.toLowerCase()}\\b`).test(norm)) {
      return p;
    }
  }
  return null;
}

function formatEuros(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}€${(abs / 1_000_000_000).toFixed(2)} bn`;
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(0)} m`;
  if (abs >= 1_000) return `${sign}€${(abs / 1_000).toFixed(0)} k`;
  return `${sign}€${abs.toFixed(0)}`;
}

function claimEntities(items: Claim[]): EntityRef[] {
  // Claims are surfaced by linking to their detail route through the entity
  // chip; we encode them as commitment-kind refs only when bound to a discrete
  // commitment, otherwise rows carry the claimHref directly.
  return items
    .filter((c) => c.commitmentId)
    .map((c) => ({ kind: "commitment" as const, id: c.commitmentId as string }));
}

export function match(question: string): Report | null {
  const norm = normalise(question);
  const costHit = COST_KEYWORDS.some((k) =>
    new RegExp(`\\b${k.replace(/ /g, "\\s+")}\\b`).test(norm),
  );
  if (!costHit) return null;

  const party = resolveParty(question);
  if (!party) return null;

  const claims = claimsForParty(party.id);
  if (claims.length === 0) return null;

  const totalNet = claims.reduce((n, c) => n + claimAnnualNetEuros(c), 0);
  const annualClaims = claims.filter((c) => c.amountEurosPerYear != null);
  const unitTargets = claims.filter((c) => c.nature === "unit-target");
  const revenueRaises = claims.filter((c) => c.nature === "revenue-raise");
  const revenueCuts = claims.filter((c) => c.nature === "revenue-cut");

  const rows = [
    { label: "Net recurring annual impact", value: formatEuros(totalNet) },
    {
      label: "Coalition fiscal model",
      value: "Open interactive coalition builder to model combinations",
      href: fiscalModelHref,
    },
    { label: "Annual recurring claims", value: String(annualClaims.length) },
    { label: "Revenue-raising claims", value: String(revenueRaises.length) },
    { label: "Revenue-cut claims", value: String(revenueCuts.length) },
    { label: "Unit-target claims (homes, nurses, beds)", value: String(unitTargets.length) },
    ...claims.slice(0, 20).map((c) => ({
      label: c.title,
      value:
        c.amountEurosPerYear != null
          ? `${formatEuros(claimAnnualNetEuros(c))} per year (${c.confidence})`
          : c.unit
            ? `${c.unitCount ?? 0} ${c.unit} (${c.confidence})`
            : `${c.nature} (${c.confidence})`,
      href: claimHref(c.id),
    })),
  ];

  const section: ReportSection = {
    title: "Net annual exchequer impact",
    description:
      "Sum of recurring annual lines from the party's quantified manifesto claims. Positive figures are net costs to the Exchequer; negative figures indicate net revenue gain. Open the interactive coalition builder to model combinations of parties together.",
    entities: claimEntities(claims),
    rows,
    collapsible: claims.length > 8,
  };

  const sources: ReportSourceRef[] = dedupeSources(
    claims.flatMap((c) => c.sources.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    }))),
  );

  const summary =
    `${party.name} has ${claims.length} quantified fiscal claim${claims.length === 1 ? "" : "s"} in the dataset. ` +
    `Net recurring annual impact: ${formatEuros(totalNet)}. ` +
    `Unit-target claims (homes, nurses, beds) are not summed into euros; open each claim for the unit-cost assumption used.`;

  return ensureCited({
    summary,
    sections: [section],
    sources,
    intent: "fiscalCost",
  });
}
