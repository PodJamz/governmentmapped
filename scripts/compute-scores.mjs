/**
 * Computes the accountability scoring dimensions.
 * Reads commitments + reference data, applies deterministic rules functions,
 * and writes data/accountability/scores.json (a ScoresDataset).
 * Run: node scripts/compute-scores.mjs
 *
 * Design: every scorer is a deterministic, decomposable rules function (not a
 * learned model). Every emitted score expands into the exact records that
 * produced it (see breakdown[]). See data/accountability/scoring-methodology.md.
 *
 * Dimensions emitted: delivery, diligence, mandate-fulfilment, fiscal-stewardship.
 * Each dimension is scored on its own and never blended into a composite.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

/** Bump when any dimension's mapping, weights or coverage rule changes. */
const METHODOLOGY_VERSION = "accountability-2.0.0";
/**
 * Per-dimension methodology version stamps. Each score carries its own
 * `methodologyVersion`, so individual dimensions can be bumped without
 * forcing a rebuild stamp across every other dimension.
 *
 * Delivery is at `delivery-2.0.0`: same status->value mapping and same
 * weighting as `delivery-1.0.0`, plus the additive outcome-aware adjustment
 * that produces `outcomeAdjustedRate` alongside the unchanged `deliveryRate`.
 * See `data/accountability/scoring-methodology.md` section
 * "Delivery 2.0.0 - outcome-aware adjustment".
 */
const DELIVERY_METHODOLOGY_VERSION = "delivery-2.0.0";
const AS_OF = new Date().toISOString().slice(0, 10);
const round = (n) => Math.round(n * 10000) / 10000;

/** CommitmentStatus -> delivery value in [0,1]. `promised` is excluded entirely. */
const STATUS_DELIVERY_VALUE = {
  delivered: 1.0,
  "partially-delivered": 0.5,
  "in-progress": 0.3,
  stalled: 0.1,
  broken: 0.0,
  abandoned: 0.0,
};

/**
 * delivery-2.0.0 outcome-aware adjustment table.
 *
 * Returns the multiplier (or absolute value) applied to a row's pure
 * `delivery-1.0.0` value when the commitment is `delivered` or
 * `partially-delivered` AND carries an `outcomeStatus`. The shape encodes the
 * rule transparently so the breakdown row's `note` can describe exactly what
 * fired and why.
 *
 * - `outcome-improved`: full value (multiplier 1.0).
 * - `outcome-unchanged`: half value (multiplier 0.5) - the absorbed-reform
 *   haircut. Delivered on paper, outcome did not move.
 * - `outcome-worsened`: zero. Delivered but outcome moved against intent.
 * - `contested`: half value with a contested note. Evidence is mixed.
 * - `not-applicable` / undefined: no adjustment. Absence of outcome data is
 *   surfaced via coverage, not by penalising the score.
 */
function outcomeAdjustment(outcomeStatus) {
  switch (outcomeStatus) {
    case "outcome-improved":
      return { multiplier: 1.0, note: null };
    case "outcome-unchanged":
      return {
        multiplier: 0.5,
        note: "outcome-unchanged: value halved per delivery-2.0.0 (absorbed-reform haircut)",
      };
    case "outcome-worsened":
      return {
        multiplier: 0,
        note: "outcome-worsened: value zeroed per delivery-2.0.0 (delivered but outcome moved against intent)",
      };
    case "contested":
      return {
        multiplier: 0.5,
        note: "contested: value halved per delivery-2.0.0 (outcome evidence is disputed or mixed)",
      };
    case "not-applicable":
    case undefined:
    case null:
      return { multiplier: 1.0, note: null };
    default:
      // Unknown outcomeStatus: defensive no-op so a typo never silently
      // penalises an entity's score.
      return { multiplier: 1.0, note: null };
  }
}

/** Statuses against which the outcome adjustment is allowed to fire. */
const OUTCOME_ADJUSTABLE_STATUSES = new Set(["delivered", "partially-delivered"]);

