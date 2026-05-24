/**
 * Accountability data model (Phase 0 foundation).
 * Layers government duties, officeholders and political commitments on top of
 * the structural tree in data/irish-public-sector.json. Every fact-bearing
 * record carries one or more `Source` entries so claims stay auditable.
 */

/** Tier of government a record belongs to. */
export type GovLevel = 'national' | 'local-authority' | 'eu' | 'constitutional';

/**
 * Senior civil-service grade for officeholders who form the permanent
 * government. Ministers turn over; this layer does not. See
 * docs/power-and-blockers.md for the rationale.
 */
export type CivilServiceGrade =
  | 'secretary-general'
  | 'assistant-secretary'
  | 'principal-officer'
  | 'advisor';

/** A political party. */
export type Party = {
  /** Stable slug identifier. */
  id: string;
  /** Full registered name. */
  name: string;
  /** Common abbreviation, e.g. "FF". */
  abbreviation: string;
  /** Brand colour as a hex string, e.g. "#66BB66". */
  colour: string;
  /** Officeholder id of the current party leader, if known. */
  currentLeaderId?: string;
};

/** A citation backing a fact-bearing record. */
export type Source = {
  /** Canonical URL of the source document. */
  url: string;
  /** Human-readable title of the source. */
  title: string;
  /** Publishing organisation, e.g. "gov.ie". */
  publisher: string;
  /** ISO date the source was retrieved (YYYY-MM-DD). */
  retrievedAt: string;
  /** How much weight to place on this source. */
  confidence: 'high' | 'medium' | 'low';
};

/** A period during which a person held a particular role at a body. */
export type Term = {
  /** ISO date the term began (YYYY-MM-DD). */
  from: string;
  /** ISO date the term ended, or null if ongoing. */
  to: string | null;
  /** Role held, e.g. "Taoiseach" or "Minister for Finance". */
  role: string;
  /** References a node id in data/irish-public-sector.json. */
  bodyId: string;
};

/**
 * A source system that issues its own identifiers for people or bodies.
 * The same entity appears under different ids in each of these systems, so
 * reconciliation maps them all to one canonical id.
 */
export type ExternalIdSource =
  | 'oireachtas'
  | 'elections-ireland'
  | 'gov-ie'
  | 'european-parliament'
  | 'local-authority';

/** One identifier for an entity within a single external source system. */
export type ExternalId = {
  /** Which source system issued this id. */
  source: ExternalIdSource;
  /** The identifier as it appears in that system (verbatim, not slugified). */
  externalId: string;
  /** Canonical URL of the record in that source system. */
  sourceUrl: string;
};

/**
 * Maps one canonical entity to every external identity and name spelling it is
 * known by. Produced and maintained by scripts/reconcile-entities.mjs.
 *
 * INVARIANT: `canonicalId` is stable and is NEVER reused. Once assigned to an
 * entity it belongs to that entity permanently; if an entity is removed its
 * canonical id is retired, never handed to a different entity. This is what lets
 * records from independent sources reconcile reliably over time.
 */
export type EntityAlias = {
  /**
   * Stable canonical id. For officeholders this equals the `Officeholder.id`
   * slug, which is the project-wide canonical key for a person.
   */
  canonicalId: string;
  /** Every external-system identity for this entity. */
  externalIds: ExternalId[];
  /**
   * Every name spelling seen for this entity across sources (e.g. Irish and
   * anglicised forms, "Pádraig"/"Patrick"). Used for fuzzy name matching.
   */
  knownNames: string[];
};

/**
 * An elected or appointed officeholder.
 *
 * Design choice for alias linkage: officeholders do NOT embed their external
 * ids inline. Instead the canonical `Officeholder.id` slug doubles as the
 * `EntityAlias.canonicalId`, and external ids live in a separate alias table
 * (data/accountability/aliases.sample.json). This keeps the published
 * officeholder records stable when only upstream ids change, lets the
 * reconciliation layer evolve independently, and avoids duplicating identity
 * data across every fetcher snapshot.
 */
export type Officeholder = {
  /** Stable slug identifier. Also serves as the `EntityAlias.canonicalId`. */
  id: string;
  /** Full name. */
  fullName: string;
  /** Party id, or null for independents. */
  partyId: string | null;
  /** Tier of government this officeholder operates at. */
  level: GovLevel;
  /** Electoral constituency or area, if applicable. */
  constituency?: string;
  /** Senior civil-service grade, when the officeholder is a permanent official rather than an elected/appointed political figure. */
  civilServiceGrade?: CivilServiceGrade;
  /** Roles held over time. */
  terms: Term[];
  /** Citations backing this record. */
  sources: Source[];
  /**
   * Optional inline alias linkage. Normally left undefined: the canonical alias
   * table is the source of truth. Populated only when a caller wants a record
   * with its external ids resolved in-place (e.g. an API response).
   */
  aliases?: EntityAlias;
};

/** A statutory or constitutional duty assigned to a body. */
export type Mandate = {
  /** Stable slug identifier. */
  id: string;
  /** References a node id in data/irish-public-sector.json. */
  bodyId: string;
  /** Short title of the duty. */
  title: string;
  /** What the body is obliged to do. */
  description: string;
  /** Legislation or constitutional articles establishing the mandate. */
  legislativeReferences?: string[];
  /** Citations backing this record. */
  sources: Source[];
};

