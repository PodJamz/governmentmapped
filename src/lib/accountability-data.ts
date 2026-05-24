/**
 * Accountability data layer. Imports the static JSON datasets in
 * data/accountability/, lightly type-checks them, and exposes typed accessors
 * plus join helpers (commitment -> party/body/officeholder, score -> entity,
 * officeholder -> commitments). Static-export safe: no server fetch, all data
 * is bundled at build time.
 */
import type {
  AccountabilityScore,
  Bill,
  Claim,
  ClaimsDataset,
  Commitment,
  CommitmentStatus,
  DeliveryScore,
  DiligenceScore,
  Division,
  EntityAlias,
  FiscalStewardshipScore,
  GovLevel,
  MandateFulfilmentScore,
  Mandate,
  MemberVote,
  Officeholder,
  Party,
  PolicyArea,
  ScoresDataset,
  BudgetVote,
} from "@/types/accountability";
import partiesJson from "../../data/accountability/parties.json";
import officeholdersJson from "../../data/accountability/officeholders.json";
import officeholdersLocalJson from "../../data/accountability/officeholders-local.json";
import commitmentsJson from "../../data/accountability/commitments.json";
import commitmentsManifestoJson from "../../data/accountability/commitments-manifesto.json";
import mandatesJson from "../../data/accountability/mandates.json";
import scoresJson from "../../data/accountability/scores.json";
import divisionsJson from "../../data/accountability/divisions.json";
import billsJson from "../../data/accountability/bills.json";
import edgesJson from "../../data/accountability/edges.json";
import spendingJson from "../../data/accountability/spending.json";
import memberVotesJson from "../../data/accountability/member-votes.json";
import aliasesJson from "../../data/accountability/aliases.json";
import claimsJson from "../../data/accountability/claims.json";
import graphJson from "../../data/irish-public-sector.json";

/** Parties as imported. Independents are represented by a null partyId, not a record. */
export const parties: Party[] = partiesJson as Party[];

/** All officeholders: 247 national + ~948 local councillors, merged. */
export const officeholders: Officeholder[] = [
  ...(officeholdersJson as Officeholder[]),
  ...((officeholdersLocalJson as { officeholders: Officeholder[] }).officeholders ?? []),
];

/** Programme-for-Government and manifesto commitments, merged into one list. */
export const commitments: Commitment[] = [
  ...(commitmentsJson as Commitment[]),
  ...(commitmentsManifestoJson as Commitment[]),
];

/** Statutory and constitutional mandates. */
export const mandates: Mandate[] = mandatesJson as Mandate[];

/** Every recorded Dáil/Seanad division. */
export const divisions: Division[] = divisionsJson as Division[];

/** Every bill referenced by a division. */
export const bills: Bill[] = billsJson as Bill[];

/** Vote-level budget allocations from the Estimates of Public Expenditure. */
export const budgetVotes: BudgetVote[] = (spendingJson as { votes: BudgetVote[] }).votes;

/** Every recorded member vote (one officeholder's vote in one division). */
export const memberVotes: MemberVote[] = memberVotesJson as MemberVote[];

/** Canonical entity alias table (external ids and known name spellings). */
export const aliases: EntityAlias[] = aliasesJson as EntityAlias[];

/** Fiscal claims dataset (manifesto + PfG quantified figures). */
export const claimsDataset: ClaimsDataset = claimsJson as ClaimsDataset;

/** Every fiscal claim. */
export const claims: Claim[] = claimsDataset.claims;

/** The computed delivery scores dataset. */
export const scoresDataset: ScoresDataset = scoresJson as ScoresDataset;

/** Every computed accountability score. */
export const scores: AccountabilityScore[] = scoresDataset.scores;

// --- lookup maps -----------------------------------------------------------

/** Recursively index every body node in the public-sector graph by id -> name. */
const bodyNameById = new Map<string, string>();
{
  type GNode = { id: string; name: string; children?: GNode[] };
  const walk = (n: GNode) => {
    bodyNameById.set(n.id, n.name);
    n.children?.forEach(walk);
  };
  walk(graphJson as GNode);
}

/** Resolve a public-body node id to its display name, falling back to the id. */
export function getBodyName(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  return bodyNameById.get(id) ?? id;
}

const partyById = new Map(parties.map((p) => [p.id, p]));
const officeholderById = new Map(officeholders.map((o) => [o.id, o]));
const commitmentById = new Map(commitments.map((c) => [c.id, c]));
const mandateById = new Map(mandates.map((m) => [m.id, m]));
const divisionById = new Map(divisions.map((d) => [d.id, d]));
const billById = new Map(bills.map((b) => [b.id, b]));
const budgetVoteById = new Map(budgetVotes.map((v) => [v.id, v]));
const claimById = new Map(claims.map((c) => [c.id, c]));

