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

const VALID_LEVELS = ["national", "local-authority", "eu", "constitutional"];
const VALID_CIVIL_SERVICE_GRADES = [
  "secretary-general",
  "assistant-secretary",
  "principal-officer",
  "advisor",
];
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
// Outcome-status taxonomy; mirrors the OutcomeStatus type in
// src/types/accountability.ts. See docs/power-and-blockers.md section
// "Absorbed reform - outcome status separate from delivery status".
const VALID_OUTCOME_STATUS = [
  "not-applicable",
  "outcome-unchanged",
  "outcome-improved",
  "outcome-worsened",
  "contested",
];
const OUTCOME_REQUIRES_EVIDENCE = new Set(["outcome-improved", "outcome-worsened"]);
const OUTCOME_UNCHANGED_ALLOWED_STATUS = new Set(["delivered", "partially-delivered"]);
// Controlled policy-area taxonomy; mirrors the PolicyArea type in
// src/types/accountability.ts. See data/accountability/README.md for definitions.
const VALID_POLICY_AREAS = [
  "housing",
  "health",
  "mental-health",
  "disability",
  "children-and-youth",
  "education",
  "higher-education",
  "climate-and-environment",
  "energy",
  "transport",
  "justice-and-policing",
  "migration",
  "enterprise-and-employment",
  "agriculture-and-marine",
  "social-protection",
  "finance-and-taxation",
  "defence",
  "rural-and-community",
  "arts-culture-and-sport",
  "foreign-affairs",
  "public-service-reform",
];
const VALID_ID_SOURCES = [
  "oireachtas",
  "elections-ireland",
  "gov-ie",
  "european-parliament",
  "local-authority",
];

/**
 * Validates one set of party/officeholder/alias files (sample or production)
 * with identical integrity rules. `label` prefixes every error message and
 * `optional` skips silently when no file in the set exists.
 */