/** Delivery state of a commitment. */
export type CommitmentStatus =
  | 'promised'
  | 'in-progress'
  | 'delivered'
  | 'partially-delivered'
  | 'broken'
  | 'abandoned'
  | 'stalled';

/**
 * Whether the substantive outcome a commitment was meant to move actually
 * moved, independent of whether the commitment was delivered on paper. This
 * is the "absorbed reform" signal from `docs/power-and-blockers.md` (section
 * "Absorbed reform - outcome status separate from delivery status"): a
 * commitment can be `delivered` while the measurable outcome it targeted
 * stays flat ("innovation theatre"). `outcomeStatus` lets that be surfaced
 * separately from `CommitmentStatus`.
 *
 * Values:
 * - `not-applicable` — too early to tell, or the commitment is purely
 *   administrative with no measurable outcome.
 * - `outcome-unchanged` — delivered on paper; the measurable outcome did
 *   not move. Only set when the underlying commitment is `delivered` or
 *   `partially-delivered`.
 * - `outcome-improved` — delivered and the outcome moved in the intended
 *   direction. Requires `outcomeEvidence` with a sourced outcome metric.
 * - `outcome-worsened` — delivered but the outcome moved against intent.
 *   Requires `outcomeEvidence` with a sourced outcome metric.
 * - `contested` — disputed, or the evidence is mixed.
 */
export type OutcomeStatus =
  | 'not-applicable'
  | 'outcome-unchanged'
  | 'outcome-improved'
  | 'outcome-worsened'
  | 'contested';

/** Where a commitment was first made. */
export type CommitmentOrigin =
  | 'programme-for-government'
  | 'manifesto'
  | 'budget'
  | 'ministerial-statement';

/**
 * Controlled policy-area taxonomy for classifying commitments. Kept flat and
 * department-aligned so commitments can be grouped, filtered and reported on by
 * theme. The same vocabulary is enforced by scripts/validate-accountability-data.mjs.
 */
export type PolicyArea =
  | 'housing'
  | 'health'
  | 'mental-health'
  | 'disability'
  | 'children-and-youth'
  | 'education'
  | 'higher-education'
  | 'climate-and-environment'
  | 'energy'
  | 'transport'
  | 'justice-and-policing'
  | 'migration'
  | 'enterprise-and-employment'
  | 'agriculture-and-marine'
  | 'social-protection'
  | 'finance-and-taxation'
  | 'defence'
  | 'rural-and-community'
  | 'arts-culture-and-sport'
  | 'foreign-affairs'
  | 'public-service-reform';

/** A trackable government or party commitment. */
export type Commitment = {
  /** Stable slug identifier. */
  id: string;
  /** Short title of the commitment. */
  title: string;
  /** What was promised. */
  description: string;
  /** Where the commitment originated. */
  origin: CommitmentOrigin;
  /** Current delivery state. */
  status: CommitmentStatus;
  /** Owning party id, or null if not party-specific. */
  partyId: string | null;
  /** Body responsible for delivery (node id), or null. */
  responsibleBodyId: string | null;
  /** Officeholder responsible for delivery, or null. */
  responsibleOfficeholderId: string | null;
  /** Related mandate id, or null. */
  mandateId: string | null;
  /** Citations and evidence backing the status. */
  evidence: Source[];
  /** ISO date the commitment was first stated (YYYY-MM-DD). */
  firstStatedAt: string;
  /** ISO date the record was last reviewed (YYYY-MM-DD). */
  lastUpdatedAt: string;
  /**
   * Controlled policy-area classification. Optional for backward compatibility
   * with existing sample data; populated on all production commitments.
   */
  policyArea?: PolicyArea;
  /** ISO date (YYYY-MM-DD) the commitment is expected to be delivered by, or null. */
  expectedDeliveryBy?: string | null;
  /** Relative importance, used to weight the commitment in delivery scoring. */
  significance?: 'flagship' | 'standard' | 'minor';
  /** Whether the commitment states a measurable numeric target. */
  hasNumericTarget?: boolean;
  /** Whether the commitment states a delivery deadline. */
  hasDeadline?: boolean;
  /**
   * Outcome signal separate from delivery `status`. Surfaces absorbed reform
   * ("delivered + outcome-unchanged" - innovation theatre).
   *
   * From methodology version `delivery-2.0.0` onwards this field feeds the
   * Delivery scorer's new `outcomeAdjustedRate` alongside the unchanged
   * `deliveryRate`. The pure `deliveryRate` is preserved; only the new
   * `outcomeAdjustedRate` reflects the adjustment. Absence of this field is
   * treated as "no adjustment", not as `outcome-unchanged` - missing data is
   * surfaced through coverage, not by penalising the score. See
   * `data/accountability/scoring-methodology.md` section
   * "Delivery 2.0.0 - outcome-aware adjustment".
   */
  outcomeStatus?: OutcomeStatus;
  /**
   * Citations carrying the sourced outcome metric behind `outcomeStatus`.
   * REQUIRED with at least one source when `outcomeStatus` is
   * `'outcome-improved'` or `'outcome-worsened'` — claiming the outcome
   * moved demands a citation showing the movement. Optional for
   * `'not-applicable'`, `'outcome-unchanged'` and `'contested'`, where
   * absence of movement or contested evidence may be the point.
   */
  outcomeEvidence?: Source[];
};

/** Which house of the Oireachtas a division or bill belongs to. */
export type Chamber = 'dail' | 'seanad';

