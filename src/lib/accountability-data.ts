/**
 * Accountability data layer. Imports the static JSON datasets in
 * data/accountability/, lightly type-checks them, and exposes typed accessors
 * plus join helpers (commitment -> party/body/officeholder, score -> entity,
 * officeholder -> commitments). Static-export safe: no server fetch, all data
 * is bundled at build time.
 */
import type {
  AccountabilityScore,
  Commitment,
  CommitmentStatus,
  DeliveryScore,
  GovLevel,
  Mandate,
  Officeholder,
  Party,
  PolicyArea,
  ScoresDataset,
} from "@/types/accountability";
import partiesJson from "../../data/accountability/parties.json";
import officeholdersJson from "../../data/accountability/officeholders.json";
import officeholdersLocalJson from "../../data/accountability/officeholders-local.json";
import commitmentsJson from "../../data/accountability/commitments.json";
import commitmentsManifestoJson from "../../data/accountability/commitments-manifesto.json";
import mandatesJson from "../../data/accountability/mandates.json";
import scoresJson from "../../data/accountability/scores.json";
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

/** The single government-level Delivery score, if present. */
export function governmentScore(): DeliveryScore | undefined {
  return deliveryScores.find((s) => s.entityType === "government");
}

/** Delivery scores filtered by entity type. */
export function scoresByType(type: AccountabilityScore["entityType"]): DeliveryScore[] {
  return deliveryScores.filter((s) => s.entityType === type);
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

/** Tailwind class fragment colour-coding a commitment status badge. */
export const STATUS_BADGE: Record<CommitmentStatus, string> = {
  promised: "border-zinc-500/40 bg-zinc-500/15 text-zinc-700",
  "in-progress": "border-amber-600/40 bg-amber-500/15 text-amber-700",
  delivered: "border-emerald-600/40 bg-emerald-500/15 text-emerald-700",
  "partially-delivered": "border-lime-600/40 bg-lime-500/15 text-lime-700",
  stalled: "border-orange-600/40 bg-orange-500/15 text-orange-700",
  broken: "border-red-700/40 bg-red-600/15 text-red-700",
  abandoned: "border-rose-800/40 bg-rose-700/15 text-rose-800",
};
