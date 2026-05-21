/**
 * Validates the accountability sample data against the data model.
 * Run: node scripts/validate-accountability-data.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

const errors = [];
const fail = (msg) => errors.push(msg);

function readJson(file) {
  const full = path.join(dataDir, file);
  try {
    return JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    fail(`Cannot read/parse ${file}: ${err.message}`);
    return null;
  }
}

/** Reads an optional file: returns null without failing if it does not exist. */
function readOptionalJson(file) {
  const full = path.join(dataDir, file);
  if (!fs.existsSync(full)) return null;
  return readJson(file);
}

/** Collects every node id from the structural tree. */
function collectBodyIds(node, set) {
  set.add(node.id);
  for (const child of node.children ?? []) collectBodyIds(child, set);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function isIsoDate(v) {
  return typeof v === "string" && ISO_DATE.test(v) && !Number.isNaN(Date.parse(v));
}

function checkSources(sources, where) {
  if (!Array.isArray(sources) || sources.length === 0) {
    fail(`${where}: must have at least one source`);
    return;
  }
  sources.forEach((s, i) => {
    const at = `${where}.sources[${i}]`;
    if (!s || typeof s.url !== "string" || s.url.trim() === "") fail(`${at}: missing/empty url`);
    if (!s || typeof s.title !== "string" || s.title.trim() === "") fail(`${at}: missing title`);
    if (!s || typeof s.publisher !== "string" || s.publisher.trim() === "") fail(`${at}: missing publisher`);
    if (!s || !isIsoDate(s.retrievedAt)) fail(`${at}: retrievedAt is not an ISO date`);
    if (!s || !["high", "medium", "low"].includes(s.confidence)) fail(`${at}: invalid confidence`);
  });
}

function requireString(obj, field, where) {
  if (typeof obj[field] !== "string" || obj[field].trim() === "") {
    fail(`${where}: missing required field "${field}"`);
  }
}

// --- Load structural tree -------------------------------------------------
const bodyIds = new Set();
try {
  const tree = JSON.parse(fs.readFileSync(path.join(rootDir, "data", "irish-public-sector.json"), "utf8"));
  collectBodyIds(tree, bodyIds);
} catch (err) {
  fail(`Cannot read irish-public-sector.json: ${err.message}`);
}

// --- Load datasets --------------------------------------------------------
const parties = readJson("parties.sample.json") ?? [];
const officeholders = readJson("officeholders.sample.json") ?? [];
const mandates = readJson("mandates.sample.json") ?? [];
const commitments = readJson("commitments.sample.json") ?? [];

const partyIds = new Set(parties.map((p) => p?.id));
const officeholderIds = new Set(officeholders.map((o) => o?.id));
const mandateIds = new Set(mandates.map((m) => m?.id));

const VALID_LEVELS = ["national", "local-authority", "eu", "constitutional"];
const VALID_STATUS = [
  "promised",
  "in-progress",
  "delivered",
  "partially-delivered",
  "broken",
  "abandoned",
  "stalled",
];
const VALID_ORIGIN = ["programme-for-government", "manifesto", "budget", "ministerial-statement"];

// --- Parties --------------------------------------------------------------
parties.forEach((p, i) => {
  const where = `parties[${i}]`;
  requireString(p, "id", where);
  requireString(p, "name", where);
  requireString(p, "abbreviation", where);
  if (typeof p.colour !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(p.colour)) {
    fail(`${where}: colour must be a 6-digit hex string`);
  }
  if (p.currentLeaderId != null && !officeholderIds.has(p.currentLeaderId)) {
    fail(`${where}: currentLeaderId "${p.currentLeaderId}" does not resolve to an officeholder`);
  }
});

// --- Officeholders --------------------------------------------------------
officeholders.forEach((o, i) => {
  const where = `officeholders[${i}] (${o?.id ?? "?"})`;
  requireString(o, "id", where);
  requireString(o, "fullName", where);
  if (o.partyId !== null && !partyIds.has(o.partyId)) {
    fail(`${where}: partyId "${o.partyId}" does not resolve to a party`);
  }
  if (!VALID_LEVELS.includes(o.level)) fail(`${where}: invalid level "${o.level}"`);
  if (!Array.isArray(o.terms) || o.terms.length === 0) {
    fail(`${where}: must have at least one term`);
  } else {
    o.terms.forEach((t, ti) => {
      const tw = `${where}.terms[${ti}]`;
      if (!isIsoDate(t.from)) fail(`${tw}: "from" is not an ISO date`);
      if (t.to !== null && !isIsoDate(t.to)) fail(`${tw}: "to" must be null or an ISO date`);
      requireString(t, "role", tw);
      if (!bodyIds.has(t.bodyId)) fail(`${tw}: bodyId "${t.bodyId}" not found in structural tree`);
    });
  }
  checkSources(o.sources, where);
});

// --- Mandates -------------------------------------------------------------
mandates.forEach((m, i) => {
  const where = `mandates[${i}] (${m?.id ?? "?"})`;
  requireString(m, "id", where);
  requireString(m, "title", where);
  requireString(m, "description", where);
  if (!bodyIds.has(m.bodyId)) fail(`${where}: bodyId "${m.bodyId}" not found in structural tree`);
  checkSources(m.sources, where);
});

// --- Commitments ----------------------------------------------------------
commitments.forEach((c, i) => {
  const where = `commitments[${i}] (${c?.id ?? "?"})`;
  requireString(c, "id", where);
  requireString(c, "title", where);
  requireString(c, "description", where);
  if (!VALID_ORIGIN.includes(c.origin)) fail(`${where}: invalid origin "${c.origin}"`);
  if (!VALID_STATUS.includes(c.status)) fail(`${where}: invalid status "${c.status}"`);
  if (c.partyId !== null && !partyIds.has(c.partyId)) {
    fail(`${where}: partyId "${c.partyId}" does not resolve to a party`);
  }
  if (c.responsibleBodyId !== null && !bodyIds.has(c.responsibleBodyId)) {
    fail(`${where}: responsibleBodyId "${c.responsibleBodyId}" not found in structural tree`);
  }
  if (c.responsibleOfficeholderId !== null && !officeholderIds.has(c.responsibleOfficeholderId)) {
    fail(`${where}: responsibleOfficeholderId "${c.responsibleOfficeholderId}" does not resolve`);
  }
  if (c.mandateId !== null && !mandateIds.has(c.mandateId)) {
    fail(`${where}: mandateId "${c.mandateId}" does not resolve to a mandate`);
  }
  if (!isIsoDate(c.firstStatedAt)) fail(`${where}: firstStatedAt is not an ISO date`);
  if (!isIsoDate(c.lastUpdatedAt)) fail(`${where}: lastUpdatedAt is not an ISO date`);
  checkSources(c.evidence, `${where}.evidence`);
});

// --- Aliases (optional) ---------------------------------------------------
const VALID_ID_SOURCES = [
  "oireachtas",
  "elections-ireland",
  "gov-ie",
  "european-parliament",
  "local-authority",
];
const aliases = readOptionalJson("aliases.sample.json");
if (aliases !== null) {
  if (!Array.isArray(aliases)) {
    fail("aliases.sample.json: must be a JSON array");
  } else {
    const seenCanonical = new Set();
    const seenExternal = new Set();
    aliases.forEach((a, i) => {
      const where = `aliases[${i}] (${a?.canonicalId ?? "?"})`;
      requireString(a, "canonicalId", where);
      if (a && typeof a.canonicalId === "string") {
        if (!officeholderIds.has(a.canonicalId)) {
          fail(`${where}: canonicalId does not resolve to an officeholder`);
        }
        if (seenCanonical.has(a.canonicalId)) {
          fail(`${where}: duplicate canonicalId "${a.canonicalId}"`);
        }
        seenCanonical.add(a.canonicalId);
      }
      if (!Array.isArray(a?.externalIds) || a.externalIds.length === 0) {
        fail(`${where}: must have at least one externalId`);
      } else {
        a.externalIds.forEach((e, ei) => {
          const ew = `${where}.externalIds[${ei}]`;
          if (!VALID_ID_SOURCES.includes(e?.source)) fail(`${ew}: invalid source "${e?.source}"`);
          if (typeof e?.externalId !== "string" || e.externalId.trim() === "") {
            fail(`${ew}: missing/empty externalId`);
          }
          if (typeof e?.sourceUrl !== "string" || e.sourceUrl.trim() === "") {
            fail(`${ew}: missing/empty sourceUrl`);
          }
          const key = `${e?.source}|${e?.externalId}`;
          if (seenExternal.has(key)) {
            fail(`${ew}: duplicate external id "${key}" used by more than one entity`);
          }
          seenExternal.add(key);
        });
      }
      if (!Array.isArray(a?.knownNames) || a.knownNames.length === 0) {
        fail(`${where}: must have at least one knownName`);
      } else if (a.knownNames.some((n) => typeof n !== "string" || n.trim() === "")) {
        fail(`${where}: knownNames must be non-empty strings`);
      }
    });
  }
}

// --- Report ---------------------------------------------------------------
if (errors.length > 0) {
  console.error(`Accountability data validation FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("Accountability data validation passed.");
console.log(
  `  parties: ${parties.length}, officeholders: ${officeholders.length}, ` +
    `mandates: ${mandates.length}, commitments: ${commitments.length}` +
    (aliases !== null ? `, aliases: ${aliases.length}` : ""),
);
process.exit(0);