/**
 * A bill before the Oireachtas. Sourced from the Oireachtas /legislation API.
 * Used to give voting divisions a legislative subject where one exists.
 */
export type Bill = {
  /** Stable slug identifier, derived from bill year and number. */
  id: string;
  /** Short title of the bill, e.g. "Planning and Development Bill 2023". */
  title: string;
  /** Bill number as issued by the Oireachtas, e.g. "2023/49". */
  billNumber: string;
  /** Whether the bill is Government- or Private-sponsored. */
  sponsorType: 'government' | 'private-member' | 'committee' | 'unknown';
  /** Free-text sponsor description (minister title or member name), if known. */
  sponsor: string | null;
  /** Current legislative status, e.g. "Current", "Enacted", "Lapsed". */
  status: string;
  /** Citations backing this record. */
  sources: Source[];
};

/** How a single division concluded. */
export type DivisionOutcome = 'carried' | 'lost' | 'tied' | 'unknown';

/** Vote tallies for a division. */
export type DivisionTallies = {
  /** Number of members voting Tá (yes). */
  ta: number;
  /** Number of members voting Níl (no). */
  nil: number;
  /** Number of members voting Staon (abstain). */
  staon: number;
};

/**
 * A recorded vote (division) in the Dáil or Seanad. Sourced from the
 * Oireachtas /divisions API. Individual member votes live in `MemberVote`.
 */
export type Division = {
  /** Stable slug identifier, derived from chamber, date and vote id. */
  id: string;
  /** Which house held the division. */
  chamber: Chamber;
  /** ISO date the division took place (YYYY-MM-DD). */
  date: string;
  /** Subject put to the vote, e.g. an amendment or motion description. */
  subject: string;
  /** Id of the related `Bill`, or null when the division has no bill. */
  billId: string | null;
  /** How the division concluded. */
  outcome: DivisionOutcome;
  /** Aggregate vote tallies. */
  tallies: DivisionTallies;
  /** Citations backing this record. */
  sources: Source[];
};

/** How an officeholder voted in a division. */
export type VoteChoice = 'ta' | 'nil' | 'staon' | 'absent';

/**
 * One officeholder's vote in one division. The join between `Division` and
 * `Officeholder`, keyed by the Oireachtas member URI via aliases.json.
 */
export type MemberVote = {
  /** Id of the `Division` this vote belongs to. */
  divisionId: string;
  /** Canonical id of the `Officeholder` who cast the vote. */
  officeholderId: string;
  /** The vote cast. */
  vote: VoteChoice;
};

/** Top-level aggregate of all accountability records. */
export type AccountabilityDataset = {
  parties: Party[];
  officeholders: Officeholder[];
  mandates: Mandate[];
  commitments: Commitment[];
};

/**
 * A Vote in the Estimates of Public Expenditure — the unit Dáil Éireann votes
 * money to. Each main department is funded through one or more Votes. Links to
 * a body node so spending can be tied to duties and commitments.
 */
export type BudgetVote = {
  /** Stable slug identifier, e.g. "vote-38-health". */
  id: string;
  /** Official Vote number in the Estimates, e.g. 38. */
  voteNumber: number;
  /** Vote title as published in the Estimates. */
  title: string;
  /** References a node id in data/irish-public-sector.json. */
  bodyId: string;
  /** Fiscal year the allocation applies to, e.g. 2026. */
  fiscalYear: number;
  /**
   * Gross allocation (estimate) for the fiscal year, in euros. This is the
   * planned figure, distinct from outturn (actual spend).
   */
  grossAllocation: number;
  /**
   * Actual gross expenditure (outturn) for the fiscal year, in euros, where
   * published. Omitted when the year is not yet closed.
   */
  outturn?: number;
  /** Citations backing this record. */
  sources: Source[];
};

/**
 * A Programme within a Vote — the policy-level grouping of subheads in the
 * Estimates (Vote → Programme → Subhead).
 */
export type BudgetProgramme = {
  /** Stable slug identifier. */
  id: string;
  /** Id of the owning `BudgetVote`. */
  voteId: string;
  /** Programme title as published in the Estimates. */
  title: string;
  /** Allocation (estimate) for the programme, in euros. */
  allocation: number;
  /** Actual expenditure (outturn) for the programme, in euros, where published. */
  outturn?: number;
  /** Citations backing this record. */
  sources: Source[];
};

/**
 * A Subhead within a Programme — the most granular line in the Estimates,
 * identified by a letter/number code (e.g. "A.3").
 */
export type BudgetSubhead = {
  /** Stable slug identifier. */
  id: string;
  /** Id of the owning `BudgetVote`. */
  voteId: string;
  /** Id of the owning `BudgetProgramme`. */
  programmeId: string;
  /** Subhead title as published in the Estimates. */
  title: string;
  /** Allocation (estimate) for the subhead, in euros. */
  allocation: number;
  /** Actual expenditure (outturn) for the subhead, in euros, where published. */
  outturn?: number;
  /** Citations backing this record. */
  sources: Source[];
};

/** Top-level aggregate of the public-expenditure (spending & budget) layer. */
export type SpendingDataset = {
  /** Vote-level allocations. */
  votes: BudgetVote[];
  /** Programme-level breakdown within votes. */
  programmes: BudgetProgramme[];
  /** Subhead-level breakdown within programmes. */
  subheads: BudgetSubhead[];
};

/** Scoring dimensions emitted by scripts/compute-scores.mjs. */
export type ScoreDimension =
  | 'delivery'
  | 'diligence'
  | 'mandate-fulfilment'
  | 'fiscal-stewardship';

