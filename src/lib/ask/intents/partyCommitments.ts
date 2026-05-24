/**
 * Party-commitments matcher. Recognises questions of the form "what did
 * [party] promise on [policy area]", "list [party] manifesto commitments on
 * housing". Returns one section for PfG promises owned by the party, one for
 * manifesto promises, and one for quantified fiscal claims tied to those
 * commitments. Every cited record contributes its source URLs.
 */
import {
  claimAnnualNetEuros,
  claimsForParty,
  commitments,
  parties,
} from "@/lib/accountability-data";
import { claimHref } from "@/lib/accountability-routes";
import type {
  Claim,
  Commitment,
  EntityRef,
  PolicyArea,
} from "@/types/accountability";
import {
  type Report,
  type ReportSection,
  type ReportSourceRef,
  dedupeSources,
  ensureCited,
} from "@/lib/ask/report";

const KEYWORDS = [
  "promise",
  "promised",
  "promises",
  "pledge",
  "pledged",
  "pledges",
  "manifesto",
  "commitment",
  "commitments",
];

/** Canonical policy-area phrases the user might type, mapped to the enum. */
const POLICY_PHRASES: Array<{ re: RegExp; area: PolicyArea }> = [
  { re: /\bhousing\b|\bhomes?\b|\baccommodation\b/i, area: "housing" },
  { re: /\bhealth\b|\bhospital\b|\bhse\b/i, area: "health" },
  { re: /\bmental health\b/i, area: "mental-health" },
  { re: /\bdisabilit(y|ies)\b/i, area: "disability" },
  { re: /\bchild(ren)?\b|\byouth\b/i, area: "children-and-youth" },
  { re: /\beducation\b|\bschool(s)?\b/i, area: "education" },
  { re: /\bhigher education\b|\buniversit(y|ies)\b/i, area: "higher-education" },
  { re: /\bclimate\b|\benvironment\b/i, area: "climate-and-environment" },
  { re: /\benergy\b/i, area: "energy" },
  { re: /\btransport\b/i, area: "transport" },
  { re: /\bjustice\b|\bpolic(e|ing)\b|\bgarda(í)?\b/i, area: "justice-and-policing" },
  { re: /\bmigration\b|\bimmigration\b|\basylum\b/i, area: "migration" },
  { re: /\benterprise\b|\bemployment\b|\bjobs?\b/i, area: "enterprise-and-employment" },
  { re: /\bagriculture\b|\bmarine\b|\bfarm(ing|s|ers)?\b/i, area: "agriculture-and-marine" },
  { re: /\bsocial protection\b|\bwelfare\b|\bpension(s)?\b/i, area: "social-protection" },
  { re: /\bfinance\b|\btax(ation)?\b/i, area: "finance-and-taxation" },
  { re: /\bdefence\b/i, area: "defence" },
  { re: /\brural\b|\bcommunity\b/i, area: "rural-and-community" },
  { re: /\barts\b|\bculture\b|\bsport(s)?\b/i, area: "arts-culture-and-sport" },
  { re: /\bforeign affairs\b|\bdiplomacy\b/i, area: "foreign-affairs" },
  { re: /\bpublic service reform\b/i, area: "public-service-reform" },
];

function normalise(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9á-ÿ\s-]/g, " ").replace(/\s+/g, " ").trim();
}

/** Resolve a party from a free-text question via id, name or abbreviation match. */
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

/** Pick a policy area from the question, or return null if none present. */
function resolvePolicyArea(q: string): PolicyArea | null {
  for (const { re, area } of POLICY_PHRASES) {
    if (re.test(q)) return area;
  }
  return null;
}

function commitmentEntities(items: Commitment[]): EntityRef[] {
  return items.map((c) => ({ kind: "commitment" as const, id: c.id }));
}

function claimEntities(items: Claim[]): EntityRef[] {
  return items.map((c) => ({ kind: "commitment" as const, id: c.id }));
}

