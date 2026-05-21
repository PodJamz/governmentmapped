/**
 * Fetcher: Oireachtas divisions (votes), member votes and related bills.
 *
 * Pulls recorded divisions for the current (34th) Dáil from the Houses of the
 * Oireachtas open API, normalises them toward the `Division`, `MemberVote` and
 * `Bill` shapes in src/types/accountability.ts, and joins each member vote to a
 * canonical `officeholderId` using data/accountability/aliases.json (matched on
 * the Oireachtas member identifier).
 *
 * Flow: fetch divisions -> fetch legislation -> normalise -> join -> write
 *
 * Run: node scripts/fetchers/oireachtas-divisions.mjs
 *      (or: pnpm run data:fetch:divisions)
 *
 * Network: on any fetch failure it prints a clear message and exits non-zero
 * without an unhandled rejection. Output is the published trio
 * data/accountability/{divisions,member-votes,bills}.json — these are derived
 * entirely from the Oireachtas API, so they are regenerated rather than
 * hand-curated. The PSI licence permits this reuse.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..", "..");
const dataDir = path.join(rootDir, "data", "accountability");

const API_BASE = "https://api.oireachtas.ie/v1";
const SOURCE_NAME = "oireachtas-divisions";

/** Current Dáil term. The 34th Dáil first sat on 2024-12-18. */
const TERM_START = "2024-12-18";
/** Run date (YYYY-MM-DD), used for Source.retrievedAt. */
const RUN_DATE = new Date().toISOString().slice(0, 10);
/** Upper bound on divisions to publish; accuracy over volume. */
const MAX_DIVISIONS = 80;

// --- fetch ----------------------------------------------------------------

/** Fetches one JSON page; throws on network/HTTP error for a clean exit. */
async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} from ${url}`);
  }
  return res.json();
}

/** Pages through a list endpoint until every result is retrieved. */
async function fetchAll(endpoint, params) {
  const pageSize = 200;
  const results = [];
  let skip = 0;
  for (;;) {
    const qs = new URLSearchParams({ ...params, limit: String(pageSize), skip: String(skip) });
    const payload = await fetchJson(`${API_BASE}/${endpoint}?${qs}`);
    const page = Array.isArray(payload?.results) ? payload.results : [];
    results.push(...page);
    if (page.length < pageSize) break;
    skip += pageSize;
  }
  return results;
}

// --- helpers --------------------------------------------------------------

/** Extracts the Oireachtas member identifier from any member URI form. */
function memberCode(uri) {
  if (typeof uri !== "string") return "";
  return uri.split("/").pop() ?? "";
}

/** Pulls a "<Name> Bill <Year>" title out of a debate heading, if present. */
function billTitleFromDebate(showAs) {
  if (typeof showAs !== "string") return null;
  const m = showAs.match(/^(.+? Bill \d{4})\b/);
  return m ? m[1].trim() : null;
}

/** Maps an Oireachtas bill source string to the `Bill.sponsorType` enum. */
function sponsorType(source) {
  const s = String(source ?? "").toLowerCase();
  if (s.includes("government")) return "government";
  if (s.includes("private member")) return "private-member";
  if (s.includes("committee")) return "committee";
  return "unknown";
}

/** Maps an Oireachtas division outcome to the `DivisionOutcome` enum. */
function divisionOutcome(outcome) {
  const s = String(outcome ?? "").toLowerCase();
  if (s.includes("carried") || s.includes("agreed")) return "carried";
  if (s.includes("lost") || s.includes("defeated")) return "lost";
  if (s.includes("tie")) return "tied";
  return "unknown";
}

/** Builds a Source citation pointing at an Oireachtas record. */
function buildSource(url, title) {
  return {
    url,
    title,
    publisher: "Houses of the Oireachtas",
    retrievedAt: RUN_DATE,
    confidence: "high",
  };
}

// --- normalise ------------------------------------------------------------

/** Builds the bill lookup keyed by short title, plus normalised `Bill` records. */
function buildBills(rawLegislation, neededTitles) {
  const byTitle = new Map();
  for (const row of rawLegislation) {
    const b = row?.bill;
    const title = String(b?.shortTitleEn ?? "").trim();
    if (title && !byTitle.has(title)) byTitle.set(title, b);
  }

  const bills = [];
  const idByTitle = new Map();
  for (const title of neededTitles) {
    const b = byTitle.get(title);
    if (!b) continue;
    const year = String(b.billYear ?? "").trim();
    const no = String(b.billNo ?? "").trim();
    const id = `bill-${year}-${no}`;
    idByTitle.set(title, id);
    const primary = (b.sponsors ?? []).find((s) => s?.sponsor?.isPrimary) ?? b.sponsors?.[0];
    const sponsor =
      primary?.sponsor?.by?.showAs || primary?.sponsor?.as?.showAs || null;
    bills.push({
      id,
      title,
      billNumber: `${year}/${no}`,
      sponsorType: sponsorType(b.source),
      sponsor,
      status: String(b.status ?? "Unknown").trim() || "Unknown",
      sources: [buildSource(b.uri ?? `${API_BASE}/legislation`, `Bill: ${title}`)],
    });
  }
  return { bills, idByTitle };
}

/** Normalises raw divisions and their member votes; joins votes to officeholders. */
function buildDivisionsAndVotes(rawDivisions, idByTitle, aliasByCode) {
  const divisions = [];
  const memberVotes = [];
  const stats = { matched: 0, unmatched: 0, unmatchedCodes: new Set() };

  for (const row of rawDivisions) {
    const d = row?.division;
    if (!d) continue;
    const date = String(d.date ?? "");
    const voteId = String(d.voteId ?? "");
    const chamber = d.house?.houseCode === "seanad" ? "seanad" : "dail";
    if (!date || !voteId) continue;

    const id = `div-${chamber}-${date}-${voteId}`;
    const billTitle = billTitleFromDebate(d.debate?.showAs);
    const billId = billTitle ? idByTitle.get(billTitle) ?? null : null;
    const subject =
      String(d.subject?.showAs ?? "").trim() ||
      String(d.debate?.showAs ?? "").trim() ||
      "Division";

    const tallies = {
      ta: Number(d.tallies?.taVotes?.tally ?? 0),
      nil: Number(d.tallies?.nilVotes?.tally ?? 0),
      staon: Number(d.tallies?.staonVotes?.tally ?? 0),
    };

    divisions.push({
      id,
      chamber,
      date,
      subject,
      billId,
      outcome: divisionOutcome(d.outcome),
      tallies,
      sources: [buildSource(d.uri ?? `${API_BASE}/divisions`, `Division: ${subject}`)],
    });

    const groups = [
      ["ta", d.tallies?.taVotes?.members],
      ["nil", d.tallies?.nilVotes?.members],
      ["staon", d.tallies?.staonVotes?.members],
    ];
    for (const [vote, members] of groups) {
      for (const m of members ?? []) {
        const code = memberCode(m?.member?.uri || m?.member?.memberCode);
        const officeholderId = aliasByCode.get(code);
        if (officeholderId) {
          memberVotes.push({ divisionId: id, officeholderId, vote });
          stats.matched += 1;
        } else {
          stats.unmatched += 1;
          if (code) stats.unmatchedCodes.add(code);
        }
      }
    }
  }
  return { divisions, memberVotes, stats };
}

// --- write ----------------------------------------------------------------

function writeJson(file, data) {
  fs.writeFileSync(path.join(dataDir, file), `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