/**
 * One commitment's contribution to a delivery or mandate-fulfilment score. The
 * scorer is decomposable: every commitment-based score expands into exactly
 * these rows, so any number can be traced back to the commitments behind it.
 */
export type ScoreContribution = {
  /** The commitment this row accounts for. */
  commitmentId: string;
  /** Commitment status at scoring time. */
  status: CommitmentStatus;
  /** Significance weight applied to this commitment. */
  weight: number;
  /** Status-derived delivery value in [0,1] (0 for an excluded `promised`). */
  value: number;
  /** True if this row counts toward the score; false if excluded (not yet due). */
  counted: boolean;
  /** Optional explanation, e.g. why the row was excluded. */
  note?: string;
  /**
   * The `outcomeStatus` the row was scored against, when the delivery-2.0.0
   * outcome-aware adjustment fired (or was considered). Additive and optional:
   * absent on rows produced under `delivery-1.0.0` or where the commitment
   * has no `outcomeStatus`. When present, `note` explains any value change.
   * See `data/accountability/scoring-methodology.md` section "Delivery 2.0.0".
   */
  outcomeStatusApplied?: OutcomeStatus;
};

/**
 * One division's contribution to a Diligence score. Every Diligence score
 * expands into exactly these rows, one per division held during the
 * officeholder's term.
 */
export type DivisionContribution = {
  /** The division this row accounts for. */
  divisionId: string;
  /** How the officeholder voted (`absent` when no member-vote row exists). */
  vote: VoteChoice;
  /** 1 when the officeholder participated (`ta`/`nil`/`staon`), else 0. */
  value: number;
  /** True if this division counts toward the participation rate. */
  counted: boolean;
  /** Optional explanation. */
  note?: string;
};

/**
 * One budget vote's contribution to a Fiscal-stewardship score. Every
 * Fiscal-stewardship score expands into exactly these rows, one per budget
 * vote attributed to the body.
 */
export type BudgetContribution = {
  /** The budget vote this row accounts for. */
  voteId: string;
  /** Gross allocation (estimate) for the vote, in euros. */
  allocation: number;
  /** Actual gross outturn for the vote, in euros, or null when not yet published. */
  outturn: number | null;
  /** |allocation - outturn| / allocation, or null when outturn is unknown. */
  variance: number | null;
  /** Stewardship value in [0,1] derived from variance, or 0 when uncovered. */
  value: number;
  /** True if this row is backed by a published outturn. */
  counted: boolean;
  /** Optional explanation, e.g. that outturn is not yet published. */
  note?: string;
};

/**
 * A versioned, deterministic accountability score for one entity, produced by
 * scripts/compute-scores.mjs from a rules function (never a learned model).
 *
 * This is a discriminated union on `dimension`. Every member shares the common
 * envelope (`entityType`, `entityId`, `coverage`, `methodologyVersion`,
 * `asOf`); each dimension then carries its own metric fields and its own
 * decomposition array. The `delivery` member is unchanged from methodology
 * version `delivery-1.0.0`, so existing Delivery scores and the UI that reads
 * `deliveryRate`/`onTrackRate`/`commitmentCount`/`breakdown` keep working.
 */
export type AccountabilityScore =
  | DeliveryScore
  | DiligenceScore
  | MandateFulfilmentScore
  | FiscalStewardshipScore;

/** Fields shared by every scoring dimension. */
type ScoreBase = {
  /** What kind of entity this score describes. */
  entityType: 'party' | 'officeholder' | 'body' | 'government';
  /** Id of the scored entity (party/officeholder/body id, or "government"). */
  entityId: string;
  /** Data completeness for this score (in [0,1]). Never omitted. */
  coverage: number;
  /** Version of the scoring methodology used. */
  methodologyVersion: string;
  /** ISO date (YYYY-MM-DD) the score was computed. */
  asOf: string;
};

/**
 * Delivery dimension: weighted commitment delivery for an entity.
 *
 * Two rates are surfaced side by side, additively:
 * - `deliveryRate` is the pure delivery rate as defined by methodology version
 *   `delivery-1.0.0`: weight-weighted mean of status-derived values, with no
 *   outcome adjustment. Kept stable so existing readers do not break and so the
 *   "delivered on paper" headline remains directly comparable across time.
 * - `outcomeAdjustedRate` (new in `delivery-2.0.0`) applies the outcome-aware
 *   adjustment from `docs/power-and-blockers.md`: a `delivered` commitment whose
 *   `outcomeStatus === 'outcome-unchanged'` is halved (the absorbed-reform
 *   haircut); `outcome-worsened` zeros it; `outcome-improved` keeps full value;
 *   `undefined` and `not-applicable` are untouched.
 *
 * The GAP between the two rates is the absorbed-reform signal: how much of
 * delivery is "delivered and worked" vs "delivered on paper". When no
 * commitments carry `outcomeStatus`, the two rates are identical.
 *
 * Every Delivery score produced under this methodology is stamped
 * `methodologyVersion: 'delivery-2.0.0'`. Older scores keep their original
 * stamp; we never silently backfill historical scores under a new methodology.
 */