/** Significance -> weight applied to a commitment. Absent significance => standard. */
const SIGNIFICANCE_WEIGHT = {
  flagship: 3,
  standard: 1,
  minor: 0.5,
};
const DEFAULT_SIGNIFICANCE = "standard";

/** Source confidence levels that count a commitment as evidence-backed (covered). */
const COVERED_CONFIDENCE = new Set(["high", "medium"]);

function readOptionalJson(file) {
  const full = path.join(dataDir, file);
  return fs.existsSync(full) ? JSON.parse(fs.readFileSync(full, "utf8")) : [];
}

/**
 * Heuristic: does the commitment text state a measurable numeric target?
 * Matches a number (with optional thousands separators) followed by a unit
 * keyword, or a bare large number / percentage / monetary figure.
 */
const NUMERIC_TARGET_RE =
  /(\d[\d,.]*\s?(%|per cent|percent|homes?|houses?|units?|beds?|places?|jobs?|hours?|km|kilometres?|megawatts?|MW|GW|staff|teachers?|gardaí|nurses?|doctors?|spaces?|trees?|people))|([€$£]\s?\d)|(\b\d{3,}\b)/i;

/** Heuristic: does the commitment text state a delivery deadline? */
const DEADLINE_RE =
  /(\bby\s+(the\s+end\s+of\s+)?(20\d{2}|Q[1-4]\b|mid-?20\d{2}|early\s+20\d{2})\b)|(\bwithin\s+\d+\s+(years?|months?|days?))|(\bbefore\s+20\d{2}\b)/i;

function deriveHasNumericTarget(c) {
  if (typeof c.hasNumericTarget === "boolean") return c.hasNumericTarget;
  return NUMERIC_TARGET_RE.test(`${c.title} ${c.description}`);
}

function deriveHasDeadline(c) {
  if (typeof c.hasDeadline === "boolean") return c.hasDeadline;
  if (typeof c.expectedDeliveryBy === "string" && c.expectedDeliveryBy) return true;
  return DEADLINE_RE.test(`${c.title} ${c.description}`);
}

/** Significance weight, defaulting to "standard" when absent. */
function weightFor(c) {
  return SIGNIFICANCE_WEIGHT[c.significance] ?? SIGNIFICANCE_WEIGHT[DEFAULT_SIGNIFICANCE];
}

/** True if the commitment's status is backed by >=1 high/medium evidence source. */
function isCovered(c) {
  return (
    Array.isArray(c.evidence) &&
    c.evidence.some((s) => COVERED_CONFIDENCE.has(s?.confidence))
  );
}

/**
 * Builds one commitment's score contribution.
 *
 * A `promised` commitment is time-aware: excluded from the delivery rate
 * (`counted: false`) and counted instead toward `onTrackRate` elsewhere.
 *
 * For dimensions that wire in the delivery-2.0.0 outcome-aware adjustment
 * (the Delivery dimension), pass `{ applyOutcomeAdjustment: true }`. The row's
 * `value` is then the outcome-adjusted value, `outcomeStatusApplied` records
 * the `outcomeStatus` read (when the rule was considered), and `note` carries
 * a description whenever the adjustment changed the value. Decomposability:
 * the row tells you exactly which rule fired on which input.
 *
 * For dimensions that do NOT apply the adjustment (Mandate-fulfilment today,
 * which still runs under `delivery-1.0.0` for its status->value mapping), leave
 * `applyOutcomeAdjustment` false / undefined and the legacy behaviour is preserved.
 */