/** Resolve a party by id; returns undefined for unknown ids or independents. */
export function getParty(id: string | null | undefined): Party | undefined {
  return id ? partyById.get(id) : undefined;
}

/** Resolve an officeholder by id. */
export function getOfficeholder(id: string | null | undefined): Officeholder | undefined {
  return id ? officeholderById.get(id) : undefined;
}

/** Resolve a commitment by id. */
export function getCommitment(id: string | null | undefined): Commitment | undefined {
  return id ? commitmentById.get(id) : undefined;
}

/** Resolve a mandate by id. */
export function getMandate(id: string | null | undefined): Mandate | undefined {
  return id ? mandateById.get(id) : undefined;
}

/** Resolve a division by id. */
export function getDivision(id: string | null | undefined): Division | undefined {
  return id ? divisionById.get(id) : undefined;
}

/** Resolve a bill by id. */
export function getBill(id: string | null | undefined): Bill | undefined {
  return id ? billById.get(id) : undefined;
}

/** Resolve a budget vote by id. */
export function getBudgetVote(id: string | null | undefined): BudgetVote | undefined {
  return id ? budgetVoteById.get(id) : undefined;
}

/** Resolve a fiscal claim by id. */
export function getClaim(id: string | null | undefined): Claim | undefined {
  return id ? claimById.get(id) : undefined;
}

/** All fiscal claims owned by a given party id; `null` returns PfG-level claims. */
export function claimsForParty(partyId: string | null): Claim[] {
  return claims.filter((c) => c.partyId === partyId);
}

/** All fiscal claims that underwrite the given commitment id. */
export function claimsForCommitment(commitmentId: string): Claim[] {
  return claims.filter((c) => c.commitmentId === commitmentId);
}

/** Net annual exchequer impact (€) of a claim: positive = costs the state, negative = raises revenue. */
export function claimAnnualNetEuros(c: Claim): number {
  const v = c.amountEurosPerYear ?? 0;
  switch (c.nature) {
    case "spend-annual":
    case "transfer":
      return v;
    case "revenue-cut":
      return v; // revenue forgone → costs the state
    case "revenue-raise":
      return -v; // raises revenue → reduces net cost
    case "spend-once":
    case "spend-cumulative":
      return 0; // not an annual line; handled separately by the model
    case "unit-target":
      return 0;
  }
}

const aliasById = new Map(aliases.map((a) => [a.canonicalId, a]));

/** Resolve the external-id alias record for a canonical id, if one exists. */
export function getAlias(id: string | null | undefined): EntityAlias | undefined {
  return id ? aliasById.get(id) : undefined;
}

// --- joins -----------------------------------------------------------------

/** A commitment with its related party / body / officeholder resolved. */
export type ResolvedCommitment = {
  commitment: Commitment;
  party?: Party;
  responsibleOfficeholder?: Officeholder;
  mandate?: Mandate;
};

/** Resolve all foreign keys on a commitment in one pass. */
export function resolveCommitment(c: Commitment): ResolvedCommitment {
  return {
    commitment: c,
    party: getParty(c.partyId),
    responsibleOfficeholder: getOfficeholder(c.responsibleOfficeholderId),
    mandate: getMandate(c.mandateId),
  };
}

/**
 * All commitments an officeholder is responsible for, by their officeholder id.
 */
export function commitmentsForOfficeholder(officeholderId: string): Commitment[] {
  return commitments.filter((c) => c.responsibleOfficeholderId === officeholderId);
}

/** All commitments owned by a given party id. */
export function commitmentsForParty(partyId: string): Commitment[] {
  return commitments.filter((c) => c.partyId === partyId);
}

/** All commitments delivered by a given responsible body (node id). */
export function commitmentsForBody(bodyId: string): Commitment[] {
  return commitments.filter((c) => c.responsibleBodyId === bodyId);
}

/** Every Delivery-dimension score. */
export const deliveryScores: DeliveryScore[] = scores.filter(
  (s): s is DeliveryScore => s.dimension === "delivery",
);

/** Every Diligence-dimension score (one per officeholder with in-term divisions). */
export const diligenceScores: DiligenceScore[] = scores.filter(
  (s): s is DiligenceScore => s.dimension === "diligence",
);

/** Every Mandate-fulfilment-dimension score (one per body with mandate-linked commitments). */
export const mandateFulfilmentScores: MandateFulfilmentScore[] = scores.filter(
  (s): s is MandateFulfilmentScore => s.dimension === "mandate-fulfilment",
);

/** Every Fiscal-stewardship-dimension score (one per body with a budget vote). */
export const fiscalStewardshipScores: FiscalStewardshipScore[] = scores.filter(
  (s): s is FiscalStewardshipScore => s.dimension === "fiscal-stewardship",
);