export type DeliveryScore = ScoreBase & {
  dimension: 'delivery';
  /** Pure (delivery-1.0.0 style) weighted delivery value over due commitments (in [0,1]). */
  deliveryRate: number;
  /**
   * Outcome-aware (delivery-2.0.0) weighted delivery value over due commitments
   * (in [0,1]). Equals `deliveryRate` when no commitment in scope carries an
   * `outcomeStatus` other than `not-applicable`/undefined.
   */
  outcomeAdjustedRate: number;
  /** Share of not-yet-due `promised` commitments still on track (in [0,1]). */
  onTrackRate: number;
  /** Total commitments attributed to this entity. */
  commitmentCount: number;
  /** Per-commitment decomposition of the score. */
  breakdown: ScoreContribution[];
};

/**
 * Diligence dimension: an officeholder's parliamentary participation rate over
 * the divisions held during their term.
 */
export type DiligenceScore = ScoreBase & {
  dimension: 'diligence';
  /** Divisions voted in ÷ divisions held during the term (in [0,1]). */
  participationRate: number;
  /** Total divisions held during the officeholder's term. */
  divisionCount: number;
  /** Divisions the officeholder cast a vote in (`ta`/`nil`/`staon`). */
  votedCount: number;
  /** Per-division decomposition of the score. */
  breakdown: DivisionContribution[];
};

/**
 * Mandate-fulfilment dimension: how well a body's mandate-linked commitments
 * are being delivered. Reuses the Delivery status→value mapping.
 */
export type MandateFulfilmentScore = ScoreBase & {
  dimension: 'mandate-fulfilment';
  /** Weighted delivery value over the body's due mandate-linked commitments (in [0,1]). */
  fulfilmentRate: number;
  /** Distinct mandates of this body that have at least one linked commitment. */
  mandateCount: number;
  /** Total mandate-linked commitments attributed to this body. */
  commitmentCount: number;
  /** Per-commitment decomposition of the score. */
  breakdown: ScoreContribution[];
};

/**
 * Fiscal-stewardship dimension: allocation-vs-outturn variance for a body's
 * budget votes. Where outturn is not yet published the vote is uncovered and
 * scores zero; coverage flags how much of the budget is verifiable.
 */
export type FiscalStewardshipScore = ScoreBase & {
  dimension: 'fiscal-stewardship';
  /** Allocation-weighted stewardship value over votes with a published outturn (in [0,1]). */
  stewardshipRate: number;
  /** Total budget votes attributed to this body. */
  voteCount: number;
  /** Budget votes that have a published outturn. */
  outturnVoteCount: number;
  /** Per-budget-vote decomposition of the score. */
  breakdown: BudgetContribution[];
};

/** Top-level aggregate of all computed accountability scores. */
export type ScoresDataset = {
  /** Version of the scoring methodology used for every score below. */
  methodologyVersion: string;
  /** ISO date (YYYY-MM-DD) the scores were generated. */
  generatedAt: string;
  /** Every computed score. */
  scores: AccountabilityScore[];
};

/**
 * Typed relationship between two nodes (foundation of the systems layer; see
 * docs/systems-layer.md). The node graph already names every actor; the edge
 * layer names the relationships between them. Every edge cites sources like
 * every other fact in the dataset.
 *
 * Type vocabulary (start narrow, extend additively):
 * - `regulates`         A sets rules B must follow.
 * - `funds`             A provides budget allocation to B.
 * - `accountable-to`    A reports to or is answerable to B.
 * - `appoints`          A appoints the head or members of B.
 * - `requires-input-from` Process edge: A needs B's input to act.
 * - `set-by`            A rule, value or limit applying to B is set by A;
 *                       the `setBy` flag records whether that is statute,
 *                       a statutory instrument, ministerial guidance, a
 *                       circular, or unwritten administrative practice.
 *                       Guidance-only rules are high-leverage: they can be
 *                       changed without primary legislation.
 * - `vetoes`            A can stop a B-led change.
 * - `must-be-consulted` A must be in the room for a B decision.
 * - `informal-blocker`  A has no formal authority over B but has practical
 *                       power to slow or kill. Cite honestly; usually
 *                       `medium`/`low` confidence.
 * - `gatekeeps-access-to` A controls who gets to talk to B.
 */
export type EdgeType =
  | 'regulates'
  | 'funds'
  | 'accountable-to'
  | 'appoints'
  | 'requires-input-from'
  | 'set-by'
  | 'vetoes'
  | 'must-be-consulted'
  | 'informal-blocker'
  | 'gatekeeps-access-to';

/**
 * Source of the rule for a `set-by` edge. Distinguishes primary legislation
 * (hard to change) from circular or administrative practice (changeable
 * without an Act), which is the high-leverage signal in Meadows' framing.
 */
export type EdgeSource =
  | 'statute'
  | 'statutory-instrument'
  | 'ministerial-guidance'
  | 'circular'
  | 'administrative-practice';

/**
 * Reference to one node on either side of an edge. Discriminated by `kind`
 * so the validator can resolve each id against the right dataset:
 * `body` → `data/irish-public-sector.json`,
 * `officeholder` → `officeholders.json` / `officeholders-local.json`,
 * `party` → `parties.json`,
 * `mandate` → `mandates.json`.
 */
export type EdgeNodeRef =
  | { kind: 'body'; id: string }
  | { kind: 'officeholder'; id: string }
  | { kind: 'party'; id: string }
  | { kind: 'mandate'; id: string };

/**
 * One typed relationship between two nodes.
 *
 * `setBy` is required iff `type === 'set-by'`, otherwise it must be absent.
 * `meadowsLevel` optionally tags the edge with one of Donella Meadows' twelve
 * leverage points (1 = highest leverage, 12 = lowest); see docs/systems-layer.md.
 */