function contributionFor(c, { applyOutcomeAdjustment = false } = {}) {
  const weight = weightFor(c);
  if (c.status === "promised") {
    return {
      commitmentId: c.id,
      status: c.status,
      weight,
      value: 0,
      counted: false,
      note: "promised and not yet due: excluded from delivery rate, counted toward onTrackRate",
    };
  }
  const baseValue = STATUS_DELIVERY_VALUE[c.status] ?? 0;
  const row = {
    commitmentId: c.id,
    status: c.status,
    weight,
    value: baseValue,
    counted: true,
  };
  if (!applyOutcomeAdjustment) return row;

  // delivery-2.0.0: outcome-aware adjustment only fires on delivered /
  // partially-delivered rows. For every other status the adjustment is a
  // no-op, but we still record `outcomeStatusApplied` (when present) so the
  // breakdown row honestly shows what the scorer read.
  const outcomeStatus = c.outcomeStatus;
  if (outcomeStatus !== undefined && outcomeStatus !== null) {
    row.outcomeStatusApplied = outcomeStatus;
  }
  if (!OUTCOME_ADJUSTABLE_STATUSES.has(c.status)) return row;

  const { multiplier, note } = outcomeAdjustment(outcomeStatus);
  if (multiplier === 1.0 && note === null) return row;
  row.value = round(baseValue * multiplier);
  if (note) row.note = note;
  return row;
}

/** A `promised` commitment is on track unless its deadline has already passed. */
function isOnTrack(c) {
  if (typeof c.expectedDeliveryBy === "string" && c.expectedDeliveryBy) {
    return c.expectedDeliveryBy >= AS_OF;
  }
  return true;
}

/**
 * Computes a Delivery AccountabilityScore for one entity from its commitments.
 *
 * Emits BOTH:
 * - `deliveryRate` — pure delivery-1.0.0 value (no outcome adjustment).
 *   Preserves the headline reading consumers already index on, and stays
 *   directly comparable across methodology versions.
 * - `outcomeAdjustedRate` — delivery-2.0.0 value with the outcome-aware
 *   adjustment applied. Equals `deliveryRate` whenever no commitment in scope
 *   carries an actionable `outcomeStatus`.
 *
 * The `breakdown[]` rows reflect the delivery-2.0.0 (outcome-adjusted) values
 * and carry `outcomeStatusApplied` + a `note` whenever the adjustment fired,
 * so `outcomeAdjustedRate` decomposes back to the exact records and rules.
 * The pure `deliveryRate` is computed from the same source data in a parallel
 * pass and does not depend on the breakdown rows; the gap between the two
 * rates is the absorbed-reform signal.
 */
function scoreEntity(entityType, entityId, commitments) {
  const sorted = [...commitments].sort((a, b) => a.id.localeCompare(b.id));

  // delivery-2.0.0 breakdown (outcome-adjusted; this is what the new headline
  // `outcomeAdjustedRate` decomposes into).
  const breakdown = sorted.map((c) => contributionFor(c, { applyOutcomeAdjustment: true }));

  let adjWeightedValue = 0;
  let adjWeightedTotal = 0;
  for (const row of breakdown) {
    if (!row.counted) continue;
    adjWeightedValue += row.value * row.weight;
    adjWeightedTotal += row.weight;
  }
  const outcomeAdjustedRate = adjWeightedTotal > 0 ? adjWeightedValue / adjWeightedTotal : 0;

  // Pure delivery-1.0.0 rate: same inputs, no outcome adjustment. Computed
  // straight off the status mapping so the field stays stable even as the
  // outcome-aware rule evolves.
  let pureWeightedValue = 0;
  let pureWeightedTotal = 0;
  for (const c of sorted) {
    if (c.status === "promised") continue;
    const w = weightFor(c);
    pureWeightedValue += (STATUS_DELIVERY_VALUE[c.status] ?? 0) * w;
    pureWeightedTotal += w;
  }
  const deliveryRate = pureWeightedTotal > 0 ? pureWeightedValue / pureWeightedTotal : 0;

  const promised = sorted.filter((c) => c.status === "promised");
  const onTrackCount = promised.filter(isOnTrack).length;
  const onTrackRate = promised.length > 0 ? onTrackCount / promised.length : 0;

  const coveredCount = sorted.filter(isCovered).length;
  const coverage = sorted.length > 0 ? coveredCount / sorted.length : 0;

  return {
    entityType,
    entityId,
    dimension: "delivery",
    deliveryRate: round(deliveryRate),
    outcomeAdjustedRate: round(outcomeAdjustedRate),
    onTrackRate: round(onTrackRate),
    coverage: round(coverage),
    commitmentCount: sorted.length,
    methodologyVersion: DELIVERY_METHODOLOGY_VERSION,
    asOf: AS_OF,
    breakdown,
  };
}

