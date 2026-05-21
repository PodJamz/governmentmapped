/**
 * Cross-source entity reconciliation (GitHub issue #4).
 *
 * Matches incoming records (each carrying a name + external ids from one source
 * system) against the canonical alias table in
 * data/accountability/aliases.sample.json.
 *
 * Matching strategy, in priority order:
 *   1. Exact external-id match  -> AUTOMATIC. An (source, externalId) pair that
 *      already exists in the alias table reconciles deterministically.
 *   2. Fuzzy name match >= AUTO_THRESHOLD -> AUTOMATIC. Names are normalised
 *      (see normaliseName) and scored; a single confident match auto-reconciles.
 *   3. Anything else -> REVIEW QUEUE. No match, a match below threshold, or two
 *      or more candidates above threshold (ambiguous) are NEVER auto-merged;
 *      they are printed for a human to resolve.
 *
 * INVARIANT: canonical ids are stable and never reused. This script only ever
 * proposes a link to an EXISTING canonical id or flags a record as new/unknown;
 * it never invents or recycles a canonical id.
 *
 * No network access required.
 *
 * Run: node scripts/reconcile-entities.mjs            (built-in demo input)
 *      node scripts/reconcile-entities.mjs <file.json> (custom incoming records)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

// --- tuning knobs (explicit on purpose) -----------------------------------

/** Names scoring at or above this similarity (0..1) auto-reconcile. */
const AUTO_THRESHOLD = 0.9;
/** Below this similarity a candidate is ignored entirely (not even reviewed). */
const REVIEW_FLOOR = 0.6;

/**
 * Given-name equivalence classes: Irish forms and their anglicised pairs.
 * Used so "Pádraig" and "Patrick" normalise to the same token.
 */
const NAME_EQUIVALENTS = [
  ["padraig", "patrick", "paddy", "pat"],
  ["sean", "john", "johnny"],
  ["seamus", "james", "jimmy", "jim"],
  ["mait", "matthew", "matt"],
  ["micheal", "michael", "mike"],
  ["liam", "william", "will", "bill"],
  ["mairead", "margaret", "peggy"],
  ["caoimhin", "kevin"],
  ["eoin", "owen"],
  ["maire", "mary", "marie"],
];

const EQUIVALENT_OF = new Map();
for (const group of NAME_EQUIVALENTS) {
  const canonical = group[0];
  for (const variant of group) EQUIVALENT_OF.set(variant, canonical);
}

// --- normalisation --------------------------------------------------------

/**
 * Normalises a name for comparison:
 *  - Unicode NFKD + diacritic strip (handles fadas: "Pádraig" -> "padraig").
 *  - Lowercase, drop apostrophes/punctuation ("O'Callaghan" -> "ocallaghan").
 *  - Collapse whitespace into single-space-joined tokens.
 *  - Map each given-name token through the equivalence table.
 * Returns a sorted token array so word order does not affect the score.
 */