function validateOfficeholderSet(label, files, { optional = false } = {}) {
  const parties = (optional ? readOptionalJson(files.parties) : readJson(files.parties)) ?? null;
  const officeholders =
    (optional ? readOptionalJson(files.officeholders) : readJson(files.officeholders)) ?? null;
  if (optional && parties === null && officeholders === null) return null;

  const partyList = Array.isArray(parties) ? parties : [];
  const officeholderList = Array.isArray(officeholders) ? officeholders : [];
  const partyIds = new Set(partyList.map((p) => p?.id));
  const officeholderIds = new Set(officeholderList.map((o) => o?.id));

  // --- Parties ---
  const seenPartyIds = new Set();
  partyList.forEach((p, i) => {
    const where = `${label}.parties[${i}]`;
    requireString(p, "id", where);
    requireString(p, "name", where);
    requireString(p, "abbreviation", where);
    if (typeof p.colour !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(p.colour)) {
      fail(`${where}: colour must be a 6-digit hex string`);
    }
    if (p && typeof p.id === "string") {
      if (seenPartyIds.has(p.id)) fail(`${where}: duplicate party id "${p.id}"`);
      seenPartyIds.add(p.id);
    }
    if (p.currentLeaderId != null && !officeholderIds.has(p.currentLeaderId)) {
      fail(`${where}: currentLeaderId "${p.currentLeaderId}" does not resolve to an officeholder`);
    }
  });

  // --- Officeholders ---
  const seenOfficeholderIds = new Set();
  let civilServiceCount = 0;
  officeholderList.forEach((o, i) => {
    const where = `${label}.officeholders[${i}] (${o?.id ?? "?"})`;
    requireString(o, "id", where);
    requireString(o, "fullName", where);
    if (o && typeof o.id === "string") {
      if (seenOfficeholderIds.has(o.id)) fail(`${where}: duplicate officeholder id "${o.id}"`);
      seenOfficeholderIds.add(o.id);
    }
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
    // Civil-service grade (optional). When present: enforce the controlled
    // vocabulary, require national tier, and require at least one term whose
    // role names the grade or the department clearly. See
    // docs/power-and-blockers.md ("The permanent government").
    if (o.civilServiceGrade !== undefined) {
      if (!VALID_CIVIL_SERVICE_GRADES.includes(o.civilServiceGrade)) {
        fail(`${where}: invalid civilServiceGrade "${o.civilServiceGrade}"`);
      }
      if (o.level !== "national") {
        fail(`${where}: civilServiceGrade requires level "national" (got "${o.level}")`);
      }
      const grade = typeof o.civilServiceGrade === "string" ? o.civilServiceGrade : "";
      const gradeWords = grade.split("-").filter((w) => w.length > 0);
      const termsArr = Array.isArray(o.terms) ? o.terms : [];
      const gradeNamed = termsArr.some((t) => {
        const role = typeof t?.role === "string" ? t.role.toLowerCase() : "";
        const body = typeof t?.bodyId === "string" ? t.bodyId.toLowerCase() : "";
        return (
          gradeWords.every((w) => role.includes(w)) ||
          body.startsWith("dept-") ||
          role.includes("department")
        );
      });
      if (!gradeNamed) {
        fail(`${where}: civilServiceGrade set but no term names the grade or department`);
      }
      civilServiceCount += 1;
    }
    checkSources(o.sources, where);
  });

  // --- Aliases (optional within a set) ---
  const aliases = files.aliases ? readOptionalJson(files.aliases) : null;
  if (aliases !== null) {
    if (!Array.isArray(aliases)) {
      fail(`${files.aliases}: must be a JSON array`);
    } else {
      const seenCanonical = new Set();
      const seenExternal = new Set();
      aliases.forEach((a, i) => {
        const where = `${label}.aliases[${i}] (${a?.canonicalId ?? "?"})`;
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

  return {
    parties: partyList.length,
    officeholders: officeholderList.length,
    aliases: aliases === null ? null : aliases.length,
    civilServiceGraded: civilServiceCount,
  };
}

// --- Sample dataset (parties + officeholders + aliases) -------------------
const sampleCounts = validateOfficeholderSet("sample", {
  parties: "parties.sample.json",
  officeholders: "officeholders.sample.json",
  aliases: "aliases.sample.json",
});

// --- Production dataset (optional until published) ------------------------
const prodCounts = validateOfficeholderSet(
  "production",
  { parties: "parties.json", officeholders: "officeholders.json", aliases: "aliases.json" },
  { optional: true },
);

// --- Local-authority officeholders (optional) -----------------------------
// `la-<id>-members` nodes are injected at runtime by src/data/elected-layers.ts
// (buildLocalAuthoritiesSubtree) and are not in the static tree, so the 31
// local-authority member-node ids are accepted explicitly here.
const LOCAL_AUTHORITY_IDS = [
  "carlow", "cavan", "clare", "cork-city", "cork-county", "donegal", "dublin-city",
  "dun-laoghaire", "fingal", "south-dublin", "galway-city", "galway-county", "kerry",
  "kildare", "kilkenny", "laois", "leitrim", "limerick", "longford", "louth", "mayo",
  "meath", "monaghan", "offaly", "roscommon", "sligo", "tipperary", "waterford",
  "westmeath", "wexford", "wicklow",
];
const localBodyIds = new Set(LOCAL_AUTHORITY_IDS.map((id) => `la-${id}-members`));

function validateLocalOfficeholders() {
  const raw = readOptionalJson("officeholders-local.json");
  if (raw === null) return null;
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.officeholders)
      ? raw.officeholders
      : null;
  if (list === null) {
    fail("officeholders-local.json: expected an array or { officeholders: [...] }");
    return null;
  }
  const prodParties = readOptionalJson("parties.json");
  const validPartyIds = new Set((Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id));
  const seen = new Set();
  list.forEach((o, i) => {
    const where = `local.officeholders[${i}] (${o?.id ?? "?"})`;
    requireString(o, "id", where);
    requireString(o, "fullName", where);
    if (o && typeof o.id === "string") {
      if (seen.has(o.id)) fail(`${where}: duplicate officeholder id "${o.id}"`);
      seen.add(o.id);
    }
    if (o.partyId !== null && !validPartyIds.has(o.partyId)) {
      fail(`${where}: partyId "${o.partyId}" does not resolve to a party`);
    }
    if (o.level !== "local-authority") fail(`${where}: level must be "local-authority"`);
    if (!Array.isArray(o.terms) || o.terms.length === 0) {
      fail(`${where}: must have at least one term`);
    } else {
      o.terms.forEach((t, ti) => {
        const tw = `${where}.terms[${ti}]`;
        if (!isIsoDate(t.from)) fail(`${tw}: "from" is not an ISO date`);
        if (t.to !== null && !isIsoDate(t.to)) fail(`${tw}: "to" must be null or an ISO date`);
        requireString(t, "role", tw);
        if (!bodyIds.has(t.bodyId) && !localBodyIds.has(t.bodyId)) {
          fail(`${tw}: bodyId "${t.bodyId}" not found in structural tree or local-authority set`);
        }
      });
    }
    checkSources(o.sources, where);
  });
  return list.length;
}

const localCount = validateLocalOfficeholders();

// --- Mandates & commitments (sample only) ---------------------------------
const mandates = readJson("mandates.sample.json") ?? [];
const commitments = readJson("commitments.sample.json") ?? [];
const sampleParties = readJson("parties.sample.json") ?? [];
const sampleOfficeholders = readJson("officeholders.sample.json") ?? [];
const partyIds = new Set(sampleParties.map((p) => p?.id));
const officeholderIds = new Set(sampleOfficeholders.map((o) => o?.id));
const mandateIds = new Set(mandates.map((m) => m?.id));

/**
 * Validates one set of mandates with identical integrity rules. `label`
 * prefixes every error message. Returns the mandate ids and the count.
 */
function validateMandates(label, list) {
  const ids = new Set();
  const seenIds = new Set();
  list.forEach((m, i) => {
    const where = `${label}[${i}] (${m?.id ?? "?"})`;
    requireString(m, "id", where);
    requireString(m, "title", where);
    requireString(m, "description", where);
    if (m && typeof m.id === "string") {
      if (seenIds.has(m.id)) fail(`${where}: duplicate mandate id "${m.id}"`);
      seenIds.add(m.id);
      ids.add(m.id);
    }
    if (!bodyIds.has(m.bodyId)) fail(`${where}: bodyId "${m.bodyId}" not found in structural tree`);
    if (m.legislativeReferences !== undefined) {
      if (!Array.isArray(m.legislativeReferences)) {
        fail(`${where}: legislativeReferences must be an array`);
      } else if (m.legislativeReferences.some((r) => typeof r !== "string" || r.trim() === "")) {
        fail(`${where}: legislativeReferences must be non-empty strings`);
      }
    }
    checkSources(m.sources, where);
  });
  return ids;
}

validateMandates("mandates", mandates);

// --- Mandates: production (optional until published) ----------------------
const prodMandatesRaw = readOptionalJson("mandates.json");
let prodMandateCount = null;
if (prodMandatesRaw !== null) {
  if (!Array.isArray(prodMandatesRaw)) {
    fail("mandates.json: must be a JSON array");
  } else {
    validateMandates("production.mandates", prodMandatesRaw);
    prodMandateCount = prodMandatesRaw.length;
  }
}

/**
 * Validates one set of commitments with identical integrity rules. `label`
 * prefixes every error message; the resolver sets carry the valid party,
 * officeholder and mandate ids for that set. `policyAreaRequired` enforces a
 * controlled `policyArea` on every commitment (production sets) while still
 * validating it when present on optional sets (sample).
 */
function validateCommitments(label, list, refs, { policyAreaRequired = false } = {}) {
  const seenIds = new Set();
  list.forEach((c, i) => {
    const where = `${label}[${i}] (${c?.id ?? "?"})`;
    requireString(c, "id", where);
    requireString(c, "title", where);
    requireString(c, "description", where);
    if (c && typeof c.id === "string") {
      if (seenIds.has(c.id)) fail(`${where}: duplicate commitment id "${c.id}"`);
      seenIds.add(c.id);
    }
    if (!VALID_ORIGIN.includes(c.origin)) fail(`${where}: invalid origin "${c.origin}"`);
    if (!VALID_STATUS.includes(c.status)) fail(`${where}: invalid status "${c.status}"`);
    if (c.partyId !== null && !refs.partyIds.has(c.partyId)) {
      fail(`${where}: partyId "${c.partyId}" does not resolve to a party`);
    }
    if (c.responsibleBodyId !== null && !bodyIds.has(c.responsibleBodyId)) {
      fail(`${where}: responsibleBodyId "${c.responsibleBodyId}" not found in structural tree`);
    }
    if (c.responsibleOfficeholderId !== null && !refs.officeholderIds.has(c.responsibleOfficeholderId)) {
      fail(`${where}: responsibleOfficeholderId "${c.responsibleOfficeholderId}" does not resolve`);
    }
    if (c.mandateId !== null && !refs.mandateIds.has(c.mandateId)) {
      fail(`${where}: mandateId "${c.mandateId}" does not resolve to a mandate`);
    }
    if (policyAreaRequired || c.policyArea !== undefined) {
      if (!VALID_POLICY_AREAS.includes(c.policyArea)) {
        fail(`${where}: invalid or missing policyArea "${c.policyArea}"`);
      }
    }
    if (!isIsoDate(c.firstStatedAt)) fail(`${where}: firstStatedAt is not an ISO date`);
    if (!isIsoDate(c.lastUpdatedAt)) fail(`${where}: lastUpdatedAt is not an ISO date`);
    checkSources(c.evidence, `${where}.evidence`);
    // Outcome status: optional, additive to delivery `status`. Surfaces
    // absorbed reform per docs/power-and-blockers.md. Scorer ignores it.
    if (c.outcomeStatus !== undefined) {
      if (!VALID_OUTCOME_STATUS.includes(c.outcomeStatus)) {
        fail(`${where}: invalid outcomeStatus "${c.outcomeStatus}"`);
      } else if (OUTCOME_REQUIRES_EVIDENCE.has(c.outcomeStatus)) {
        if (!Array.isArray(c.outcomeEvidence) || c.outcomeEvidence.length < 1) {
          fail(
            `commitment "${c.id}": outcomeStatus "${c.outcomeStatus}" requires outcomeEvidence with at least one source`,
          );
        } else {
          checkSources(c.outcomeEvidence, `${where}.outcomeEvidence`);
        }
      } else if (
        c.outcomeStatus === "outcome-unchanged" &&
        !OUTCOME_UNCHANGED_ALLOWED_STATUS.has(c.status)
      ) {
        fail(
          `commitment "${c.id}": outcomeStatus "outcome-unchanged" only valid when status is "delivered" or "partially-delivered" (got "${c.status}")`,
        );
      } else if (c.outcomeEvidence !== undefined) {
        if (!Array.isArray(c.outcomeEvidence) || c.outcomeEvidence.length < 1) {
          fail(`${where}: outcomeEvidence must be a non-empty array of sources when set`);
        } else {
          checkSources(c.outcomeEvidence, `${where}.outcomeEvidence`);
        }
      }
    } else if (c.outcomeEvidence !== undefined) {
      fail(`${where}: outcomeEvidence set without outcomeStatus`);
    }
  });
  return list.length;
}

// --- Commitments: sample --------------------------------------------------
validateCommitments("commitments", commitments, {
  partyIds,
  officeholderIds,
  mandateIds,
});

// --- Commitments: production (optional until published) -------------------
const prodCommitments = readOptionalJson("commitments.json");
let prodCommitmentCount = null;
if (prodCommitments !== null) {
  if (!Array.isArray(prodCommitments)) {
    fail("commitments.json: must be a JSON array");
  } else {
    const prodParties = readOptionalJson("parties.json");
    const prodOfficeholders = readOptionalJson("officeholders.json");
    const prodMandates = readOptionalJson("mandates.json");
    prodCommitmentCount = validateCommitments(
      "production.commitments",
      prodCommitments,
      {
        partyIds: new Set((Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id)),
        officeholderIds: new Set(
          (Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
        ),
        mandateIds: new Set((Array.isArray(prodMandates) ? prodMandates : []).map((m) => m?.id)),
      },
      { policyAreaRequired: true },
    );
  }
}

// --- Commitments: manifesto (optional until published) --------------------
const manifestoCommitments = readOptionalJson("commitments-manifesto.json");
let manifestoCommitmentCount = null;
if (manifestoCommitments !== null) {
  if (!Array.isArray(manifestoCommitments)) {
    fail("commitments-manifesto.json: must be a JSON array");
  } else {
    const prodParties = readOptionalJson("parties.json");
    const prodOfficeholders = readOptionalJson("officeholders.json");
    const prodMandates = readOptionalJson("mandates.json");
    manifestoCommitmentCount = validateCommitments(
      "manifesto.commitments",
      manifestoCommitments,
      {
        partyIds: new Set((Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id)),
        officeholderIds: new Set(
          (Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
        ),
        mandateIds: new Set((Array.isArray(prodMandates) ? prodMandates : []).map((m) => m?.id)),
      },
      { policyAreaRequired: true },
    );
  }
}

// --- Scores (optional until generated) ------------------------------------
const VALID_ENTITY_TYPES = ["party", "officeholder", "body", "government"];
const VALID_DIMENSIONS = ["delivery", "diligence", "mandate-fulfilment", "fiscal-stewardship"];

function validateScores() {
  const dataset = readOptionalJson("scores.json");
  if (dataset === null) return null;
  if (typeof dataset !== "object" || Array.isArray(dataset)) {
    fail("scores.json: must be a JSON object { methodologyVersion, generatedAt, scores }");
    return null;
  }
  requireString(dataset, "methodologyVersion", "scores");
  if (!isIsoDate(dataset.generatedAt)) fail("scores: generatedAt is not an ISO date");
  if (!Array.isArray(dataset.scores)) {
    fail("scores.json: scores must be an array");
    return null;
  }

  // Resolve commitment and entity ids across every published commitment set.
  const allCommitments = [
    ...(Array.isArray(prodCommitments) ? prodCommitments : []),
    ...(Array.isArray(manifestoCommitments) ? manifestoCommitments : []),
  ];
  const commitmentIds = new Set(allCommitments.map((c) => c?.id));
  const prodParties = readOptionalJson("parties.json");
  const prodOfficeholders = readOptionalJson("officeholders.json");
  const scorerPartyIds = new Set((Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id));
  const scorerOfficeholderIds = new Set(
    (Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
  );

  // Resolve division and budget-vote ids for the diligence / fiscal scorers.
  const divisions = readOptionalJson("divisions.json");
  const divisionIds = new Set((Array.isArray(divisions) ? divisions : []).map((d) => d?.id));
  const spending = readOptionalJson("spending.json");
  const budgetVotes =
    spending && !Array.isArray(spending) && Array.isArray(spending.votes) ? spending.votes : [];
  const budgetVoteIds = new Set(budgetVotes.map((v) => v?.id));

  const inRange = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
  const isCount = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0;
  const voteChoices = new Set(["ta", "nil", "staon", "absent"]);

  // entityId must resolve to a real entity of the declared type.
  function checkEntity(s, where) {
    if (s?.entityType === "party" && !scorerPartyIds.has(s.entityId)) {
      fail(`${where}: entityId does not resolve to a party`);
    }
    if (s?.entityType === "officeholder" && !scorerOfficeholderIds.has(s.entityId)) {
      fail(`${where}: entityId does not resolve to an officeholder`);
    }
    if (s?.entityType === "body" && !bodyIds.has(s.entityId)) {
      fail(`${where}: entityId does not resolve to a body in the structural tree`);
    }
    if (s?.entityType === "government" && s.entityId !== "government") {
      fail(`${where}: government score must have entityId "government"`);
    }
  }

  // --- Delivery / mandate-fulfilment: commitment-based breakdown ---
  function checkCommitmentBreakdown(s, where, expectedRate) {
    if (!inRange(s?.[expectedRate])) fail(`${where}: ${expectedRate} must be in [0,1]`);
    if (!isCount(s?.commitmentCount)) fail(`${where}: commitmentCount must be a non-negative integer`);
    if (!Array.isArray(s?.breakdown)) {
      fail(`${where}: breakdown must be an array`);
      return;
    }
    if (s.breakdown.length !== s.commitmentCount) {
      fail(`${where}: breakdown length ${s.breakdown.length} != commitmentCount ${s.commitmentCount}`);
    }
    s.breakdown.forEach((b, bi) => {
      const bw = `${where}.breakdown[${bi}]`;
      if (!commitmentIds.has(b?.commitmentId)) {
        fail(`${bw}: commitmentId "${b?.commitmentId}" does not resolve to a commitment`);
      }
      if (!VALID_STATUS.includes(b?.status)) fail(`${bw}: invalid status "${b?.status}"`);
      if (typeof b?.weight !== "number" || b.weight <= 0) fail(`${bw}: weight must be positive`);
      if (typeof b?.value !== "number" || b.value < 0 || b.value > 1) {
        fail(`${bw}: value must be in [0,1]`);
      }
      if (typeof b?.counted !== "boolean") fail(`${bw}: counted must be a boolean`);
      // delivery-2.0.0: optional outcomeStatusApplied must be a valid value.
      if (b?.outcomeStatusApplied !== undefined) {
        if (!VALID_OUTCOME_STATUS.includes(b.outcomeStatusApplied)) {
          fail(`${bw}: outcomeStatusApplied "${b.outcomeStatusApplied}" is not a valid OutcomeStatus`);
        }
      }
    });
  }

  dataset.scores.forEach((s, i) => {
    const where = `scores[${i}] (${s?.dimension ?? "?"}:${s?.entityType ?? "?"}:${s?.entityId ?? "?"})`;
    if (!VALID_ENTITY_TYPES.includes(s?.entityType)) {
      fail(`${where}: invalid entityType "${s?.entityType}"`);
    }
    requireString(s, "entityId", where);
    if (!VALID_DIMENSIONS.includes(s?.dimension)) {
      fail(`${where}: invalid dimension "${s?.dimension}"`);
    }
    requireString(s, "methodologyVersion", where);
    if (!isIsoDate(s?.asOf)) fail(`${where}: asOf is not an ISO date`);
    if (!inRange(s?.coverage)) fail(`${where}: coverage must be in [0,1]`);
    checkEntity(s, where);

    if (s?.dimension === "delivery") {
      if (!inRange(s?.onTrackRate)) fail(`${where}: onTrackRate must be in [0,1]`);
      // delivery-2.0.0: both deliveryRate (pure) and outcomeAdjustedRate
      // (outcome-aware) must be present and in [0,1].
      if (!inRange(s?.outcomeAdjustedRate)) {
        fail(`${where}: outcomeAdjustedRate must be in [0,1] (delivery-2.0.0)`);
      }
      checkCommitmentBreakdown(s, where, "deliveryRate");
    } else if (s?.dimension === "mandate-fulfilment") {
      if (s?.entityType !== "body") fail(`${where}: mandate-fulfilment must be a body score`);
      if (!isCount(s?.mandateCount)) fail(`${where}: mandateCount must be a non-negative integer`);
      checkCommitmentBreakdown(s, where, "fulfilmentRate");
    } else if (s?.dimension === "diligence") {
      if (s?.entityType !== "officeholder") fail(`${where}: diligence must be an officeholder score`);
      if (!inRange(s?.participationRate)) fail(`${where}: participationRate must be in [0,1]`);
      if (!isCount(s?.divisionCount)) fail(`${where}: divisionCount must be a non-negative integer`);
      if (!isCount(s?.votedCount)) fail(`${where}: votedCount must be a non-negative integer`);
      if (s?.votedCount > s?.divisionCount) fail(`${where}: votedCount exceeds divisionCount`);
      if (!Array.isArray(s?.breakdown)) {
        fail(`${where}: breakdown must be an array`);
      } else {
        if (s.breakdown.length !== s.divisionCount) {
          fail(`${where}: breakdown length ${s.breakdown.length} != divisionCount ${s.divisionCount}`);
        }
        s.breakdown.forEach((b, bi) => {
          const bw = `${where}.breakdown[${bi}]`;
          if (!divisionIds.has(b?.divisionId)) {
            fail(`${bw}: divisionId "${b?.divisionId}" does not resolve to a division`);
          }
          if (!voteChoices.has(b?.vote)) fail(`${bw}: invalid vote "${b?.vote}"`);
          if (b?.value !== 0 && b?.value !== 1) fail(`${bw}: value must be 0 or 1`);
          if (typeof b?.counted !== "boolean") fail(`${bw}: counted must be a boolean`);
        });
      }
    } else if (s?.dimension === "fiscal-stewardship") {
      if (s?.entityType !== "body") fail(`${where}: fiscal-stewardship must be a body score`);
      if (!inRange(s?.stewardshipRate)) fail(`${where}: stewardshipRate must be in [0,1]`);
      if (!isCount(s?.voteCount)) fail(`${where}: voteCount must be a non-negative integer`);
      if (!isCount(s?.outturnVoteCount)) {
        fail(`${where}: outturnVoteCount must be a non-negative integer`);
      }
      if (s?.outturnVoteCount > s?.voteCount) fail(`${where}: outturnVoteCount exceeds voteCount`);
      if (!Array.isArray(s?.breakdown)) {
        fail(`${where}: breakdown must be an array`);
      } else {
        if (s.breakdown.length !== s.voteCount) {
          fail(`${where}: breakdown length ${s.breakdown.length} != voteCount ${s.voteCount}`);
        }
        s.breakdown.forEach((b, bi) => {
          const bw = `${where}.breakdown[${bi}]`;
          if (!budgetVoteIds.has(b?.voteId)) {
            fail(`${bw}: voteId "${b?.voteId}" does not resolve to a budget vote`);
          }
          if (!isNonNegNumber(b?.allocation)) fail(`${bw}: allocation must be a non-negative number`);
          if (b?.outturn !== null && !isNonNegNumber(b?.outturn)) {
            fail(`${bw}: outturn must be null or a non-negative number`);
          }
          if (b?.variance !== null && !(typeof b?.variance === "number" && b.variance >= 0)) {
            fail(`${bw}: variance must be null or a non-negative number`);
          }
          if (!inRange(b?.value)) fail(`${bw}: value must be in [0,1]`);
          if (typeof b?.counted !== "boolean") fail(`${bw}: counted must be a boolean`);
          if (b?.counted && b?.outturn === null) {
            fail(`${bw}: counted row must have a published outturn`);
          }
        });
      }
    }
  });
  return dataset.scores.length;
}

const scoresCount = validateScores();

// --- Spending & budget layer (optional until published) -------------------

/** True if v is a finite, non-negative number. */
function isNonNegNumber(v) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

/** True if v is a plausible 4-digit fiscal year. */
function isFiscalYear(v) {
  return Number.isInteger(v) && v >= 1900 && v <= 2999;
}

function validateSpending() {
  const dataset = readOptionalJson("spending.json");
  if (dataset === null) return null;
  if (typeof dataset !== "object" || Array.isArray(dataset)) {
    fail("spending.json: must be a JSON object { votes, programmes, subheads }");
    return null;
  }

  const votes = Array.isArray(dataset.votes) ? dataset.votes : null;
  const programmes = Array.isArray(dataset.programmes) ? dataset.programmes : [];
  const subheads = Array.isArray(dataset.subheads) ? dataset.subheads : [];
  if (votes === null) {
    fail("spending.json: votes must be an array");
    return null;
  }

  const seenVoteIds = new Set();
  votes.forEach((v, i) => {
    const where = `spending.votes[${i}] (${v?.id ?? "?"})`;
    requireString(v, "id", where);
    requireString(v, "title", where);
    if (v && typeof v.id === "string") {
      if (seenVoteIds.has(v.id)) fail(`${where}: duplicate vote id "${v.id}"`);
      seenVoteIds.add(v.id);
    }
    if (typeof v?.voteNumber !== "number" || !Number.isInteger(v.voteNumber) || v.voteNumber < 0) {
      fail(`${where}: voteNumber must be a non-negative integer`);
    }
    if (!bodyIds.has(v?.bodyId)) {
      fail(`${where}: bodyId "${v?.bodyId}" not found in structural tree`);
    }
    if (!isFiscalYear(v?.fiscalYear)) fail(`${where}: fiscalYear must be a 4-digit year`);
    if (!isNonNegNumber(v?.grossAllocation)) {
      fail(`${where}: grossAllocation must be a non-negative number`);
    }
    if (v?.outturn !== undefined && !isNonNegNumber(v.outturn)) {
      fail(`${where}: outturn must be a non-negative number when present`);
    }
    checkSources(v?.sources, where);
  });

  const seenProgrammeIds = new Set();
  programmes.forEach((p, i) => {
    const where = `spending.programmes[${i}] (${p?.id ?? "?"})`;
    requireString(p, "id", where);
    requireString(p, "title", where);
    if (p && typeof p.id === "string") {
      if (seenProgrammeIds.has(p.id)) fail(`${where}: duplicate programme id "${p.id}"`);
      seenProgrammeIds.add(p.id);
    }
    if (!seenVoteIds.has(p?.voteId)) {
      fail(`${where}: voteId "${p?.voteId}" does not resolve to a vote`);
    }
    if (!isNonNegNumber(p?.allocation)) fail(`${where}: allocation must be a non-negative number`);
    if (p?.outturn !== undefined && !isNonNegNumber(p.outturn)) {
      fail(`${where}: outturn must be a non-negative number when present`);
    }
    checkSources(p?.sources, where);
  });

  const seenSubheadIds = new Set();
  subheads.forEach((s, i) => {
    const where = `spending.subheads[${i}] (${s?.id ?? "?"})`;
    requireString(s, "id", where);
    requireString(s, "title", where);
    if (s && typeof s.id === "string") {
      if (seenSubheadIds.has(s.id)) fail(`${where}: duplicate subhead id "${s.id}"`);
      seenSubheadIds.add(s.id);
    }
    if (!seenVoteIds.has(s?.voteId)) {
      fail(`${where}: voteId "${s?.voteId}" does not resolve to a vote`);
    }
    if (!seenProgrammeIds.has(s?.programmeId)) {
      fail(`${where}: programmeId "${s?.programmeId}" does not resolve to a programme`);
    }
    if (!isNonNegNumber(s?.allocation)) fail(`${where}: allocation must be a non-negative number`);
    if (s?.outturn !== undefined && !isNonNegNumber(s.outturn)) {
      fail(`${where}: outturn must be a non-negative number when present`);
    }
    checkSources(s?.sources, where);
  });

  return { votes: votes.length, programmes: programmes.length, subheads: subheads.length };
}

const spendingCounts = validateSpending();

// --- Voting & legislation (optional until published) ----------------------
const VALID_CHAMBERS = ["dail", "seanad"];
const VALID_DIVISION_OUTCOMES = ["carried", "lost", "tied", "unknown"];
const VALID_SPONSOR_TYPES = ["government", "private-member", "committee", "unknown"];
const VALID_VOTE_CHOICES = ["ta", "nil", "staon", "absent"];

/**
 * Validates the voting & legislation trio (bills, divisions, member-votes).
 * Each file is optional until published. Returns per-file counts (or null).
 */
function validateVotingLegislation() {
  const bills = readOptionalJson("bills.json");
  const divisions = readOptionalJson("divisions.json");
  const memberVotes = readOptionalJson("member-votes.json");
  if (bills === null && divisions === null && memberVotes === null) return null;

  // --- Bills ---
  const billIds = new Set();
  const billList = Array.isArray(bills) ? bills : [];
  if (bills !== null && !Array.isArray(bills)) fail("bills.json: must be a JSON array");
  const seenBillIds = new Set();
  billList.forEach((b, i) => {
    const where = `bills[${i}] (${b?.id ?? "?"})`;
    requireString(b, "id", where);
    requireString(b, "title", where);
    requireString(b, "billNumber", where);
    requireString(b, "status", where);
    if (b && typeof b.id === "string") {
      if (seenBillIds.has(b.id)) fail(`${where}: duplicate bill id "${b.id}"`);
      seenBillIds.add(b.id);
      billIds.add(b.id);
    }
    if (!VALID_SPONSOR_TYPES.includes(b?.sponsorType)) {
      fail(`${where}: invalid sponsorType "${b?.sponsorType}"`);
    }
    if (b?.sponsor !== null && (typeof b?.sponsor !== "string" || b.sponsor.trim() === "")) {
      fail(`${where}: sponsor must be a non-empty string or null`);
    }
    checkSources(b?.sources, where);
  });

  // --- Divisions ---
  const divisionIds = new Set();
  const divisionList = Array.isArray(divisions) ? divisions : [];
  if (divisions !== null && !Array.isArray(divisions)) fail("divisions.json: must be a JSON array");
  const seenDivisionIds = new Set();
  divisionList.forEach((d, i) => {
    const where = `divisions[${i}] (${d?.id ?? "?"})`;
    requireString(d, "id", where);
    requireString(d, "subject", where);
    if (d && typeof d.id === "string") {
      if (seenDivisionIds.has(d.id)) fail(`${where}: duplicate division id "${d.id}"`);
      seenDivisionIds.add(d.id);
      divisionIds.add(d.id);
    }
    if (!VALID_CHAMBERS.includes(d?.chamber)) fail(`${where}: invalid chamber "${d?.chamber}"`);
    if (!isIsoDate(d?.date)) fail(`${where}: date is not an ISO date`);
    if (!VALID_DIVISION_OUTCOMES.includes(d?.outcome)) {
      fail(`${where}: invalid outcome "${d?.outcome}"`);
    }
    if (d?.billId !== null && !billIds.has(d?.billId)) {
      fail(`${where}: billId "${d?.billId}" does not resolve to a bill`);
    }
    const t = d?.tallies;
    if (!t || typeof t !== "object") {
      fail(`${where}: tallies must be an object`);
    } else {
      for (const k of ["ta", "nil", "staon"]) {
        if (typeof t[k] !== "number" || !Number.isInteger(t[k]) || t[k] < 0) {
          fail(`${where}: tallies.${k} must be a non-negative integer`);
        }
      }
    }
    checkSources(d?.sources, where);
  });

  // --- Member votes ---
  const voteList = Array.isArray(memberVotes) ? memberVotes : [];
  if (memberVotes !== null && !Array.isArray(memberVotes)) {
    fail("member-votes.json: must be a JSON array");
  }
  // Resolve officeholder ids across every published officeholder set.
  const prodOfficeholders = readOptionalJson("officeholders.json");
  const localOfficeholders = readOptionalJson("officeholders-local.json");
  const localList = Array.isArray(localOfficeholders)
    ? localOfficeholders
    : Array.isArray(localOfficeholders?.officeholders)
      ? localOfficeholders.officeholders
      : [];
  const voterOfficeholderIds = new Set([
    ...(Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
    ...localList.map((o) => o?.id),
    ...sampleOfficeholders.map((o) => o?.id),
  ]);
  voteList.forEach((v, i) => {
    const where = `member-votes[${i}]`;
    if (!divisionIds.has(v?.divisionId)) {
      fail(`${where}: divisionId "${v?.divisionId}" does not resolve to a division`);
    }
    if (!voterOfficeholderIds.has(v?.officeholderId)) {
      fail(`${where}: officeholderId "${v?.officeholderId}" does not resolve to an officeholder`);
    }
    if (!VALID_VOTE_CHOICES.includes(v?.vote)) fail(`${where}: invalid vote "${v?.vote}"`);
  });

  return { bills: billList.length, divisions: divisionList.length, memberVotes: voteList.length };
}

const votingCounts = validateVotingLegislation();

// --- Edges: typed-relationship layer (optional until published) -----------
const VALID_EDGE_TYPES = [
  "regulates",
  "funds",
  "accountable-to",
  "appoints",
  "requires-input-from",
  "set-by",
  "vetoes",
  "must-be-consulted",
  "informal-blocker",
  "gatekeeps-access-to",
];
const VALID_EDGE_SOURCES = [
  "statute",
  "statutory-instrument",
  "ministerial-guidance",
  "circular",
  "administrative-practice",
];
const VALID_NODE_KINDS = ["body", "officeholder", "party", "mandate"];
const VALID_MEADOWS_LEVELS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

/**
 * Validates one set of edges. `label` prefixes every error message; `refs`
 * carries the node-id sets each `kind` resolves against. Returns the count.
 */
function validateEdges(label, list, refs) {
  const seenIds = new Set();
  function checkRef(ref, where) {
    if (!ref || typeof ref !== "object") {
      fail(`${where}: must be an object { kind, id }`);
      return;
    }
    if (!VALID_NODE_KINDS.includes(ref.kind)) {
      fail(`${where}: invalid kind "${ref.kind}"`);
      return;
    }
    if (typeof ref.id !== "string" || ref.id.trim() === "") {
      fail(`${where}: missing/empty id`);
      return;
    }
    const pool = refs[ref.kind];
    if (pool && !pool.has(ref.id)) {
      fail(`${where}: ${ref.kind} id "${ref.id}" does not resolve in the ${ref.kind} dataset`);
    }
  }
  list.forEach((e, i) => {
    const where = `${label}[${i}] (${e?.id ?? "?"})`;
    requireString(e, "id", where);
    if (e && typeof e.id === "string") {
      if (seenIds.has(e.id)) fail(`${where}: duplicate edge id "${e.id}"`);
      seenIds.add(e.id);
    }
    if (!VALID_EDGE_TYPES.includes(e?.type)) {
      fail(`${where}: invalid type "${e?.type}"`);
    }
    checkRef(e?.from, `${where}.from`);
    checkRef(e?.to, `${where}.to`);
    if (e?.type === "set-by") {
      if (!VALID_EDGE_SOURCES.includes(e?.setBy)) {
        fail(`${where}: setBy is required for type "set-by" and must be one of ${VALID_EDGE_SOURCES.join("|")}`);
      }
    } else if (e?.setBy !== undefined) {
      fail(`${where}: setBy must be absent unless type is "set-by"`);
    }
    if (e?.meadowsLevel !== undefined && !VALID_MEADOWS_LEVELS.has(e.meadowsLevel)) {
      fail(`${where}: meadowsLevel must be an integer 1..12`);
    }
    if (e?.description !== undefined && (typeof e.description !== "string" || e.description.trim() === "")) {
      fail(`${where}: description must be a non-empty string when present`);
    }
    if (e?.notes !== undefined && (typeof e.notes !== "string" || e.notes.trim() === "")) {
      fail(`${where}: notes must be a non-empty string when present`);
    }
    checkSources(e?.sources, where);
  });
  return list.length;
}

function validateEdgeLayer() {
  const sample = readOptionalJson("edges.sample.json");
  const prod = readOptionalJson("edges.json");
  if (sample === null && prod === null) return null;

  // Resolution pools, combining sample + production datasets for each kind.
  const prodParties = readOptionalJson("parties.json");
  const prodOfficeholders = readOptionalJson("officeholders.json");
  const localOfficeholders = readOptionalJson("officeholders-local.json");
  const localList = Array.isArray(localOfficeholders)
    ? localOfficeholders
    : Array.isArray(localOfficeholders?.officeholders)
      ? localOfficeholders.officeholders
      : [];
  const prodMandatesForEdges = readOptionalJson("mandates.json");
  const refs = {
    body: bodyIds,
    officeholder: new Set([
      ...(Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
      ...localList.map((o) => o?.id),
      ...sampleOfficeholders.map((o) => o?.id),
    ]),
    party: new Set([
      ...(Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id),
      ...sampleParties.map((p) => p?.id),
    ]),
    mandate: new Set([
      ...(Array.isArray(prodMandatesForEdges) ? prodMandatesForEdges : []).map((m) => m?.id),
      ...mandates.map((m) => m?.id),
    ]),
  };

  let sampleCount = null;
  let prodCount = null;
  if (sample !== null) {
    if (!Array.isArray(sample)) {
      fail("edges.sample.json: must be a JSON array");
    } else {
      sampleCount = validateEdges("edges.sample", sample, refs);
    }
  }
  if (prod !== null) {
    if (!Array.isArray(prod)) {
      fail("edges.json: must be a JSON array");
    } else {
      prodCount = validateEdges("edges", prod, refs);
    }
  }
  return { sample: sampleCount, production: prodCount };
}

const edgeCounts = validateEdgeLayer();

// --- Systems: ordered process maps with Meadows leverage tagging ----------
// See docs/systems-layer.md. Each `System` is a coherent slice of public life
// modelled as steps, actors, outcomes and leverage-point candidates. v0 = 1
// production system (residential planning permission); a separate sample
// fixture documents the schema for contributors.

/**
 * Validates one `System`. `label` prefixes every error; `refs` resolves
 * `actorRefs` exactly like edges do. `edgeIds` resolves `edgesUsed`.
 */
function validateSystem(label, system, refs, edgeIds) {
  if (!system || typeof system !== "object") {
    fail(`${label}: must be an object`);
    return;
  }
  const where = `${label} (${system.id ?? "?"})`;
  requireString(system, "id", where);
  requireString(system, "title", where);
  requireString(system, "description", where);
  requireString(system, "firstStepId", where);
  requireString(system, "version", where);

  if (!Array.isArray(system.steps) || system.steps.length === 0) {
    fail(`${where}: steps must be a non-empty array`);
  }
  const steps = Array.isArray(system.steps) ? system.steps : [];
  const stepIds = new Set();
  const orders = new Set();
  steps.forEach((s, si) => {
    const sw = `${where}.steps[${si}] (${s?.id ?? "?"})`;
    requireString(s, "id", sw);
    requireString(s, "title", sw);
    requireString(s, "description", sw);
    if (s && typeof s.id === "string") {
      if (stepIds.has(s.id)) fail(`${sw}: duplicate step id "${s.id}"`);
      stepIds.add(s.id);
    }
    if (!Number.isInteger(s?.order) || s.order < 1) {
      fail(`${sw}: order must be a positive integer`);
    } else {
      if (orders.has(s.order)) fail(`${sw}: duplicate order ${s.order}`);
      orders.add(s.order);
    }
    if (!Array.isArray(s?.actorRefs) || s.actorRefs.length === 0) {
      fail(`${sw}: actorRefs must be a non-empty array`);
    } else {
      s.actorRefs.forEach((ref, ri) => {
        const rw = `${sw}.actorRefs[${ri}]`;
        if (!ref || typeof ref !== "object") {
          fail(`${rw}: must be an object { kind, id }`);
          return;
        }
        if (!VALID_NODE_KINDS.includes(ref.kind)) {
          fail(`${rw}: invalid kind "${ref.kind}"`);
          return;
        }
        if (typeof ref.id !== "string" || ref.id.trim() === "") {
          fail(`${rw}: missing/empty id`);
          return;
        }
        const pool = refs[ref.kind];
        if (pool && !pool.has(ref.id)) {
          fail(`${rw}: ${ref.kind} id "${ref.id}" does not resolve in the ${ref.kind} dataset`);
        }
      });
    }
    if (s?.timeframe !== undefined && (typeof s.timeframe !== "string" || s.timeframe.trim() === "")) {
      fail(`${sw}: timeframe must be a non-empty string when present`);
    }
    if (s?.meadowsLevel !== undefined && !VALID_MEADOWS_LEVELS.has(s.meadowsLevel)) {
      fail(`${sw}: meadowsLevel must be an integer 1..12`);
    }
    if (s?.meadowsNote !== undefined && (typeof s.meadowsNote !== "string" || s.meadowsNote.trim() === "")) {
      fail(`${sw}: meadowsNote must be a non-empty string when present`);
    }
    if (s?.notes !== undefined && (typeof s.notes !== "string" || s.notes.trim() === "")) {
      fail(`${sw}: notes must be a non-empty string when present`);
    }
    if (!Array.isArray(s?.outcomes) || s.outcomes.length === 0) {
      fail(`${sw}: outcomes must be a non-empty array`);
    } else {
      const outcomeIds = new Set();
      s.outcomes.forEach((o, oi) => {
        const ow = `${sw}.outcomes[${oi}] (${o?.id ?? "?"})`;
        requireString(o, "id", ow);
        requireString(o, "outcome", ow);
        if (o && typeof o.id === "string") {
          if (outcomeIds.has(o.id)) fail(`${ow}: duplicate outcome id "${o.id}"`);
          outcomeIds.add(o.id);
        }
        // nextStepId validation deferred to second pass once every step id is known.
      });
    }
    checkSources(s?.sources, sw);
  });

  // Second pass: resolve `firstStepId` and every outcome's `nextStepId`
  // against the full set of step ids in this system.
  if (typeof system.firstStepId === "string" && !stepIds.has(system.firstStepId)) {
    fail(`${where}: firstStepId "${system.firstStepId}" does not resolve to a step in this system`);
  }
  steps.forEach((s, si) => {
    const sw = `${where}.steps[${si}] (${s?.id ?? "?"})`;
    const outs = Array.isArray(s?.outcomes) ? s.outcomes : [];
    outs.forEach((o, oi) => {
      if (o?.nextStepId !== undefined) {
        if (typeof o.nextStepId !== "string" || o.nextStepId.trim() === "") {
          fail(`${sw}.outcomes[${oi}]: nextStepId must be a non-empty string when present`);
        } else if (!stepIds.has(o.nextStepId)) {
          fail(`${sw}.outcomes[${oi}]: nextStepId "${o.nextStepId}" does not resolve to a step in this system`);
        }
      }
    });
  });

  if (!Array.isArray(system.edgesUsed)) {
    fail(`${where}: edgesUsed must be an array`);
  } else {
    system.edgesUsed.forEach((id, ei) => {
      if (typeof id !== "string" || id.trim() === "") {
        fail(`${where}.edgesUsed[${ei}]: must be a non-empty string`);
      } else if (edgeIds && !edgeIds.has(id)) {
        fail(`${where}.edgesUsed[${ei}]: edge id "${id}" does not resolve in edges.json`);
      }
    });
  }

  if (!Array.isArray(system.meadowsLeveragePoints)) {
    fail(`${where}: meadowsLeveragePoints must be an array`);
  } else {
    system.meadowsLeveragePoints.forEach((lp, li) => {
      const lw = `${where}.meadowsLeveragePoints[${li}]`;
      if (!lp || typeof lp !== "object") {
        fail(`${lw}: must be an object`);
        return;
      }
      if (typeof lp.stepId !== "string" || lp.stepId.trim() === "") {
        fail(`${lw}: stepId must be a non-empty string`);
      } else if (!stepIds.has(lp.stepId)) {
        fail(`${lw}: stepId "${lp.stepId}" does not resolve to a step in this system`);
      }
      if (!VALID_MEADOWS_LEVELS.has(lp.level)) {
        fail(`${lw}: level must be an integer 1..12`);
      }
      if (typeof lp.rationale !== "string" || lp.rationale.trim() === "") {
        fail(`${lw}: rationale must be a non-empty string`);
      }
    });
  }

  checkSources(system.sources, where);
}

function validateSystemLayer() {
  const sample = readOptionalJson("systems.sample.json");
  const prod = readOptionalJson("systems.json");
  if (sample === null && prod === null) return null;

  // Resolution pools mirror the edge layer: same node-kind universe.
  const prodParties = readOptionalJson("parties.json");
  const prodOfficeholders = readOptionalJson("officeholders.json");
  const localOfficeholders = readOptionalJson("officeholders-local.json");
  const localList = Array.isArray(localOfficeholders)
    ? localOfficeholders
    : Array.isArray(localOfficeholders?.officeholders)
      ? localOfficeholders.officeholders
      : [];
  const prodMandatesForSystems = readOptionalJson("mandates.json");
  const refs = {
    body: bodyIds,
    officeholder: new Set([
      ...(Array.isArray(prodOfficeholders) ? prodOfficeholders : []).map((o) => o?.id),
      ...localList.map((o) => o?.id),
      ...sampleOfficeholders.map((o) => o?.id),
    ]),
    party: new Set([
      ...(Array.isArray(prodParties) ? prodParties : []).map((p) => p?.id),
      ...sampleParties.map((p) => p?.id),
    ]),
    mandate: new Set([
      ...(Array.isArray(prodMandatesForSystems) ? prodMandatesForSystems : []).map((m) => m?.id),
      ...mandates.map((m) => m?.id),
    ]),
  };
  // Edge id resolution pool: combine production edges (real) and sample edges
  // (fixture). A system in the sample fixture may legitimately reference a
  // sample edge id, and the production system references production edge ids.
  const prodEdges = readOptionalJson("edges.json");
  const sampleEdges = readOptionalJson("edges.sample.json");
  const edgeIds = new Set([
    ...(Array.isArray(prodEdges) ? prodEdges : []).map((e) => e?.id),
    ...(Array.isArray(sampleEdges) ? sampleEdges : []).map((e) => e?.id),
  ]);

  function validateDataset(label, dataset) {
    if (dataset === null) return null;
    if (typeof dataset !== "object" || Array.isArray(dataset) || !Array.isArray(dataset.systems)) {
      fail(`${label}: must be a JSON object { systems: [...] }`);
      return null;
    }
    const seen = new Set();
    dataset.systems.forEach((s, i) => {
      const id = s?.id;
      if (typeof id === "string") {
        if (seen.has(id)) fail(`${label}.systems[${i}]: duplicate system id "${id}"`);
        seen.add(id);
      }
      validateSystem(`${label}.systems[${i}]`, s, refs, edgeIds);
    });
    return dataset.systems.length;
  }

  return {
    sample: validateDataset("systems.sample", sample),
    production: validateDataset("systems", prod),
  };
}

const systemCounts = validateSystemLayer();

// --- Summaries: plain-language bullets + impact analysis ------------------
// See data/accountability/summaries.README.md. Each EntitySummary cites only
// URLs already present on the underlying records; this validator is the
// anti-invention gate that enforces that rule.
function validateSummaryLayer() {
  const summariesDoc = readOptionalJson("summaries.json");
  if (summariesDoc === null) return null;
  if (typeof summariesDoc !== "object" || Array.isArray(summariesDoc)) {
    fail("summaries.json: must be a JSON object { methodologyVersion, generatedAt, summaries }");
    return null;
  }
  if (typeof summariesDoc.methodologyVersion !== "string" || summariesDoc.methodologyVersion.trim() === "") {
    fail("summaries.json: missing methodologyVersion");
  }
  if (!isIsoDate(summariesDoc.generatedAt)) {
    fail("summaries.json: generatedAt must be an ISO date");
  }
  if (!Array.isArray(summariesDoc.summaries)) {
    fail("summaries.json: missing `summaries` array");
    return null;
  }

  // Build per-kind id pools and per-entity allowed URL sets in one pass.
  const prodParties = readOptionalJson("parties.json") ?? [];
  const prodOfficeholders = readOptionalJson("officeholders.json") ?? [];
  const localOfficeholdersDoc = readOptionalJson("officeholders-local.json");
  const localOfficeholders = Array.isArray(localOfficeholdersDoc?.officeholders)
    ? localOfficeholdersDoc.officeholders
    : [];
  const prodMandatesForSummaries = readOptionalJson("mandates.json") ?? [];
  const prodCommitments = readOptionalJson("commitments.json") ?? [];
  const manifestoCommitments = readOptionalJson("commitments-manifesto.json") ?? [];
  const allCommitments = [...prodCommitments, ...manifestoCommitments];
  const billsForSummaries = readOptionalJson("bills.json") ?? [];
  const divisionsForSummaries = readOptionalJson("divisions.json") ?? [];
  const edgesForSummaries = readOptionalJson("edges.json") ?? [];

  const idPools = {
    bill: new Set(billsForSummaries.map((b) => b.id)),
    body: bodyIds,
    commitment: new Set(allCommitments.map((c) => c.id)),
    division: new Set(divisionsForSummaries.map((d) => d.id)),
    mandate: new Set(prodMandatesForSummaries.map((m) => m.id)),
    officeholder: new Set([
      ...prodOfficeholders.map((o) => o.id),
      ...localOfficeholders.map((o) => o.id),
    ]),
    party: new Set(prodParties.map((p) => p.id)),
  };

  const allOfficeholders = [...prodOfficeholders, ...localOfficeholders];
  const officeholderById = new Map(allOfficeholders.map((o) => [o.id, o]));
  const mandateById = new Map(prodMandatesForSummaries.map((m) => [m.id, m]));
  const commitmentById = new Map(allCommitments.map((c) => [c.id, c]));
  const divisionById = new Map(divisionsForSummaries.map((d) => [d.id, d]));
  const billById = new Map(billsForSummaries.map((b) => [b.id, b]));

  // Per-entity allowed URL set: any url that appears on the record itself or
  // on a record that directly references it (mandates a body owns,
  // commitments a body is responsible for, commitments referencing a party).
  function allowedUrlsFor(kind, id) {
    const urls = new Set();
    const add = (s) => { if (s?.url) urls.add(s.url); };
    switch (kind) {
      case "bill": (billById.get(id)?.sources ?? []).forEach(add); break;
      case "division": (divisionById.get(id)?.sources ?? []).forEach(add); break;
      case "mandate": (mandateById.get(id)?.sources ?? []).forEach(add); break;
      case "officeholder": (officeholderById.get(id)?.sources ?? []).forEach(add); break;
      case "commitment": (commitmentById.get(id)?.evidence ?? []).forEach(add); break;
      case "party": {
        for (const c of allCommitments) if (c.partyId === id) (c.evidence ?? []).forEach(add);
        for (const o of allOfficeholders) if (o.partyId === id) (o.sources ?? []).forEach(add);
        break;
      }
      case "body": {
        for (const m of prodMandatesForSummaries) if (m.bodyId === id) (m.sources ?? []).forEach(add);
        for (const c of allCommitments) if (c.responsibleBodyId === id) (c.evidence ?? []).forEach(add);
        for (const e of edgesForSummaries) {
          if ((e.from?.kind === "body" && e.from.id === id) ||
              (e.to?.kind === "body" && e.to.id === id)) {
            (e.sources ?? []).forEach(add);
          }
        }
        for (const o of allOfficeholders) {
          if ((o.terms ?? []).some((t) => t.bodyId === id)) (o.sources ?? []).forEach(add);
        }
        break;
      }
    }
    return urls;
  }

  // Build a system + step id pool from the production systems dataset.
  const productionSystems = readOptionalJson("systems.json");
  const systemSteps = new Map(); // systemId -> Set<stepId>
  if (productionSystems?.systems) {
    for (const sys of productionSystems.systems) {
      if (!sys?.id) continue;
      systemSteps.set(sys.id, new Set((sys.steps ?? []).map((s) => s.id)));
    }
  }

  const VALID_KINDS = new Set(["bill", "body", "commitment", "division", "mandate", "officeholder", "party"]);
  const VALID_SUMMARY_SOURCE = new Set(["llm", "template"]);

  let bySource = { llm: 0, template: 0 };

  summariesDoc.summaries.forEach((s, i) => {
    const where = `summaries.json.summaries[${i}]`;
    if (!s || typeof s !== "object") {
      fail(`${where}: must be an object`);
      return;
    }
    if (!s.entityRef || !VALID_KINDS.has(s.entityRef.kind) || typeof s.entityRef.id !== "string") {
      fail(`${where}.entityRef: invalid kind or id`);
      return;
    }
    const { kind, id } = s.entityRef;
    if (!idPools[kind].has(id)) {
      fail(`${where}.entityRef: ${kind}:${id} does not resolve against its dataset`);
    }
    if (!VALID_SUMMARY_SOURCE.has(s.source)) {
      fail(`${where}.source: must be "llm" or "template"`);
    } else {
      bySource[s.source] = (bySource[s.source] ?? 0) + 1;
    }
    if (typeof s.methodologyVersion !== "string" || s.methodologyVersion.trim() === "") {
      fail(`${where}.methodologyVersion: missing`);
    }
    if (!isIsoDate(s.generatedAt)) {
      fail(`${where}.generatedAt: must be an ISO date`);
    }

    if (!Array.isArray(s.summaryBullets) || s.summaryBullets.length < 3 || s.summaryBullets.length > 7) {
      fail(`${where}.summaryBullets: must be an array of 3..7 items`);
    } else {
      const allowedUrls = allowedUrlsFor(kind, id);
      s.summaryBullets.forEach((b, j) => {
        const bwhere = `${where}.summaryBullets[${j}]`;
        if (typeof b?.text !== "string" || b.text.trim() === "") fail(`${bwhere}.text: empty`);
        if (typeof b?.text === "string" && (b.text.includes("—") || b.text.includes("–"))) {
          fail(`${bwhere}.text: contains em or en dash`);
        }
        if (!Array.isArray(b?.sources) || b.sources.length < 1) {
          fail(`${bwhere}.sources: must cite at least one source`);
        } else {
          b.sources.forEach((src, k) => {
            const swhere = `${bwhere}.sources[${k}]`;
            if (!src || typeof src.url !== "string") fail(`${swhere}.url: missing`);
            else if (!allowedUrls.has(src.url)) {
              fail(`${swhere}.url: not present on any source record for ${kind}:${id}: ${src.url}`);
            }
          });
        }
      });
    }

    if (!Array.isArray(s.directImpact)) {
      fail(`${where}.directImpact: must be an array`);
    } else {
      s.directImpact.forEach((im, j) => {
        const iw = `${where}.directImpact[${j}]`;
        if (im?.kind !== "direct") fail(`${iw}.kind: must be "direct"`);
        if (!im?.target || !VALID_KINDS.has(im.target.kind) || typeof im.target.id !== "string") {
          fail(`${iw}.target: invalid kind/id`);
        } else if (!idPools[im.target.kind].has(im.target.id)) {
          fail(`${iw}.target: ${im.target.kind}:${im.target.id} does not resolve`);
        }
        if (typeof im?.relation !== "string" || im.relation.trim() === "") fail(`${iw}.relation: missing`);
      });
    }

    if (!Array.isArray(s.indirectImpact)) {
      fail(`${where}.indirectImpact: must be an array`);
    } else {
      s.indirectImpact.forEach((im, j) => {
        const iw = `${where}.indirectImpact[${j}]`;
        if (im?.kind !== "indirect") fail(`${iw}.kind: must be "indirect"`);
        if (im.via !== undefined && typeof im.via !== "string") fail(`${iw}.via: must be a string`);
        if (!im?.target || !VALID_KINDS.has(im.target.kind) || typeof im.target.id !== "string") {
          fail(`${iw}.target: invalid kind/id`);
        } else if (!idPools[im.target.kind].has(im.target.id)) {
          fail(`${iw}.target: ${im.target.kind}:${im.target.id} does not resolve`);
        }
        if (typeof im?.relation !== "string" || im.relation.trim() === "") fail(`${iw}.relation: missing`);
      });
    }

    if (!Array.isArray(s.leveragePoints)) {
      fail(`${where}.leveragePoints: must be an array`);
    } else {
      s.leveragePoints.forEach((lp, j) => {
        const lpw = `${where}.leveragePoints[${j}]`;
        if (typeof lp?.systemId !== "string" || !systemSteps.has(lp.systemId)) {
          fail(`${lpw}.systemId: does not resolve in systems.json`);
        }
        if (typeof lp?.stepId !== "string" ||
            !(systemSteps.get(lp.systemId) ?? new Set()).has(lp.stepId)) {
          fail(`${lpw}.stepId: not a step in system ${lp.systemId}`);
        }
        if (!Number.isInteger(lp?.meadowsLevel) || lp.meadowsLevel < 1 || lp.meadowsLevel > 12) {
          fail(`${lpw}.meadowsLevel: must be 1..12`);
        }
        if (typeof lp?.rationale !== "string" || lp.rationale.trim() === "") {
          fail(`${lpw}.rationale: missing`);
        }
      });
    }
  });

  return {
    total: summariesDoc.summaries.length,
    llm: bySource.llm ?? 0,
    template: bySource.template ?? 0,
  };
}
const summaryCounts = validateSummaryLayer();

// --- Report ---------------------------------------------------------------
if (errors.length > 0) {
  console.error(`Accountability data validation FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("Accountability data validation passed.");
const fmt = (c) =>
  `parties: ${c.parties}, officeholders: ${c.officeholders}` +
  (c.aliases !== null ? `, aliases: ${c.aliases}` : "") +
  (c.civilServiceGraded ? `, civil-service-graded: ${c.civilServiceGraded}` : "");
console.log(
  `  sample: ${fmt(sampleCounts)}, mandates: ${mandates.length}, commitments: ${commitments.length}`,
);
if (prodCounts !== null) {
  console.log(`  production: ${fmt(prodCounts)}`);
}
if (prodMandateCount !== null) {
  console.log(`  production: mandates: ${prodMandateCount}`);
}
if (prodCommitmentCount !== null) {
  console.log(`  production: commitments: ${prodCommitmentCount}`);
}
if (manifestoCommitmentCount !== null) {
  console.log(`  manifesto: commitments: ${manifestoCommitmentCount}`);
}
if (localCount !== null) {
  console.log(`  local: officeholders: ${localCount}`);
}
if (scoresCount !== null) {
  console.log(`  scores: ${scoresCount}`);
}
if (spendingCounts !== null) {
  console.log(
    `  spending: votes: ${spendingCounts.votes}, ` +
      `programmes: ${spendingCounts.programmes}, subheads: ${spendingCounts.subheads}`,
  );
}
if (votingCounts !== null) {
  console.log(
    `  voting: bills: ${votingCounts.bills}, divisions: ${votingCounts.divisions}, ` +
      `member-votes: ${votingCounts.memberVotes}`,
  );
}
if (edgeCounts !== null) {
  const parts = [];
  if (edgeCounts.sample !== null) parts.push(`sample: ${edgeCounts.sample}`);
  if (edgeCounts.production !== null) parts.push(`production: ${edgeCounts.production}`);
  console.log(`  edges: ${parts.join(", ")}`);
}
if (systemCounts !== null) {
  const parts = [];
  if (systemCounts.sample !== null) parts.push(`sample: ${systemCounts.sample}`);
  if (systemCounts.production !== null) parts.push(`systems: ${systemCounts.production}`);
  console.log(`  systems: ${parts.join(", ")}`);
}
if (summaryCounts !== null) {
  console.log(
    `  summaries: ${summaryCounts.total} entities (llm: ${summaryCounts.llm}, template: ${summaryCounts.template})`,
  );
}
process.exit(0);