// --- Diligence ------------------------------------------------------------
// An officeholder's parliamentary participation: divisions they cast a vote in
// (ta/nil/staon) ÷ divisions held during their term. Absence is the lack of a
// member-vote row. Decomposed by division.

/** Vote choices that count as participation in a division. */
const PARTICIPATION_VOTES = new Set(["ta", "nil", "staon"]);

/**
 * The [from,to] window covering every term an officeholder served. A division
 * counts toward an officeholder only if it falls inside one of their terms.
 */
function termWindows(officeholder) {
  return (officeholder.terms ?? []).map((t) => ({
    from: t.from ?? null,
    to: t.to ?? null,
  }));
}

/** True if ISO date `d` falls within any of the officeholder's term windows. */
function inTerm(windows, d) {
  return windows.some((w) => (w.from == null || d >= w.from) && (w.to == null || d <= w.to));
}

/** Computes a Diligence score for one officeholder over their term's divisions. */
function scoreDiligence(officeholder, divisions, votesByOfficeholder) {
  const windows = termWindows(officeholder);
  const heldDivisions = divisions
    .filter((d) => inTerm(windows, d.date))
    .sort((a, b) => a.id.localeCompare(b.id));
  const ownVotes = votesByOfficeholder.get(officeholder.id) ?? new Map();

  const breakdown = heldDivisions.map((d) => {
    const vote = ownVotes.get(d.id) ?? "absent";
    const participated = PARTICIPATION_VOTES.has(vote);
    return {
      divisionId: d.id,
      vote,
      value: participated ? 1 : 0,
      counted: true,
      ...(participated ? {} : { note: "no member-vote row: recorded as absent" }),
    };
  });

  const votedCount = breakdown.filter((r) => r.value === 1).length;
  const divisionCount = breakdown.length;
  const participationRate = divisionCount > 0 ? votedCount / divisionCount : 0;
  // Coverage: share of term divisions with a member-vote row of any choice
  // (including an explicit `absent` row, if upstream ever records one).
  const recordedCount = breakdown.filter((r) => ownVotes.has(r.divisionId)).length;
  const coverage = divisionCount > 0 ? recordedCount / divisionCount : 0;

  return {
    entityType: "officeholder",
    entityId: officeholder.id,
    dimension: "diligence",
    participationRate: round(participationRate),
    divisionCount,
    votedCount,
    coverage: round(coverage),
    methodologyVersion: METHODOLOGY_VERSION,
    asOf: AS_OF,
    breakdown,
  };
}

// --- Mandate-fulfilment ---------------------------------------------------
// For each body, how well the commitments linked to its mandates are being
// delivered. Reuses the Delivery status->value mapping. Decomposed by commitment.

/** Computes a Mandate-fulfilment score for one body from its mandate-linked commitments. */
function scoreMandateFulfilment(bodyId, mandateIds, commitments) {
  const sorted = [...commitments].sort((a, b) => a.id.localeCompare(b.id));
  const breakdown = sorted.map(contributionFor);

  let weightedValue = 0;
  let weightedTotal = 0;
  for (const row of breakdown) {
    if (!row.counted) continue;
    weightedValue += row.value * row.weight;
    weightedTotal += row.weight;
  }
  const fulfilmentRate = weightedTotal > 0 ? weightedValue / weightedTotal : 0;

  const coveredCount = sorted.filter(isCovered).length;
  const coverage = sorted.length > 0 ? coveredCount / sorted.length : 0;

  return {
    entityType: "body",
    entityId: bodyId,
    dimension: "mandate-fulfilment",
    fulfilmentRate: round(fulfilmentRate),
    mandateCount: mandateIds.size,
    commitmentCount: sorted.length,
    coverage: round(coverage),
    methodologyVersion: METHODOLOGY_VERSION,
    asOf: AS_OF,
    breakdown,
  };
}