export type Edge = {
  /** Stable slug identifier. */
  id: string;
  /** Relationship type. */
  type: EdgeType;
  /** Source node of the relationship. */
  from: EdgeNodeRef;
  /** Target node of the relationship. */
  to: EdgeNodeRef;
  /** For `set-by` edges, where the rule lives. Absent for all other types. */
  setBy?: EdgeSource;
  /** Citations backing this edge. At least one is required. */
  sources: Source[];
  /** Optional one-line description of the relationship. */
  description?: string;
  /** Optional Meadows leverage level (1 = highest, 12 = lowest). */
  meadowsLevel?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  /** Optional free-text notes (e.g. caveats, scope, evidence pointers). */
  notes?: string;
};

/** Top-level aggregate of the typed-edge layer. */
export type EdgeDataset = {
  edges: Edge[];
};

/**
 * Donella Meadows' twelve leverage points (1 = highest leverage, 12 = lowest).
 * Lifted to a named alias so the systems layer (`SystemStep`, `System`) can
 * reuse the exact integer literal union already used by `Edge.meadowsLevel`.
 * See `docs/systems-layer.md`.
 */
export type MeadowsLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/**
 * Named identifier for each of Meadows' twelve leverage points. The numeric
 * `MeadowsLevel` is the ordering (1 = highest leverage), this is the name of
 * the lever at that level. Mapping table is in `docs/systems-layer.md`; the
 * runtime constant living alongside this type is exported from
 * `src/lib/meadows.ts` so non-TS code can resolve the name as well.
 */
export type MeadowsLeverName =
  | 'constants-parameters'
  | 'buffer-sizes'
  | 'stock-flow-structure'
  | 'delay-lengths'
  | 'negative-feedback'
  | 'positive-feedback'
  | 'information-flows'
  | 'rules-of-system'
  | 'self-organisation'
  | 'goals'
  | 'paradigm'
  | 'transcend-paradigm';

/**
 * One possible outcome of a `SystemStep`. A step can branch into several
 * outcomes (granted, refused, deferred, appealed); an outcome optionally
 * points at the next step in the chain via `nextStepId`. See
 * `docs/systems-layer.md` ("System / process maps").
 */
export type OutcomeStep = {
  /** Stable slug identifier (unique within its `SystemStep`). */
  id: string;
  /** One-line description, e.g. "permission granted" or "decision deferred". */
  outcome: string;
  /**
   * Optional id of the next `SystemStep` reached when this outcome fires.
   * Omitted when the outcome terminates the chain (final-state outcomes).
   */
  nextStepId?: string;
};

/**
 * One step in a modelled `System`. Carries the actors involved (referencing
 * existing nodes via `EdgeNodeRef`), an optional Meadows leverage tag, the
 * possible outcomes after the step, and at least one `Source`. The point of
 * the systems layer is decomposability: every step must be traceable to a
 * citation. See `docs/systems-layer.md`.
 */
export type SystemStep = {
  /** Stable slug identifier (unique within its `System`). */
  id: string;
  /** Ascending integer ordering within the `System`. */
  order: number;
  /** Short human-readable title. */
  title: string;
  /** One-paragraph description of what happens at this step. */
  description: string;
  /**
   * Actors involved at this step. Resolves against the same datasets as an
   * `Edge` endpoint: `body`, `officeholder`, `party`, `mandate`.
   */
  actorRefs: EdgeNodeRef[];
  /** Free-text typical duration (e.g. "8 weeks", "no statutory limit"). */
  timeframe?: string;
  /** Optional Meadows leverage level (1 = highest, 12 = lowest). */
  meadowsLevel?: MeadowsLevel;
  /**
   * One-line rationale for the Meadows tag, e.g.
   * "rules-of-system: 8-week clock set by statute, not guidance".
   */
  meadowsNote?: string;
  /** Possible outcomes after this step. At least one is recommended. */
  outcomes: OutcomeStep[];
  /** Citations backing this step. At least one is required. */
  sources: Source[];
  /** Optional free-text notes. */
  notes?: string;
};

/**
 * A coherent slice of public life modelled as an ordered set of steps with
 * typed actors, outcomes, leverage tags, and a cross-reference into the
 * existing edge layer. v0 is one system, hand-curated, deep before broad.
 *
 * The `meadowsLeveragePoints` array is the analysis output per
 * `docs/systems-layer.md`: "a decomposable, sourced list of candidates for a
 * human to interrogate" - not a policy recommendation.
 */
export type System = {
  /** Stable slug identifier, e.g. "planning-permission-residential". */
  id: string;
  /** Human-readable title. */
  title: string;
  /** One-paragraph description of the slice of public life being modelled. */
  description: string;
  /** Id of the entry-point step (resolves into `steps`). */
  firstStepId: string;
  /** The ordered process steps. Order is given by `SystemStep.order`. */
  steps: SystemStep[];
  /**
   * Ids of existing `Edge`s from `edges.json` that this system relies on.
   * Cross-reference only - edges live in the edge layer, never duplicated here.
   */
  edgesUsed: string[];
  /**
   * Decomposable list of the most leverage-rich steps in this system, as
   * candidates for a human to interrogate. Each entry points at a step in
   * `steps` and explains why that lever matters.
   */
  meadowsLeveragePoints: {
    /** Id of the `SystemStep` this leverage point references. */
    stepId: string;
    /** Meadows leverage level for the lever this step sits on. */
    level: MeadowsLevel;
    /** One-line rationale for why this step is high-leverage. */
    rationale: string;
  }[];
  /** Citations backing the system as a whole. At least one is required. */
  sources: Source[];
  /** Schema version for forward-compatibility (v0 = "1.0.0"). */
  version: string;
};

