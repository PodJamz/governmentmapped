/**
 * Computes the Delivery accountability scoring dimension.
 * Reads commitments + reference data, applies a deterministic rules function,
 * and writes data/accountability/scores.json (a ScoresDataset).
 * Run: node scripts/compute-scores.mjs
 *
 * Design: the scorer is a deterministic, decomposable rules function (not a
 * learned model). Every emitted score expands into the exact commitments that
 * produced it (see breakdown[]). See data/accountability/scoring-methodology.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

/** Bump when the mapping, weights, time-awareness rule or coverage rule change. */
const METHODOLOGY_VERSION = "delivery-1.0.0";
const AS_OF = new Date().toISOString().slice(0, 10);

/** CommitmentStatus -> delivery value in [0,1]. `promised` is excluded entirely. */
const STATUS_DELIVERY_VALUE = {
  delivered: 1.0,
  "partially-delivered": 0.5,
  "in-progress": 0.3,
  stalled: 0.1,
  broken: 0.0,
  abandoned: 0.0,
};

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
 * Builds one commitment's score contribution. A `promised` commitment is
 * time-aware: excluded from the delivery rate (counted: false) and instead
 * contributes to the entity's onTrackRate elsewhere.
 */
function contributionFor(c) {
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
  return {
    commitmentId: c.id,
    status: c.status,
    weight,
    value: STATUS_DELIVERY_VALUE[c.status] ?? 0,
    counted: true,
  };
}

/** A `promised` commitment is on track unless its deadline has already passed. */
function isOnTrack(c) {
  if (typeof c.expectedDeliveryBy === "string" && c.expectedDeliveryBy) {
    return c.expectedDeliveryBy >= AS_OF;
  }
  return true;
}

/** Computes an AccountabilityScore for one entity from its commitments. */
function scoreEntity(entityType, entityId, commitments) {
  const sorted = [...commitments].sort((a, b) => a.id.localeCompare(b.id));
  const breakdown = sorted.map(contributionFor);

  let weightedValue = 0;
  let weightedTotal = 0;
  for (const row of breakdown) {
    if (!row.counted) continue;
    weightedValue += row.value * row.weight;
    weightedTotal += row.weight;
  }
  const deliveryRate = weightedTotal > 0 ? weightedValue / weightedTotal : 0;

  const promised = sorted.filter((c) => c.status === "promised");
  const onTrackCount = promised.filter(isOnTrack).length;
  const onTrackRate = promised.length > 0 ? onTrackCount / promised.length : 0;

  const coveredCount = sorted.filter(isCovered).length;
  const coverage = sorted.length > 0 ? coveredCount / sorted.length : 0;

  const round = (n) => Math.round(n * 10000) / 10000;
  return {
    entityType,
    entityId,
    dimension: "delivery",
    deliveryRate: round(deliveryRate),
    onTrackRate: round(onTrackRate),
    coverage: round(coverage),
    commitmentCount: sorted.length,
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

// --- Write ----------------------------------------------------------------
const dataset = {
  methodologyVersion: METHODOLOGY_VERSION,
  generatedAt: AS_OF,
  scores,
};
const outPath = path.join(dataDir, "scores.json");
fs.writeFileSync(outPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

// --- Summary --------------------------------------------------------------
const byType = {};
for (const s of scores) byType[s.entityType] = (byType[s.entityType] ?? 0) + 1;
console.log("Wrote", path.relative(rootDir, outPath));
console.log(`  methodologyVersion: ${METHODOLOGY_VERSION}, asOf: ${AS_OF}`);
console.log(`  scores emitted: ${scores.length}`);
for (const [type, n] of Object.entries(byType).sort()) {
  console.log(`    ${type}: ${n}`);
}
const gov = scores.find((s) => s.entityType === "government");
if (gov) {
  console.log(
    `  government delivery: deliveryRate=${gov.deliveryRate}, onTrackRate=${gov.onTrackRate}, coverage=${gov.coverage}, commitments=${gov.commitmentCount}`,
  );
}
process.exit(0);