/** The single government-level Delivery score, if present. */
export function governmentScore(): DeliveryScore | undefined {
  return deliveryScores.find((s) => s.entityType === "government");
}

/** Delivery scores filtered by entity type. */
export function scoresByType(type: AccountabilityScore["entityType"]): DeliveryScore[] {
  return deliveryScores.filter((s) => s.entityType === type);
}

/** The Delivery score for a given officeholder id, if one exists. */
export function deliveryScoreForOfficeholder(id: string): DeliveryScore | undefined {
  return deliveryScores.find((s) => s.entityType === "officeholder" && s.entityId === id);
}

/** The Diligence score for a given officeholder id, if one exists. */
export function diligenceScoreForOfficeholder(id: string): DiligenceScore | undefined {
  return diligenceScores.find((s) => s.entityId === id);
}

/** The Delivery score for a given body (node id), if one exists. */
export function deliveryScoreForBody(bodyId: string): DeliveryScore | undefined {
  return deliveryScores.find((s) => s.entityType === "body" && s.entityId === bodyId);
}

/** The Mandate-fulfilment score for a given body (node id), if one exists. */
export function mandateFulfilmentScoreForBody(bodyId: string): MandateFulfilmentScore | undefined {
  return mandateFulfilmentScores.find((s) => s.entityId === bodyId);
}

/** The Fiscal-stewardship score for a given body (node id), if one exists. */
export function fiscalStewardshipScoreForBody(bodyId: string): FiscalStewardshipScore | undefined {
  return fiscalStewardshipScores.find((s) => s.entityId === bodyId);
}

/** Distinct body ids that carry at least one body-level score in any dimension. */
export const SCORED_BODY_IDS: string[] = Array.from(
  new Set([
    ...deliveryScores.filter((s) => s.entityType === "body").map((s) => s.entityId),
    ...mandateFulfilmentScores.map((s) => s.entityId),
    ...fiscalStewardshipScores.map((s) => s.entityId),
  ]),
).sort((a, b) => (getBodyName(a) ?? a).localeCompare(getBodyName(b) ?? b));

/**
 * Every body (node) id that any accountability entity page links to: scored
 * bodies, bodies responsible for a commitment, mandate-owning bodies, budget-vote
 * bodies and bodies named in an officeholder term. These all need a body route.
 */
export const LINKED_BODY_IDS: string[] = Array.from(
  new Set([
    ...SCORED_BODY_IDS,
    ...commitments.map((c) => c.responsibleBodyId).filter((b): b is string => !!b),
    ...mandates.map((m) => m.bodyId),
    ...budgetVotes.map((v) => v.bodyId),
    ...officeholders.flatMap((o) => o.terms.map((t) => t.bodyId)),
    // Also include any body that participates in a typed edge (Wave 1 + 1.5).
    ...(edgesJson as Array<{ from: { kind: string; id: string }; to: { kind: string; id: string } }>)
      .flatMap((e) => [e.from, e.to])
      .filter((n) => n.kind === "body")
      .map((n) => n.id),
    // And include every body in the structural tree, so freshly-added bodies
    // (regulators like Charities Regulator, ComReg) get a detail route even
    // before they accumulate scores, commitments, mandates or edges.
    // Each route is honest about empty sections: the page renders the body's
    // place in the tree plus whatever data does exist.
    ...bodyNameById.keys(),
  ]),
).sort((a, b) => (getBodyName(a) ?? a).localeCompare(getBodyName(b) ?? b));

/** Human-readable label for a score dimension. */
export const DIMENSION_LABELS: Record<AccountabilityScore["dimension"], string> = {
  delivery: "Delivery",
  diligence: "Diligence",
  "mandate-fulfilment": "Mandate fulfilment",
  "fiscal-stewardship": "Fiscal stewardship",
};

/** The headline rate metric of any score, regardless of dimension. */
export function scoreHeadlineRate(score: AccountabilityScore): number {
  switch (score.dimension) {
    case "delivery":
      return score.deliveryRate;
    case "diligence":
      return score.participationRate;
    case "mandate-fulfilment":
      return score.fulfilmentRate;
    case "fiscal-stewardship":
      return score.stewardshipRate;
  }
}

/**
 * Human-readable label for the entity a score describes, resolving the entity
 * id back to a party / officeholder / body name where possible.
 */
export function scoreEntityLabel(score: AccountabilityScore): string {
  if (score.entityType === "government") return "Government of Ireland";
  if (score.entityType === "party") {
    return getParty(score.entityId)?.name ?? score.entityId;
  }
  if (score.entityType === "officeholder") {
    return getOfficeholder(score.entityId)?.fullName ?? score.entityId;
  }
  return getBodyName(score.entityId) ?? score.entityId;
}

// --- taxonomy --------------------------------------------------------------