/** Top-level aggregate of the systems layer. */
export type SystemDataset = {
  systems: System[];
};

/**
 * Kinds of accountability entity that can carry a plain-language summary. Each
 * value resolves into a dataset accessor in `src/lib/accountability-data.ts`,
 * so the validator can confirm `entityRef.id` actually exists for the kind.
 */
export type EntityKind =
  | 'bill'
  | 'body'
  | 'commitment'
  | 'division'
  | 'mandate'
  | 'officeholder'
  | 'party';

/** Pointer to one accountability entity, discriminated by `kind`. */
export type EntityRef = {
  /** Which dataset the `id` resolves against. */
  kind: EntityKind;
  /** The entity's stable slug id within that dataset. */
  id: string;
};

/**
 * How a summary was produced. `llm` is generated by `pnpm data:summaries`
 * against the source records (records remain the ground truth). `template` is
 * a deterministic, field-driven sentence assembly with no model in the loop -
 * used for high-volume kinds such as officeholders where the bullet shapes are
 * fully captured by structured data.
 */
export type SummarySource = 'llm' | 'template';

/**
 * One plain-language bullet on an `EntitySummary`. Every bullet cites at least
 * one `Source`; the validator enforces that each cited URL matches verbatim a
 * Source url already present on the underlying records (no invented citations).
 */
export type SummaryBullet = {
  /** Plain-English sentence at a layperson reading level. */
  text: string;
  /** At least one citation from the underlying records. */
  sources: Source[];
};

/**
 * One impact relationship between the summarised entity and another entity.
 * `direct` edges are 1-hop (resolved from the entity's own foreign keys or
 * from the typed-edge layer); `indirect` edges are 2-hop, with `via` naming
 * the intermediate entity id so the path is fully traceable.
 */
export type ImpactEdge = {
  /** 1-hop (`direct`) or 2-hop (`indirect`) from the summarised entity. */
  kind: 'direct' | 'indirect';
  /** For `indirect`, the intermediate entity id traversed to reach `target`. */
  via?: string;
  /** Entity reached at the end of the path. */
  target: EntityRef;
  /** One-line relationship label, e.g. "creates mandate", "is appointed by". */
  relation: string;
};

/**
 * A reference into the systems layer surfaced alongside the entity summary.
 * Both `systemId` and `stepId` must resolve against `data/accountability/systems.json`,
 * and `meadowsLevel` mirrors the lever recorded on the step. The `rationale`
 * comes from the step's `meadowsNote` (or is template-derived).
 */
export type LeveragePoint = {
  /** `System.id` from `data/accountability/systems.json`. */
  systemId: string;
  /** `SystemStep.id` within that system. */
  stepId: string;
  /** Meadows leverage level for the lever, mirroring the step. */
  meadowsLevel: MeadowsLevel;
  /** Short rationale for why the lever matters for the summarised entity. */
  rationale: string;
};

/**
 * A plain-language summary of one accountability entity plus its semantic
 * impact analysis. Summaries are derivative bullets generated from the
 * underlying records; the records remain the ground truth. Every bullet
 * carries at least one citation back to the source records.
 *
 * See `data/accountability/summaries.README.md` for the generation pipeline
 * and the source-of-truth rule. The validator enforces that no bullet cites a
 * URL that does not already appear in the entity's own records.
 */
export type EntitySummary = {
  /** The entity this summary describes. */
  entityRef: EntityRef;
  /** Three to seven plain-English bullet points, each with at least one source. */
  summaryBullets: SummaryBullet[];
  /** One-hop impact relationships derived from the entity's foreign keys and the edge layer. */
  directImpact: ImpactEdge[];
  /**
   * Two-hop impact relationships derived by traversing one further step from each
   * direct target. Deduped and capped (default 10) to keep the panel readable.
   */
  indirectImpact: ImpactEdge[];
  /** Systems-layer levers the entity participates in, with Meadows level. */
  leveragePoints: LeveragePoint[];
  /** Whether the bullets were generated or assembled from a template. */
  source: SummarySource;
  /** Version of the summaries pipeline that produced this record. */
  methodologyVersion: string;
  /** ISO date (YYYY-MM-DD) the summary was produced. */
  generatedAt: string;
};

/** Top-level aggregate of the summaries layer. */
export type SummariesDataset = {
  /** Version of the summaries pipeline used for every summary below. */
  methodologyVersion: string;
  /** ISO date (YYYY-MM-DD) the dataset was generated. */
  generatedAt: string;
  /** Every plain-language summary keyed by `entityRef.kind` + `entityRef.id`. */
  summaries: EntitySummary[];
};

/**
 * Fiscal claims layer: every quantified figure a party (or the Programme for
 * Government) puts forward — recurring spend, one-off capital, tax cuts,
 * revenue raisers, or unit targets (homes, nurses, beds). Claims attach to an
 * existing `Commitment` via `commitmentId` whenever the figure underwrites a
 * promise that already lives in `commitments.json` / `commitments-manifesto.json`;
 * a `null` `commitmentId` is allowed for orphan figures (a costed programme
 * that is not itself a discrete delivery promise).
 *
 * Confidence is reported per claim because most manifesto figures are NOT
 * explicitly costed — they're a unit target (e.g. "60,000 homes a year") that
 * we have to translate to euros via a stated unit-cost assumption. The
 * fiscal-model page never blends `stated` and `estimated-from-unit` claims
 * without showing which is which.
 */