function normaliseName(name) {
  const cleaned = String(name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (cleaned === "") return [];
  return cleaned
    .split(/\s+/)
    .map((tok) => EQUIVALENT_OF.get(tok) ?? tok)
    .sort();
}

/** Jaccard similarity (0..1) over normalised token sets. */
function nameSimilarity(a, b) {
  const ta = new Set(normaliseName(a));
  const tb = new Set(normaliseName(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let intersection = 0;
  for (const tok of ta) if (tb.has(tok)) intersection += 1;
  const union = ta.size + tb.size - intersection;
  return intersection / union;
}

// --- alias table ----------------------------------------------------------

/** Loads the alias table; returns [] if absent. */
function loadAliases() {
  const file = path.join(dataDir, "aliases.sample.json");
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Builds a (source|externalId) -> canonicalId index for exact lookup. */
function buildExternalIndex(aliases) {
  const index = new Map();
  for (const alias of aliases) {
    for (const ext of alias.externalIds ?? []) {
      index.set(`${ext.source}|${ext.externalId}`, alias.canonicalId);
    }
  }
  return index;
}

// --- matching -------------------------------------------------------------

/**
 * Reconciles one incoming record against the alias table.
 * An incoming record: { name, externalIds: [{ source, externalId, sourceUrl }] }
 * Returns { decision, canonicalId?, confidence, reason, candidates? }.
 */
function reconcileRecord(record, aliases, externalIndex) {
  // 1. Exact external-id match.
  for (const ext of record.externalIds ?? []) {
    const hit = externalIndex.get(`${ext.source}|${ext.externalId}`);
    if (hit) {
      return {
        decision: "auto",
        canonicalId: hit,
        confidence: 1,
        reason: `exact external-id match on ${ext.source}:${ext.externalId}`,
      };
    }
  }

  // 2. Fuzzy name match.
  const scored = aliases
    .map((alias) => {
      const best = (alias.knownNames ?? []).reduce(
        (max, known) => Math.max(max, nameSimilarity(record.name, known)),
        0,
      );
      return { canonicalId: alias.canonicalId, score: best };
    })
    .filter((c) => c.score >= REVIEW_FLOOR)
    .sort((a, b) => b.score - a.score);

  const confident = scored.filter((c) => c.score >= AUTO_THRESHOLD);

  if (confident.length === 1) {
    return {
      decision: "auto",
      canonicalId: confident[0].canonicalId,
      confidence: confident[0].score,
      reason: `fuzzy name match >= ${AUTO_THRESHOLD}`,
    };
  }

  if (confident.length > 1) {
    return {
      decision: "review",
      confidence: confident[0].score,
      reason: `ambiguous: ${confident.length} candidates >= ${AUTO_THRESHOLD}`,
      candidates: confident,
    };
  }

  if (scored.length > 0) {
    return {
      decision: "review",
      confidence: scored[0].score,
      reason: `weak name match (best ${scored[0].score.toFixed(2)} < ${AUTO_THRESHOLD})`,
      candidates: scored.slice(0, 3),
    };
  }

  return {
    decision: "review",
    confidence: 0,
    reason: "no external-id or name match — possible new entity",
  };
}

// --- demo input -----------------------------------------------------------

/** Built-in incoming records used when no input file is supplied. */
const DEMO_RECORDS = [
  {
    name: "Mícheál Martin",
    externalIds: [
      {
        source: "oireachtas",
        externalId: "Micheál-Martin.D.1989-06-29",
        sourceUrl: "https://www.oireachtas.ie/en/members/member/Miche%C3%A1l-Martin.D.1989-06-29/",
      },
    ],
  },
  {
    name: "Mary Louise McDonald",
    externalIds: [
      {
        source: "elections-ireland",
        externalId: "999999",
        sourceUrl: "https://electionsireland.org/candidate.cfm?ID=999999",
      },
    ],
  },
  {
    name: "James O'Callaghan",
    externalIds: [],
  },
  {
    name: "Aoife Nic Anuna",
    externalIds: [
      {
        source: "local-authority",
        externalId: "cork-cc-12",
        sourceUrl: "https://www.corkcoco.ie/en/councillors/aoife-nic-anuna",
      },
    ],
  },
];

// --- main -----------------------------------------------------------------

function loadIncoming(argPath) {
  if (!argPath) return DEMO_RECORDS;
  const full = path.isAbsolute(argPath) ? argPath : path.join(process.cwd(), argPath);
  const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
  if (!Array.isArray(parsed)) throw new Error("input file must contain a JSON array");
  return parsed;
}

function main() {
  const aliases = loadAliases();
  const externalIndex = buildExternalIndex(aliases);

  let incoming;
  try {
    incoming = loadIncoming(process.argv[2]);
  } catch (err) {
    console.error(`reconcile-entities: cannot load input: ${err.message}`);
    process.exit(1);
  }

  const usingDemo = !process.argv[2];
  console.log(
    `reconcile-entities: ${incoming.length} incoming record(s)` +
      `${usingDemo ? " (built-in demo input)" : ""}, ` +
      `${aliases.length} alias entr(y/ies). thresholds: auto>=${AUTO_THRESHOLD}, floor>=${REVIEW_FLOOR}`,
  );

  const autoMatched = [];
  const reviewQueue = [];

  incoming.forEach((record, i) => {
    const label = record.name || `record[${i}]`;
    const result = reconcileRecord(record, aliases, externalIndex);
    if (result.decision === "auto") {
      autoMatched.push({ label, result });
    } else {
      reviewQueue.push({ label, result });
    }
  });

  console.log(`\n--- auto-reconciled (${autoMatched.length}) ---`);
  for (const { label, result } of autoMatched) {
    console.log(
      `  OK  "${label}" -> ${result.canonicalId}  ` +
        `[confidence ${result.confidence.toFixed(2)}; ${result.reason}]`,
    );
  }

  console.log(`\n--- review queue (${reviewQueue.length}) — NOT auto-merged ---`);
  for (const { label, result } of reviewQueue) {
    console.log(`  ??  "${label}"  [${result.reason}]`);
    for (const c of result.candidates ?? []) {
      console.log(`        candidate: ${c.canonicalId} (score ${c.score.toFixed(2)})`);
    }
  }

  console.log(
    `\nreconcile-entities: ${autoMatched.length} auto-reconciled, ` +
      `${reviewQueue.length} need review.`,
  );
  process.exit(0);
}

main();
