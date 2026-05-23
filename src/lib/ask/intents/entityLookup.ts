/**
 * Entity-lookup matcher. Recognises questions of the form "show me commitment
 * X", "tell me about [officeholder name]", "what is bill 2026/6". Resolves the
 * entity by exact id where possible and by case-insensitive substring on the
 * display name otherwise. Returns a one-section report with the entity's key
 * fields and a "View full page" row linking to its detail route.
 */
import {
  bills,
  commitments,
  divisions,
  getBill,
  getCommitment,
  getMandate,
  getOfficeholder,
  getParty,
  mandates,
  officeholders,
  parties,
} from "@/lib/accountability-data";
import {
  billHref,
  commitmentHref,
  divisionHref,
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import type {
  Bill,
  Commitment,
  Division,
  EntityRef,
  Mandate,
  Officeholder,
  Party,
} from "@/types/accountability";
import {
  type Report,
  type ReportRow,
  type ReportSection,
  type ReportSourceRef,
  dedupeSources,
  ensureCited,
} from "@/lib/ask/report";

const KEYWORDS = [
  "show me",
  "tell me about",
  "who is",
  "what is",
  "look up",
  "details on",
  "info on",
  "details for",
];

function normalise(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9á-ÿ\s-]/g, " ").replace(/\s+/g, " ").trim();
}

type Resolution =
  | { kind: "commitment"; entity: Commitment }
  | { kind: "officeholder"; entity: Officeholder }
  | { kind: "bill"; entity: Bill }
  | { kind: "mandate"; entity: Mandate }
  | { kind: "party"; entity: Party }
  | { kind: "division"; entity: Division };

/** Try to resolve a specific entity from a free-text question. */
function resolveEntity(q: string): Resolution | null {
  const norm = normalise(q);

  // Direct ids and id-shape tokens.
  const tokens = norm.split(" ").filter((t) => t.length > 0);
  for (const t of tokens) {
    const c = getCommitment(t);
    if (c) return { kind: "commitment", entity: c };
    const oh = getOfficeholder(t);
    if (oh) return { kind: "officeholder", entity: oh };
    const m = getMandate(t);
    if (m) return { kind: "mandate", entity: m };
    const p = getParty(t);
    if (p) return { kind: "party", entity: p };
  }

  // Bill-number shape.
  const billMatch = q.match(/bill\s*(\d{4})[\/\-\s](\d{1,4})/i);
  if (billMatch) {
    const b = getBill(`bill-${billMatch[1]}-${billMatch[2]}`);
    if (b) return { kind: "bill", entity: b };
  }

  // Division id shape.
  const divMatch = norm.match(/div-[a-z0-9_-]+/);
  if (divMatch) {
    const d = divisions.find((dv) => dv.id === divMatch[0]);
    if (d) return { kind: "division", entity: d };
  }

  // Fuzzy officeholder name match: at least two distinctive tokens shared
  // with the officeholder's full name.
  const distinctive = tokens.filter((t) => t.length >= 4);
  if (distinctive.length >= 2) {
    for (const oh of officeholders) {
      const nameNorm = normalise(oh.fullName);
      const hits = distinctive.filter((t) => nameNorm.includes(t));
      if (hits.length >= 2) return { kind: "officeholder", entity: oh };
    }
  }

  // Commitment title substring: pick the best-matching title with at least
  // three distinctive tokens shared. This is forgiving enough to cope with
  // chatty prefixes ("tell me about the commitment to ...") while still being
  // specific enough to avoid spurious matches.
  if (distinctive.length >= 3) {
    let bestCommit: Commitment | null = null;
    let bestHits = 0;
    for (const c of commitments) {
      const titleNorm = normalise(c.title);
      const hits = distinctive.filter((t) => titleNorm.includes(t)).length;
      if (hits >= 3 && hits > bestHits) {
        bestHits = hits;
        bestCommit = c;
      }
    }
    if (bestCommit) return { kind: "commitment", entity: bestCommit };
  }

  // Mandate title substring (require 3 distinctive tokens).
  if (distinctive.length >= 3) {
    for (const m of mandates) {
      const titleNorm = normalise(m.title);
      const hits = distinctive.filter((t) => titleNorm.includes(t));
      if (hits.length >= 3) return { kind: "mandate", entity: m };
    }
  }

  // Bill title substring (require 3 distinctive tokens).
  if (distinctive.length >= 3) {
    for (const b of bills) {
      const titleNorm = normalise(b.title);
      const hits = distinctive.filter((t) => titleNorm.includes(t));
      if (hits.length >= 3) return { kind: "bill", entity: b };
    }
  }

  // Party name substring. Only fire on bare party-name questions; if the
  // question carries commitment/manifesto/promise/cost keywords, defer to
  // partyCommitments or fiscalCost instead.
  const defersToOtherIntent =
    /\b(promise[ds]?|pledge[ds]?|manifesto|commitment[s]?|cost[s]?|fiscal|spend|afford|impact)\b/i.test(
      q,
    );
  if (!defersToOtherIntent) {
    for (const p of parties) {
      if (p.name && norm.includes(normalise(p.name))) {
        return { kind: "party", entity: p };
      }
    }
  }

  return null;
}