// --- Fiscal-stewardship ---------------------------------------------------
// For each body, allocation-vs-outturn variance across its budget votes. Where
// no outturn is published the vote is uncovered and scores 0 (no fabrication).
// Decomposed by budget vote.

/** Variance -> stewardship value in [0,1]: 0% variance => 1.0, >=20% => 0.0. */
const VARIANCE_TOLERANCE = 0.2;
function stewardshipValue(variance) {
  if (variance >= VARIANCE_TOLERANCE) return 0;
  return 1 - variance / VARIANCE_TOLERANCE;
}

/** Computes a Fiscal-stewardship score for one body from its budget votes. */
function scoreFiscalStewardship(bodyId, votes) {
  const sorted = [...votes].sort((a, b) => a.id.localeCompare(b.id));

  const breakdown = sorted.map((v) => {
    const allocation = typeof v.grossAllocation === "number" ? v.grossAllocation : 0;
    const hasOutturn = typeof v.outturn === "number";
    if (!hasOutturn || allocation <= 0) {
      return {
        voteId: v.id,
        allocation,
        outturn: hasOutturn ? v.outturn : null,
        variance: null,
        value: 0,
        counted: false,
        note: "no published outturn: excluded from stewardship rate, lowers coverage",
      };
    }
    const variance = Math.abs(allocation - v.outturn) / allocation;
    return {
      voteId: v.id,
      allocation,
      outturn: v.outturn,
      variance: round(variance),
      value: round(stewardshipValue(variance)),
      counted: true,
    };
  });

  let weightedValue = 0;
  let weightedTotal = 0;
  for (const row of breakdown) {
    if (!row.counted) continue;
    weightedValue += row.value * row.allocation;
    weightedTotal += row.allocation;
  }
  const stewardshipRate = weightedTotal > 0 ? weightedValue / weightedTotal : 0;

  // Coverage: allocation share of votes that have a published outturn.
  const totalAllocation = breakdown.reduce((s, r) => s + r.allocation, 0);
  const coveredAllocation = breakdown
    .filter((r) => r.counted)
    .reduce((s, r) => s + r.allocation, 0);
  const coverage = totalAllocation > 0 ? coveredAllocation / totalAllocation : 0;

  return {
    entityType: "body",
    entityId: bodyId,
    dimension: "fiscal-stewardship",
    stewardshipRate: round(stewardshipRate),
    voteCount: sorted.length,
    outturnVoteCount: breakdown.filter((r) => r.counted).length,
    coverage: round(coverage),
    methodologyVersion: METHODOLOGY_VERSION,
    asOf: AS_OF,
    breakdown,
  };
}

// --- Load data ------------------------------------------------------------
const pfg = readOptionalJson("commitments.json");
const manifesto = readOptionalJson("commitments-manifesto.json");

// Derive numeric-target / deadline fields in-memory (commitment files unchanged).
const enrich = (c) => ({
  ...c,
  hasNumericTarget: deriveHasNumericTarget(c),
  hasDeadline: deriveHasDeadline(c),
});
const pfgC = pfg.map(enrich);
const manifestoC = manifesto.map(enrich);

