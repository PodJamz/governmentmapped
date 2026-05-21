/**
 * Reference fetcher: Public Expenditure Databank.
 *
 * Pulls vote-level public expenditure from the Department of Public
 * Expenditure databank and normalises it toward the `BudgetVote` /
 * `BudgetProgramme` / `BudgetSubhead` shapes in src/types/accountability.ts.
 *
 * Flow: fetch -> normalise -> diff -> write
 *
 * This is a SKELETON. The fetch/diff/write plumbing is real; the field-by-field
 * normalisation is marked with TODO where domain mapping logic belongs. The
 * committed artifact is the curated data/accountability/spending.json — this
 * fetcher produces a dated snapshot for review, never the published file.
 *
 * Run: node scripts/fetchers/public-expenditure.mjs
 *      (or: pnpm run data:fetch:spending)
 *
 * Network: this script tolerates a blocked network. On any fetch failure it
 * prints a clear message and exits non-zero without an unhandled rejection.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..", "..");
const dataDir = path.join(rootDir, "data", "accountability");
const snapshotsDir = path.join(dataDir, "snapshots");

// The Public Expenditure Databank publishes vote-level data via gov.ie and
// data.gov.ie. TODO: pin the exact databank CSV/JSON endpoint for the target year.
const API_URL = "https://databank.per.gov.ie/";
const SOURCE_NAME = "public-expenditure";

/** Fiscal year to fetch. TODO: derive from CLI arg or latest published Estimates. */
const FISCAL_YEAR = 2025;

/** Run date (YYYY-MM-DD), used for the snapshot directory and Source.retrievedAt. */
const RUN_DATE = new Date().toISOString().slice(0, 10);

// --- fetch ----------------------------------------------------------------

/**
 * Fetches raw vote-level expenditure records from the databank.
 * Returns the parsed payload. Throws on network/HTTP error so the caller can
 * convert that into a clean non-zero exit.
 */
async function fetchExpenditure() {
  // TODO: the databank exposes a downloadable dataset rather than a JSON API.
  // A real implementation fetches the CSV/XLSX for FISCAL_YEAR and parses it.
  const url = `${API_URL}?year=${FISCAL_YEAR}`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} from ${url}`);
  }
  return res.json();
}

// --- normalise ------------------------------------------------------------

/** Derives a stable slug from a vote number and title. */
function slugifyVote(voteNumber, title) {
  const titleSlug = String(title)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `vote-${String(voteNumber).padStart(2, "0")}-${titleSlug}`;
}

/** Builds the Source citation attached to every normalised record. */
function buildSource() {
  return {
    url: API_URL,
    title: `Public Expenditure Databank — Estimates ${FISCAL_YEAR}`,
    publisher: "Department of Public Expenditure, NDP Delivery and Reform",
    retrievedAt: RUN_DATE,
    confidence: "high",
  };
}

/**
 * Maps one raw databank record to a partial `BudgetVote`.
 *
 * TODO: the databank groups figures by Vote → Programme → Subhead; the exact
 * column mapping is the main thing a real implementation must get right.
 */
function normaliseVote(raw) {
  const voteNumber = raw?.voteNumber ?? raw?.vote ?? null;
  const title = raw?.title ?? raw?.voteTitle ?? "";
  if (voteNumber == null || !title) return null;

  return {
    id: slugifyVote(voteNumber, title),
    voteNumber: Number(voteNumber),
    title,
    // TODO: map the Vote to a node id in data/irish-public-sector.json.
    // Most main departments have a `dept-*` node; resolve via a lookup table.
    bodyId: raw?.bodyId ?? "",
    fiscalYear: FISCAL_YEAR,
    // TODO: map the gross allocation (estimate) column, in euros.
    grossAllocation: Number(raw?.grossAllocation ?? 0),
    // outturn is only set once the year is closed; omit otherwise.
    ...(raw?.outturn != null ? { outturn: Number(raw.outturn) } : {}),
    sources: [buildSource()],
  };
}

/** Normalises the full raw payload into the SpendingDataset shape. */
function normalise(rawPayload) {
  const rows = Array.isArray(rawPayload?.results)
    ? rawPayload.results
    : Array.isArray(rawPayload)
      ? rawPayload
      : [];
  const votes = rows
    .map(normaliseVote)
    .filter((r) => r !== null)
    .sort((a, b) => a.voteNumber - b.voteNumber);
  // TODO: derive programmes[] and subheads[] from the same payload.
  return { votes, programmes: [], subheads: [] };
}

// --- diff -----------------------------------------------------------------

/**
 * Loads the current published spending dataset so the run can be diffed.
 * A missing file just means an empty baseline (first run).
 */
function loadPublishedBaseline() {
  const file = path.join(dataDir, "spending.json");
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(parsed?.votes) ? parsed.votes : [];
  } catch {
    return [];
  }
}

/** Computes a per-id diff between the published baseline and fetched votes. */
function diff(baseline, fetched) {
  const byId = (list) => new Map(list.map((r) => [r.id, r]));
  const base = byId(baseline);
  const next = byId(fetched);

  const added = [];
  const removed = [];
  const changed = [];
  let unchanged = 0;

  for (const [id, rec] of next) {
    if (!base.has(id)) added.push(id);
    else if (JSON.stringify(base.get(id)) !== JSON.stringify(rec)) changed.push(id);
    else unchanged += 1;
  }
  for (const id of base.keys()) {
    if (!next.has(id)) removed.push(id);
  }
  return { added, removed, changed, unchanged };
}

// --- write ----------------------------------------------------------------

/** Writes the normalised snapshot and its diff into a dated snapshot directory. */
function writeSnapshot(dataset, diffResult) {
  const dayDir = path.join(snapshotsDir, RUN_DATE);
  fs.mkdirSync(dayDir, { recursive: true });

  const snapshotPath = path.join(dayDir, `${SOURCE_NAME}.json`);
  const diffPath = path.join(dayDir, `${SOURCE_NAME}.diff.json`);

  fs.writeFileSync(snapshotPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
  fs.writeFileSync(diffPath, `${JSON.stringify(diffResult, null, 2)}\n`, "utf8");

  return { snapshotPath, diffPath };
}

// --- main -----------------------------------------------------------------

async function main() {
  console.log(`[${SOURCE_NAME}] fetching ${API_URL} (year ${FISCAL_YEAR}) ...`);
  const rawPayload = await fetchExpenditure();

  const dataset = normalise(rawPayload);
  console.log(`[${SOURCE_NAME}] normalised ${dataset.votes.length} vote record(s)`);

  const baseline = loadPublishedBaseline();
  const diffResult = diff(baseline, dataset.votes);

  const { snapshotPath, diffPath } = writeSnapshot(dataset, diffResult);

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