function buildReport(res: Resolution): Report {
  switch (res.kind) {
    case "commitment": {
      const c = res.entity;
      const party = getParty(c.partyId);
      const oh = getOfficeholder(c.responsibleOfficeholderId);
      const rows: ReportRow[] = [
        { label: "Origin", value: c.origin },
        { label: "Status", value: c.status },
        ...(c.outcomeStatus
          ? [{ label: "Outcome status", value: c.outcomeStatus }]
          : []),
        ...(c.policyArea ? [{ label: "Policy area", value: c.policyArea }] : []),
        ...(c.significance ? [{ label: "Significance", value: c.significance }] : []),
        ...(party ? [{ label: "Party", value: party.name, href: partyHref(party.id) }] : []),
        ...(oh
          ? [{ label: "Responsible officeholder", value: oh.fullName, href: officeholderHref(oh.id) }]
          : []),
        { label: "First stated", value: c.firstStatedAt },
        { label: "Last reviewed", value: c.lastUpdatedAt },
        { label: "View full page", value: c.title, href: commitmentHref(c.id) },
      ];
      const section: ReportSection = {
        title: c.title,
        description: c.description,
        rows,
      };
      const sources: ReportSourceRef[] = dedupeSources(
        c.evidence.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })),
      );
      return ensureCited({
        summary: `Commitment ${c.id}: ${c.title}. Status: ${c.status}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
    case "officeholder": {
      const o = res.entity;
      const party = getParty(o.partyId);
      const currentTerm = o.terms.find((t) => t.to === null);
      const rows: ReportRow[] = [
        { label: "Level", value: o.level },
        ...(party ? [{ label: "Party", value: party.name, href: partyHref(party.id) }] : []),
        ...(o.constituency ? [{ label: "Constituency", value: o.constituency }] : []),
        ...(o.civilServiceGrade ? [{ label: "Civil-service grade", value: o.civilServiceGrade }] : []),
        ...(currentTerm
          ? [
              { label: "Current role", value: currentTerm.role },
              { label: "Since", value: currentTerm.from },
            ]
          : []),
        { label: "View full page", value: o.fullName, href: officeholderHref(o.id) },
      ];
      const section: ReportSection = {
        title: o.fullName,
        description: currentTerm ? `Currently serving as ${currentTerm.role}.` : undefined,
        rows,
      };
      const sources: ReportSourceRef[] = dedupeSources(
        o.sources.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })),
      );
      return ensureCited({
        summary: `Officeholder ${o.fullName}${party ? ` (${party.name})` : ""}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
    case "bill": {
      const b = res.entity;
      const linkedDivs = divisions.filter((d) => d.billId === b.id);
      const entities: EntityRef[] = linkedDivs.map((d) => ({ kind: "division" as const, id: d.id }));
      const rows: ReportRow[] = [
        { label: "Bill number", value: b.billNumber },
        { label: "Sponsor", value: b.sponsor ?? "unknown" },
        { label: "Sponsor type", value: b.sponsorType },
        { label: "Status", value: b.status },
        { label: "Divisions on file", value: String(linkedDivs.length) },
        { label: "View full page", value: b.title, href: billHref(b.id) },
      ];
      const section: ReportSection = {
        title: b.title,
        rows,
        entities,
        collapsible: entities.length > 8,
      };
      const sources: ReportSourceRef[] = dedupeSources(
        b.sources.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })),
      );
      return ensureCited({
        summary: `${b.title} (${b.billNumber}). Status: ${b.status}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
    case "mandate": {
      const m = res.entity;
      const rows: ReportRow[] = [
        { label: "Body id", value: m.bodyId },
        ...(m.legislativeReferences && m.legislativeReferences.length > 0
          ? [{ label: "Legislative references", value: m.legislativeReferences.join("; ") }]
          : []),
        { label: "View full page", value: m.title, href: mandateHref(m.id) },
      ];
      const section: ReportSection = {
        title: m.title,
        description: m.description,
        rows,
      };
      const sources: ReportSourceRef[] = dedupeSources(
        m.sources.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })),
      );
      return ensureCited({
        summary: `Mandate ${m.id}: ${m.title}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
    case "party": {
      const p = res.entity;
      const rows: ReportRow[] = [
        { label: "Party id", value: p.id },
        ...(p.abbreviation ? [{ label: "Abbreviation", value: p.abbreviation }] : []),
        { label: "View full page", value: p.name, href: partyHref(p.id) },
      ];
      // Parties do not carry their own Source records; the entity page
      // itself is the citation. Surface the party route as a row so the
      // user has a verifiable link.
      const section: ReportSection = {
        title: p.name,
        rows,
      };
      const sources: ReportSourceRef[] = [];
      return ensureCited({
        summary: `Party ${p.name}${p.abbreviation ? ` (${p.abbreviation})` : ""}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
    case "division": {
      const d = res.entity;
      const bill = d.billId ? getBill(d.billId) : null;
      const rows: ReportRow[] = [
        { label: "Date", value: d.date },
        { label: "Chamber", value: d.chamber === "dail" ? "Dáil" : "Seanad" },
        { label: "Subject", value: d.subject },
        { label: "Outcome", value: d.outcome },
        { label: "Tallies", value: `${d.tallies.ta} Tá / ${d.tallies.nil} Níl / ${d.tallies.staon} Staon` },
        ...(bill ? [{ label: "Bill", value: bill.title, href: billHref(bill.id) }] : []),
        { label: "View full page", value: d.id, href: divisionHref(d.id) },
      ];
      const section: ReportSection = {
        title: `Division on ${d.date}`,
        description: d.subject,
        rows,
      };
      const sources: ReportSourceRef[] = dedupeSources([
        ...d.sources.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })),
        ...(bill?.sources.map((s) => ({ url: s.url, title: s.title, publisher: s.publisher })) ?? []),
      ]);
      return ensureCited({
        summary: `${d.chamber === "dail" ? "Dáil" : "Seanad"} division on ${d.date}: ${d.subject}. Outcome: ${d.outcome}.`,
        sections: [section],
        sources,
        intent: "entityLookup",
      });
    }
  }
}

export function match(question: string): Report | null {
  const norm = normalise(question);
  const keywordHit = KEYWORDS.some((k) => norm.includes(k));

  const resolved = resolveEntity(question);
  if (!resolved) return null;

  // If the user used a lookup keyword OR the question is a short bare name /
  // id (no other intent keyword present), treat it as an entity-lookup.
  if (!keywordHit && norm.split(" ").length > 8) {
    // Long sentence without a lookup keyword - leave it for other matchers.
    return null;
  }

  return buildReport(resolved);
}