/** All government levels, in display order. */
export const GOV_LEVELS: GovLevel[] = ["national", "local-authority", "eu", "constitutional"];

/** All commitment statuses, in lifecycle order. */
export const COMMITMENT_STATUSES: CommitmentStatus[] = [
  "promised",
  "in-progress",
  "delivered",
  "partially-delivered",
  "stalled",
  "broken",
  "abandoned",
];

/** Every policy area observed across the loaded commitments, sorted. */
export const POLICY_AREAS: PolicyArea[] = Array.from(
  new Set(commitments.map((c) => c.policyArea).filter((p): p is PolicyArea => !!p)),
).sort();

/** Every constituency / local-authority area observed across officeholders, sorted. */
export const CONSTITUENCIES: string[] = Array.from(
  new Set(officeholders.map((o) => o.constituency).filter((c): c is string => !!c)),
).sort((a, b) => a.localeCompare(b));

// --- display helpers -------------------------------------------------------

const LEVEL_LABELS: Record<GovLevel, string> = {
  national: "National",
  "local-authority": "Local authority",
  eu: "European",
  constitutional: "Constitutional",
};

/** Title-cased label for a government level. */
export function levelLabel(level: GovLevel): string {
  return LEVEL_LABELS[level];
}

/** Title-cased label for a slug-like enum value (status, origin, policy area). */
export function humanise(value: string): string {
  return value
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** The Delivery score for a given party id, if one exists. */
export function deliveryScoreForParty(id: string): DeliveryScore | undefined {
  return deliveryScores.find((s) => s.entityType === "party" && s.entityId === id);
}

// --- division / vote / bill / mandate joins --------------------------------

/** All member votes cast in a given division. */
export function votesForDivision(divisionId: string): MemberVote[] {
  return memberVotes.filter((v) => v.divisionId === divisionId);
}

/** All member votes cast by a given officeholder. */
export function votesForOfficeholder(officeholderId: string): MemberVote[] {
  return memberVotes.filter((v) => v.officeholderId === officeholderId);
}

/** All divisions concerning a given bill. */
export function divisionsForBill(billId: string): Division[] {
  return divisions.filter((d) => d.billId === billId);
}

/** All commitments linked to a given mandate id. */
export function commitmentsForMandate(mandateId: string): Commitment[] {
  return commitments.filter((c) => c.mandateId === mandateId);
}

/** All officeholders belonging to a given party id. */
export function officeholdersForParty(partyId: string): Officeholder[] {
  return officeholders.filter((o) => o.partyId === partyId);
}

/** All mandates owned by a given body (node id). */
export function mandatesForBody(bodyId: string): Mandate[] {
  return mandates.filter((m) => m.bodyId === bodyId);
}

/** All budget votes attributed to a given body (node id). */
export function budgetVotesForBody(bodyId: string): BudgetVote[] {
  return budgetVotes.filter((v) => v.bodyId === bodyId);
}

/** Divisions an officeholder participated in or was scored against, with their vote. */
export function divisionVotesForOfficeholder(
  officeholderId: string,
): { division: Division; vote: MemberVote["vote"] }[] {
  const voteByDivision = new Map(
    votesForOfficeholder(officeholderId).map((v) => [v.divisionId, v.vote]),
  );
  return divisions
    .filter((d) => voteByDivision.has(d.id))
    .map((d) => ({ division: d, vote: voteByDivision.get(d.id)! }));
}

// --- score → human-readable formula values ---------------------------------

/** Status → delivery value mapping used by the Delivery / Mandate scorers. */
export const STATUS_VALUE: Record<CommitmentStatus, number | "excluded"> = {
  delivered: 1.0,
  "partially-delivered": 0.5,
  "in-progress": 0.3,
  stalled: 0.1,
  broken: 0.0,
  abandoned: 0.0,
  promised: "excluded",
};

/** Significance → weight mapping used by the Delivery / Mandate scorers. */
export const SIGNIFICANCE_WEIGHT: Record<NonNullable<Commitment["significance"]>, number> = {
  flagship: 3,
  standard: 1,
  minor: 0.5,
};

/** Tailwind class fragment colour-coding a commitment status badge.
   Text shades are 300-level so they stay legible on the dark ink card
   backgrounds the accountability surface always renders against. */
export const STATUS_BADGE: Record<CommitmentStatus, string> = {
  promised: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
  "in-progress": "border-amber-500/50 bg-amber-500/20 text-amber-200",
  delivered: "border-emerald-500/50 bg-emerald-500/20 text-emerald-200",
  "partially-delivered": "border-lime-500/50 bg-lime-500/20 text-lime-200",
  stalled: "border-orange-500/50 bg-orange-500/20 text-orange-200",
  broken: "border-red-500/50 bg-red-600/25 text-red-200",
  abandoned: "border-stone-500/50 bg-stone-600/25 text-stone-300",
};