// --- Group commitments ----------------------------------------------------
function groupBy(list, keyFn) {
  const map = new Map();
  for (const item of list) {
    const key = keyFn(item);
    if (key == null) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

const scores = [];

// Government collective: all Programme for Government commitments.
if (pfgC.length > 0) {
  scores.push(scoreEntity("government", "government", pfgC));
}

// Per responsible body (PfG).
for (const [bodyId, list] of [...groupBy(pfgC, (c) => c.responsibleBodyId)].sort((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  scores.push(scoreEntity("body", bodyId, list));
}

// Per responsible officeholder (PfG).
for (const [ohId, list] of [
  ...groupBy(pfgC, (c) => c.responsibleOfficeholderId),
].sort((a, b) => a[0].localeCompare(b[0]))) {
  scores.push(scoreEntity("officeholder", ohId, list));
}

// Per party (manifesto).
for (const [partyId, list] of [...groupBy(manifestoC, (c) => c.partyId)].sort((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  scores.push(scoreEntity("party", partyId, list));
}

// --- Diligence: per officeholder -----------------------------------------
const divisions = readOptionalJson("divisions.json");
const memberVotes = readOptionalJson("member-votes.json");
const officeholders = readOptionalJson("officeholders.json");

// divisionId -> vote, indexed per officeholder.
const votesByOfficeholder = new Map();
for (const v of memberVotes) {
  if (!votesByOfficeholder.has(v.officeholderId)) {
    votesByOfficeholder.set(v.officeholderId, new Map());
  }
  votesByOfficeholder.get(v.officeholderId).set(v.divisionId, v.vote);
}

// Score every officeholder who held at least one division during a term.
for (const oh of [...officeholders].sort((a, b) => a.id.localeCompare(b.id))) {
  const s = scoreDiligence(oh, divisions, votesByOfficeholder);
  if (s.divisionCount > 0) scores.push(s);
}

// --- Mandate-fulfilment: per body ----------------------------------------
const mandates = readOptionalJson("mandates.json");
const mandateBodyById = new Map(mandates.map((m) => [m.id, m.bodyId]));

// bodyId -> { commitments, mandateIds } for every mandate-linked PfG commitment.
const mandateLinkedByBody = new Map();
for (const c of pfgC) {
  if (c.mandateId == null) continue;
  const bodyId = mandateBodyById.get(c.mandateId);
  if (bodyId == null) continue;
  if (!mandateLinkedByBody.has(bodyId)) {
    mandateLinkedByBody.set(bodyId, { commitments: [], mandateIds: new Set() });
  }
  const entry = mandateLinkedByBody.get(bodyId);
  entry.commitments.push(c);
  entry.mandateIds.add(c.mandateId);
}
for (const [bodyId, entry] of [...mandateLinkedByBody].sort((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  scores.push(scoreMandateFulfilment(bodyId, entry.mandateIds, entry.commitments));
}

// --- Fiscal-stewardship: per body ----------------------------------------
const spending = readOptionalJson("spending.json");
const budgetVotes = Array.isArray(spending) ? [] : (spending.votes ?? []);
const votesByBody = groupBy(budgetVotes, (v) => v.bodyId);
for (const [bodyId, list] of [...votesByBody].sort((a, b) => a[0].localeCompare(b[0]))) {
  scores.push(scoreFiscalStewardship(bodyId, list));
}

// --- Write ----------------------------------------------------------------
const dataset = {
  methodologyVersion: METHODOLOGY_VERSION,
  generatedAt: AS_OF,
  scores,
};
const outPath = path.join(dataDir, "scores.json");
fs.writeFileSync(outPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

// --- Summary --------------------------------------------------------------
const byDimension = {};
for (const s of scores) byDimension[s.dimension] = (byDimension[s.dimension] ?? 0) + 1;
console.log("Wrote", path.relative(rootDir, outPath));
console.log(`  methodologyVersion: ${METHODOLOGY_VERSION}, asOf: ${AS_OF}`);
console.log(`  scores emitted: ${scores.length}`);
for (const [dim, n] of Object.entries(byDimension).sort()) {
  console.log(`    ${dim}: ${n}`);
}
const gov = scores.find((s) => s.entityType === "government" && s.dimension === "delivery");
if (gov) {
  console.log(
    `  government delivery: deliveryRate=${gov.deliveryRate}, onTrackRate=${gov.onTrackRate}, coverage=${gov.coverage}, commitments=${gov.commitmentCount}`,
  );
}
process.exit(0);