// --- main -----------------------------------------------------------------

async function main() {
  // Load the alias table that joins Oireachtas member ids to canonical ids.
  const aliases = JSON.parse(fs.readFileSync(path.join(dataDir, "aliases.json"), "utf8"));
  const aliasByCode = new Map();
  for (const a of aliases) {
    for (const e of a.externalIds ?? []) {
      if (e?.source === "oireachtas") aliasByCode.set(memberCode(e.externalId), a.canonicalId);
    }
  }

  console.log(`[${SOURCE_NAME}] fetching 34th Dáil divisions since ${TERM_START} ...`);
  const rawDivisions = await fetchAll("divisions", {
    chamber: "dail",
    date_start: TERM_START,
    date_end: RUN_DATE,
  });
  console.log(`[${SOURCE_NAME}] fetched ${rawDivisions.length} division(s)`);

  // Keep the most recent slice; divisions come back newest-first.
  const slice = rawDivisions.slice(0, MAX_DIVISIONS);

  console.log(`[${SOURCE_NAME}] fetching legislation for bill resolution ...`);
  const rawLegislation = await fetchAll("legislation", {
    lang: "en",
    date_start: "2016-01-01",
    date_end: RUN_DATE,
  });
  console.log(`[${SOURCE_NAME}] fetched ${rawLegislation.length} bill(s)`);

  const neededTitles = new Set();
  for (const row of slice) {
    const t = billTitleFromDebate(row?.division?.debate?.showAs);
    if (t) neededTitles.add(t);
  }
  const { bills, idByTitle } = buildBills(rawLegislation, neededTitles);
  const { divisions, memberVotes, stats } = buildDivisionsAndVotes(slice, idByTitle, aliasByCode);

  // Drop bills not referenced by any retained division (defensive).
  const usedBillIds = new Set(divisions.map((d) => d.billId).filter(Boolean));
  const keptBills = bills
    .filter((b) => usedBillIds.has(b.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  divisions.sort((a, b) => a.id.localeCompare(b.id));
  memberVotes.sort(
    (a, b) =>
      a.divisionId.localeCompare(b.divisionId) ||
      a.officeholderId.localeCompare(b.officeholderId),
  );

  writeJson("divisions.json", divisions);
  writeJson("member-votes.json", memberVotes);
  writeJson("bills.json", keptBills);

  const unresolvedBills = [...neededTitles].filter((t) => !idByTitle.has(t));
  console.log(`[${SOURCE_NAME}] wrote ${divisions.length} division(s) to divisions.json`);
  console.log(`[${SOURCE_NAME}] wrote ${memberVotes.length} member vote(s) to member-votes.json`);
  console.log(`[${SOURCE_NAME}] wrote ${keptBills.length} bill(s) to bills.json`);
  console.log(
    `[${SOURCE_NAME}] member-vote join: ${stats.matched} matched, ` +
      `${stats.unmatched} unmatched to an officeholder`,
  );
  if (stats.unmatchedCodes.size > 0) {
    console.log(
      `[${SOURCE_NAME}] unmatched member codes: ${[...stats.unmatchedCodes].join(", ")}`,
    );
  }
  if (unresolvedBills.length > 0) {
    console.log(
      `[${SOURCE_NAME}] bill titles not found in legislation API: ${unresolvedBills.join("; ")}`,
    );
  }
}

// Convert any failure (notably a blocked network) into a clean non-zero exit
// instead of an unhandled rejection.
main().catch((err) => {
  console.error(`[${SOURCE_NAME}] fetch run failed: ${err.message}`);
  console.error(
    `[${SOURCE_NAME}] no files written. ` +
      `If this is a network restriction, re-run with outbound access.`,
  );
  process.exit(1);
});
