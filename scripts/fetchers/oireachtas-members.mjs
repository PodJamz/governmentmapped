/**
 * Reference fetcher: Oireachtas members.
 *
 * Pulls member records from the Houses of the Oireachtas open API and normalises
 * them toward the `Officeholder` shape in src/types/accountability.ts.
 *
 * Flow: fetch -> normalise -> diff -> write
 *
 * This is a SKELETON. The fetch/diff/write plumbing is real; the field-by-field
 * normalisation is marked with TODO where domain mapping logic belongs.
 *
 * Run: node scripts/fetchers/oireachtas-members.mjs
 *      (or: pnpm run data:fetch:members)
 *
 * Network: this script tolerates a blocked network. On any fetch failure it
 * prints a clear message and exits non-zero without an unhandled rejection.
 * It NEVER writes to data/accountability/*.sample.json — output goes to a
 * dated snapshot under data/accountability/snapshots/ (see docs/ingestion-pipeline.md).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..", "..");
const dataDir = path.join(rootDir, "data", "accountability");
const snapshotsDir = path.join(dataDir, "snapshots");

const API_URL = "https://api.oireachtas.ie/v1/members";
const SOURCE_NAME = "oireachtas-members";

/** Run date (YYYY-MM-DD), used for the snapshot directory and Source.retrievedAt. */
const RUN_DATE = new Date().toISOString().slice(0, 10);

// --- fetch ----------------------------------------------------------------

/**
 * Fetches raw member records from the Oireachtas API.
 * Returns the parsed JSON payload. Throws on network/HTTP error so the caller
 * can convert that into a clean non-zero exit.
 */
async function fetchMembers() {
  // The real API is paginated (limit/skip params). TODO: page through all
  // results; for the skeleton we request a single page.
  const url = `${API_URL}?limit=50`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} from ${url}`);
  }
  return res.json();
}

// --- normalise ------------------------------------------------------------

/** Derives a stable slug id from a full name, e.g. "Mary Lou McDonald" -> "mary-lou-mcdonald". */
function slugify(fullName) {
  return String(fullName)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics for the id only
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Builds the Source citation attached to every normalised record. */
function buildSource(memberUri) {
  return {
    url: memberUri || API_URL,
    title: "Members of the Oireachtas",
    publisher: "Houses of the Oireachtas",
    retrievedAt: RUN_DATE,
    confidence: "high",
  };
}

/**
 * Maps one raw API member record to a partial `Officeholder`.
 *
 * The Oireachtas API nests each record under `member`; fields below reference
 * that shape loosely. The exact path mapping is the main thing a real
 * implementation must get right — hence the TODO markers.
 */
function normaliseMember(raw) {
  const member = raw?.member ?? raw ?? {};

  const fullName = member.fullName ?? member.showAs ?? "";
  if (!fullName) return null; // skip records we cannot identify

  return {
    id: slugify(fullName),
    fullName,
    // TODO: map member.parties[].party.showAs -> a Party slug id (or null for
    // independents). Requires the party lookup table from parties data.
    partyId: null,
    // Oireachtas members are national-tier; TDs and Senators both qualify.
    level: "national",
    // TODO: map member.represents[].showAs -> constituency string.
    constituency: member.constituency ?? undefined,
    // TODO: map member.memberships[] -> Term[] (role + bodyId + from/to dates).
    // bodyId must resolve to a node in data/irish-public-sector.json
    // ("dail" / "seanad"). Each membership period becomes one Term.
    terms: [],
    sources: [buildSource(member.uri)],
  };
}

/** Normalises the full raw payload into an array of Officeholder-shaped records. */
function normalise(rawPayload) {
  const results = Array.isArray(rawPayload?.results) ? rawPayload.results : [];
  return results
    .map(normaliseMember)
    .filter((r) => r !== null)
    // Stable ordering keeps snapshots byte-stable for meaningful diffs.
    .sort((a, b) => a.id.localeCompare(b.id));
}

// --- diff -----------------------------------------------------------------

/**
 * Loads the current published officeholders so the run can be diffed against it.
 * The published dataset is read-only here; a missing file just means an empty
 * baseline (first run).
 */
function loadPublishedBaseline() {
  const file = path.join(dataDir, "officeholders.sample.json");
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return [];
  }
}

/**
 * Computes a per-id diff between the published baseline and the freshly
 * normalised records. Classifies each id as added / removed / changed / unchanged.
 *
 * TODO: apply the manual-overrides layer (data/accountability/overrides/) to the
 * baseline before comparison, per docs/ingestion-pipeline.md, so curated
 * corrections are never reported as drift.
 */
function diff(baseline, fetched) {
  const byId = (list) => new Map(list.map((r) => [r.id, r]));
  const base = byId(baseline);
  const next = byId(fetched);

  const added = [];
  const removed = [];
  const changed = [];
  let unchanged = 0;

  for (const [id, rec] of next) {
    if (!base.has(id)) {
      added.push(id);
    } else if (JSON.stringify(base.get(id)) !== JSON.stringify(rec)) {
      changed.push(id);
    } else {
      unchanged += 1;
    }
  }
  for (const id of base.keys()) {
    if (!next.has(id)) removed.push(id);
  }

  return { added, removed, changed, unchanged };
}

// --- write ----------------------------------------------------------------

/** Writes the normalised snapshot and its diff into a dated snapshot directory. */
function writeSnapshot(records, diffResult) {
  const dayDir = path.join(snapshotsDir, RUN_DATE);
  fs.mkdirSync(dayDir, { recursive: true });

  const snapshotPath = path.join(dayDir, `${SOURCE_NAME}.json`);
  const diffPath = path.join(dayDir, `${SOURCE_NAME}.diff.json`);

  fs.writeFileSync(snapshotPath, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  fs.writeFileSync(diffPath, `${JSON.stringify(diffResult, null, 2)}\n`, "utf8");

  return { snapshotPath, diffPath };
}

// --- main -----------------------------------------------------------------

async function main() {
  console.log(`[${SOURCE_NAME}] fetching ${API_URL} ...`);
  const rawPayload = await fetchMembers();

  const records = normalise(rawPayload);
  console.log(`[${SOURCE_NAME}] normalised ${records.length} member record(s)`);

  const baseline = loadPublishedBaseline();
  const diffResult = diff(baseline, records);

  const { snapshotPath, diffPath } = writeSnapshot(records, diffResult);

  console.log(
    `[${SOURCE_NAME}] diff vs published: ` +
      `${diffResult.added.length} added, ` +
      `${diffResult.changed.length} changed, ` +
      `${diffResult.removed.length} removed, ` +
      `${diffResult.unchanged} unchanged`,
  );
  console.log(`[${SOURCE_NAME}] snapshot: ${snapshotPath}`);
  console.log(`[${SOURCE_NAME}] diff:     ${diffPath}`);
  console.log(`[${SOURCE_NAME}] review the snapshot before publishing.`);
}

// Convert any failure (notably a blocked network) into a clean non-zero exit
// instead of an unhandled rejection.
main().catch((err) => {
  console.error(`[${SOURCE_NAME}] fetch run failed: ${err.message}`);
  console.error(
    `[${SOURCE_NAME}] no snapshot written. ` +
      `If this is a network restriction, re-run with outbound access.`,
  );
  process.exit(1);
});