/** Nature of the fiscal flow a claim asserts. */
export type ClaimNature =
  /** Recurring annual spending uplift (a new line on the day-to-day budget). */
  | 'spend-annual'
  /** One-time spend, e.g. a single capital outlay. */
  | 'spend-once'
  /** Multi-year programme total, spread over startYear→endYear. */
  | 'spend-cumulative'
  /** Tax cut or charge abolition — reduces revenue. */
  | 'revenue-cut'
  /** New or increased tax — raises revenue. */
  | 'revenue-raise'
  /** Welfare or social-transfer change — modelled as recurring spend. */
  | 'transfer'
  /** Headcount/unit target with no explicit fiscal cost (homes, nurses, beds). */
  | 'unit-target';

/** How the claim's fiscal figure was sourced. */
export type ClaimConfidence =
  /** Explicit figure published in the manifesto or PfG. */
  | 'stated'
  /** Derived from a unit count × stated unit-cost assumption — see `derivedUnitCostEuros`. */
  | 'estimated-from-unit'
  /** Promise made but no figure given. amountEuros is left unset; the claim still appears as zero in the model but is flagged in coverage. */
  | 'unstated';

/** A quantified fiscal claim attached to a party manifesto or the PfG. */
export type Claim = {
  /** Stable slug identifier. Prefix `claim-`. */
  id: string;
  /** Short title of the claim, often the headline as it appears in the source. */
  title: string;
  /** What is being claimed. */
  description: string;
  /** Owning party id, or `null` when the claim sits in the Programme for Government. */
  partyId: string | null;
  /**
   * Optional pointer to the `Commitment` this claim underwrites. Null when the
   * claim is an orphan fiscal figure not bound to a discrete commitment.
   */
  commitmentId: string | null;
  /** Policy area, drawn from the same controlled vocabulary as commitments. */
  policyArea?: PolicyArea;
  /** What kind of fiscal flow the claim asserts. */
  nature: ClaimNature;
  /**
   * Total fiscal impact in euros (positive numbers; sign is implied by `nature`).
   * For `spend-annual` and `transfer` this is the recurring annual figure when
   * `amountEurosPerYear` is not set separately; for `spend-cumulative` it's the
   * total across startYear→endYear.
   */
  amountEuros?: number;
  /**
   * Per-year fiscal impact in euros, when the claim is recurring annual.
   * Used by the fiscal-model page to project across multiple years.
   */
  amountEurosPerYear?: number;
  /** First fiscal year the claim is meant to take effect, e.g. 2025. */
  startYear?: number;
  /**
   * Last fiscal year the claim remains in effect. For `spend-cumulative` this
   * is the final year of the programme; for a `spend-once` capital outlay it
   * equals `startYear`. Open-ended recurring claims may leave this unset.
   */
  endYear?: number;
  /** Unit label when the claim is a unit target, e.g. "homes", "nurses". */
  unit?: string;
  /** Unit count, e.g. 60000 homes. */
  unitCount?: number;
  /**
   * Stated unit-cost assumption used to derive `amountEuros` from `unitCount`
   * when `confidence` is `estimated-from-unit`. Documenting the assumption
   * keeps every estimated figure honest and reproducible.
   */
  derivedUnitCostEuros?: number;
  /** How the claim's fiscal figure was sourced. */
  confidence: ClaimConfidence;
  /** Origin document that stated the claim. */
  origin: 'manifesto' | 'programme-for-government' | 'budget' | 'public-statement';
  /** Citations backing the claim figure. */
  sources: Source[];
  /** ISO date the claim was first publicly stated (YYYY-MM-DD). */
  firstStatedAt: string;
  /** ISO date the record was last reviewed (YYYY-MM-DD). */
  lastUpdatedAt: string;
  /** Optional free-text note explaining derivation or caveats. */
  note?: string;
  /**
   * Optional verification notes describing what was found when cross-checking
   * the claim against the underlying manifesto or programme document. Records
   * the verbatim quote located in the source PDF, plus any caveats where the
   * stated figure differs from the value recorded in this dataset.
   */
  verificationNotes?: string;
};

/** Top-level aggregate of the fiscal-claims layer. */
export type ClaimsDataset = {
  /** Methodology version stamp. */
  version: string;
  /** Currency assumed throughout. */
  currency: 'EUR';
  /** ISO date the dataset was last refreshed. */
  asOf: string;
  /**
   * Stated revenue/spending baselines used by the fiscal-model page so the
   * arithmetic against party claims is reproducible. Sourced from Budget 2025
   * and the 2025 Revised Estimates Volume.
   */
  baselines: {
    /** Total gross voted current + capital expenditure for the baseline fiscal year (€). */
    totalGrossExpenditure: number;
    /** Total Exchequer tax revenue for the baseline fiscal year (€). */
    totalTaxRevenue: number;
    /** Baseline fiscal year, e.g. 2025. */
    fiscalYear: number;
    /** Source citation for the baseline figures. */
    sources: Source[];
  };
  /** All claims. */
  claims: Claim[];
};