/** Format euros as "€1.2 bn", "€340m" or "€2.5k" depending on scale. */
function formatEuros(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}€${(abs / 1_000_000_000).toFixed(2)} bn`;
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(0)} m`;
  if (abs >= 1_000) return `${sign}€${(abs / 1_000).toFixed(0)} k`;
  return `${sign}€${abs.toFixed(0)}`;
}

export function match(question: string): Report | null {
  const norm = normalise(question);
  const keywordHit = KEYWORDS.some((k) => new RegExp(`\\b${k}\\b`).test(norm));
  if (!keywordHit) return null;

  const party = resolveParty(question);
  if (!party) return null;

  const area = resolvePolicyArea(question);

  // Filter commitments owned by the party (manifesto) and optionally by area.
  const partyCommits = commitments.filter((c) => c.partyId === party.id);
  const pfgCommits = commitments.filter(
    (c) => c.origin === "programme-for-government" && c.partyId === null,
  );

  const areaFilter = (c: Commitment) => (area ? c.policyArea === area : true);
  const manifesto = partyCommits.filter(areaFilter);
  const pfg = pfgCommits.filter(areaFilter);

  const claims = claimsForParty(party.id).filter((c) => (area ? c.policyArea === area : true));

  const sections: ReportSection[] = [];

  if (pfg.length > 0) {
    sections.push({
      title: `Programme for Government promises (${pfg.length})`,
      description:
        "Collective Government commitments. The party is listed as a coalition signatory rather than the sole owner.",
      entities: commitmentEntities(pfg),
      collapsible: pfg.length > 8,
    });
  }

  if (manifesto.length > 0) {
    sections.push({
      title: `${party.name} manifesto promises (${manifesto.length})`,
      description: "Commitments made in the party's own GE2024 manifesto.",
      entities: commitmentEntities(manifesto),
      collapsible: manifesto.length > 8,
    });
  }

  if (claims.length > 0) {
    const totalNet = claims.reduce((n, c) => n + claimAnnualNetEuros(c), 0);
    sections.push({
      title: `Quantified fiscal claims (${claims.length})`,
      description: `Net recurring annual impact across listed claims: ${formatEuros(totalNet)}. Open the interactive coalition builder at /accountability/fiscal-model/ to model combinations.`,
      entities: claimEntities(claims),
      rows: [
        { label: "Net annual impact", value: formatEuros(totalNet) },
        {
          label: "Coalition fiscal model",
          value: "Open interactive builder",
          href: "/accountability/fiscal-model/",
        },
        ...claims.slice(0, 12).map((c) => ({
          label: c.title,
          value:
            c.amountEurosPerYear != null
              ? `${formatEuros(claimAnnualNetEuros(c))} per year`
              : c.unit
                ? `${c.unitCount ?? 0} ${c.unit}`
                : c.confidence,
          href: claimHref(c.id),
        })),
      ],
      collapsible: claims.length > 8,
    });
  }

  if (sections.length === 0) {
    return ensureCited({
      summary: `No ${area ?? "policy"} commitments are currently recorded for ${party.name} in the dataset.`,
      sections: [],
      sources: [],
      intent: "partyCommitments",
    });
  }

  const sources: ReportSourceRef[] = dedupeSources([
    ...pfg.flatMap((c) => c.evidence.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    }))),
    ...manifesto.flatMap((c) => c.evidence.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    }))),
    ...claims.flatMap((c) => c.sources.map((s) => ({
      url: s.url,
      title: s.title,
      publisher: s.publisher,
    }))),
  ]);

  const areaLabel = area ? ` on ${area.replace(/-/g, " ")}` : "";
  const summary =
    `${party.name}${areaLabel}: ${pfg.length} Programme for Government promise${pfg.length === 1 ? "" : "s"}, ` +
    `${manifesto.length} manifesto promise${manifesto.length === 1 ? "" : "s"}, ` +
    `${claims.length} quantified fiscal claim${claims.length === 1 ? "" : "s"}.`;

  return ensureCited({
    summary,
    sections,
    sources,
    intent: "partyCommitments",
  });
}
