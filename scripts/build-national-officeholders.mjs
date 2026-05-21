/**
 * Builds the production national officeholder dataset from Oireachtas API data
 * plus curated lists for the Government, MEPs and the President.
 *
 * Inputs:
 *   - Oireachtas API (TDs of the 34th Dáil, Senators of the 27th Seanad).
 *   - Curated tables below for ministerial bodyId mapping, MEPs, President.
 *
 * Outputs (data/accountability/):
 *   - officeholders.json, parties.json, aliases.json
 *
 * Run: node scripts/build-national-officeholders.mjs
 *
 * The COMMITTED artifact is the curated JSON. Re-run to refresh against the API;
 * the script is deterministic and ordering-stable.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

const RETRIEVED_AT = "2026-05-21";
const DAIL_NO = "34";
const SEANAD_NO = "27";
const DAIL_START = "2024-11-29";
const SEANAD_START = "2025-01-29";
const API = "https://api.oireachtas.ie/v1/members";

// --- party table ----------------------------------------------------------
// Maps Oireachtas/EP party showAs -> production Party slug.
const PARTIES = [
  { id: "fianna-fail", name: "Fianna Fáil", abbreviation: "FF", colour: "#66BB66", showAs: ["Fianna Fáil"] },
  { id: "fine-gael", name: "Fine Gael", abbreviation: "FG", colour: "#6699FF", showAs: ["Fine Gael"] },
  { id: "sinn-fein", name: "Sinn Féin", abbreviation: "SF", colour: "#326760", showAs: ["Sinn Féin"] },
  { id: "labour", name: "The Labour Party", abbreviation: "LAB", colour: "#CC0000", showAs: ["Labour Party", "Labour"] },
  { id: "social-democrats", name: "Social Democrats", abbreviation: "SD", colour: "#752F8B", showAs: ["Social Democrats"] },
  {
    id: "people-before-profit-solidarity",
    name: "People Before Profit–Solidarity",
    abbreviation: "PBP-S",
    colour: "#8E0000",
    showAs: ["People Before Profit-Solidarity", "People Before Profit–Solidarity", "Solidarity–People Before Profit"],
  },
  { id: "aontu", name: "Aontú", abbreviation: "AON", colour: "#44532A", showAs: ["Aontú"] },
  { id: "green-party", name: "Green Party", abbreviation: "GP", colour: "#22BB22", showAs: ["Green Party"] },
  {
    id: "independent-ireland",
    name: "Independent Ireland",
    abbreviation: "II",
    colour: "#FF8C00",
    showAs: ["Independent Ireland"],
  },
  { id: "rdr", name: "100% Redress Party", abbreviation: "RDR", colour: "#1E3A8A", showAs: ["100% RDR"] },
];
const PARTY_BY_SHOWAS = new Map();
for (const p of PARTIES) for (const s of p.showAs) PARTY_BY_SHOWAS.set(s, p.id);

function partyIdFor(showAs) {
  if (!showAs || showAs === "Independent") return null;
  const id = PARTY_BY_SHOWAS.get(showAs);
  if (id === undefined) throw new Error(`Unmapped party showAs: "${showAs}"`);
  return id;
}

// --- ministerial office -> bodyId -----------------------------------------
// The structural tree (data/irish-public-sector.json) is fixed. Each current
// ministerial office is matched (longest substring first) to the closest body.
const OFFICE_BODY_RULES = [
  { match: "Taoiseach", body: "taoiseach" },
  { match: "Department of the Taoiseach", body: "dept-taoiseach" },
  { match: "Department of Finance", body: "dept-finance" },
  { match: "Department of Public Expenditure", body: "dept-expenditure" },
  { match: "Department of Foreign Affairs", body: "dept-foreign" },
  { match: "Department of Defence", body: "dept-defence" },
  { match: "Department of Justice", body: "dept-justice" },
  { match: "Department of Health", body: "dept-health" },
  { match: "Department of Education", body: "dept-education" },
  { match: "Department of Further and Higher Education", body: "dept-further" },
  { match: "Department of Enterprise", body: "dept-enterprise" },
  { match: "Department of Transport", body: "dept-transport" },
  { match: "Department of Housing", body: "dept-housing" },
  { match: "Department of Agriculture", body: "dept-agriculture" },
  { match: "Department of Social Protection", body: "dept-social" },
  { match: "Department of Rural and Community Development", body: "dept-rural" },
  { match: "Department of Children", body: "dept-children" },
];

/**
 * Resolves a ministerial / parliamentary office title to a bodyId from the
 * structural tree. Returns { bodyId, gap } — gap is set when no exact node
 * exists for the office (the term is then anchored to the closest valid node).
 */
function bodyForOffice(officeTitle) {
  if (/^Taoiseach$/.test(officeTitle)) return { bodyId: "taoiseach", gap: null };

  // Presiding officers of each House: anchor to the House node itself.
  if (/Cheann Comhairle|Ceann Comhairle/.test(officeTitle)) return { bodyId: "dail", gap: null };
  if (/Cathaoirleach/.test(officeTitle)) return { bodyId: "seanad", gap: null };

  // Ministers of State: "at the Department of X ..." — match first dept.
  const ordered = [...OFFICE_BODY_RULES].sort((a, b) => b.match.length - a.match.length);
  for (const rule of ordered) {
    if (officeTitle.includes(rule.match)) return { bodyId: rule.body, gap: null };
  }

  // Senior ministers whose title is "Minister for X" with no "Department of"
  // string. Map by portfolio keyword to the matching department.
  const KEYWORD = [
    [/\bFinance\b/, "dept-finance"],
    [/Public Expenditure/, "dept-expenditure"],
    [/Foreign Affairs/, "dept-foreign"],
    [/\bDefence\b/, "dept-defence"],
    [/\bJustice\b/, "dept-justice"],
    [/\bHealth\b/, "dept-health"],
    [/Further and Higher Education/, "dept-further"],
    [/\bEducation\b/, "dept-education"],
    [/Enterprise/, "dept-enterprise"],
    [/\bTransport\b/, "dept-transport"],
    [/\bHousing\b/, "dept-housing"],
    [/Agriculture/, "dept-agriculture"],
    [/Social Protection/, "dept-social"],
    [/\bChildren\b|Disability/, "dept-children"],
    [/Rural and Community/, "dept-rural"],
    [/Climate|Environment|Energy|Communications/, "dept-environment"],
  ];
  // Department of Culture, Communications and Sport has no node in the tree;
  // anchor to dept-environment (closest: it holds the Communications brief)
  // and report the gap.
  if (/Culture, Communications and Sport/.test(officeTitle)) {
    return { bodyId: "dept-environment", gap: officeTitle };
  }
  for (const [re, body] of KEYWORD) {
    if (re.test(officeTitle)) return { bodyId: body, gap: null };
  }
  // No structural node exists. Anchor to cabinet-collective and report a gap.
  return { bodyId: "cabinet-collective", gap: officeTitle };
}

// --- slug -----------------------------------------------------------------
function slugify(name) {
  return String(name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// --- fetch helpers --------------------------------------------------------
async function fetchMembers(chamber, houseNo) {
  const url = `${API}?house_no=${houseNo}&chamber=${chamber}&limit=400`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} from ${url}`);
  return res.json();
}

/** Returns the latest membership for the requested house, or null. */
function houseMembership(member, houseNo) {
  const ms = member.memberships
    .map((m) => m.membership)
    .filter((m) => m.house.houseNo === houseNo);
  return ms.length ? ms[ms.length - 1] : null;
}

function activeParty(membership) {
  for (const p of membership.parties ?? []) {
    if (p.party.dateRange?.end == null) return p.party.showAs;
  }
  return "Independent";
}

function constituencyOf(membership) {
  const rep = (membership.represents ?? [])[0]?.represent;
  return rep?.showAs;
}

function activeOffices(membership) {
  return (membership.offices ?? [])
    .map((o) => o.office)
    .filter((o) => o.dateRange?.end == null);
}

// --- curated Government roles the Oireachtas API does not expose ----------
// The members API records ministerial offices but NOT the office of Tánaiste.
// Source: gov.ie. Keyed by officeholder slug id.
const EXTRA_TERMS = {
  "simon-harris": [
    { from: "2025-01-23", to: null, role: "Tánaiste", bodyId: "tanaiste" },
  ],
};
const EXTRA_SOURCES = {
  "simon-harris": [
    {
      url: "https://www.gov.ie/en/organisation-information/0e7f5-the-tanaiste/",
      title: "The Tánaiste",
      publisher: "gov.ie",
      retrievedAt: RETRIEVED_AT,
      confidence: "high",
    },
  ],
};

// --- curated MEP list (europarl.europa.eu, 2024-2029) ---------------------
const MEP_TERM_FROM = "2024-07-16";
const MEPS = [
  { name: "Barry Andrews", party: "Fianna Fáil", constituency: "Dublin", europarl: "197654" },
  { name: "Regina Doherty", party: "Fine Gael", constituency: "Dublin", europarl: "256897" },
  { name: "Lynn Boylan", party: "Sinn Féin", constituency: "Dublin", europarl: "124985" },
  { name: "Aodhán Ó Ríordáin", party: "Labour Party", constituency: "Dublin", europarl: "256896" },
  { name: "Luke Ming Flanagan", party: "Independent", constituency: "Midlands–North-West", europarl: "124981" },
  { name: "Barry Cowen", party: "Fianna Fáil", constituency: "Midlands–North-West", europarl: "256895" },
  { name: "Nina Carberry", party: "Fine Gael", constituency: "Midlands–North-West", europarl: "256892" },
  { name: "Maria Walsh", party: "Fine Gael", constituency: "Midlands–North-West", europarl: "197870" },
  { name: "Ciaran Mullooly", party: "Independent Ireland", constituency: "Midlands–North-West", europarl: "256894" },
  { name: "Seán Kelly", party: "Fine Gael", constituency: "South", europarl: "96668" },
  { name: "Billy Kelleher", party: "Fianna Fáil", constituency: "South", europarl: "197663" },
  { name: "Michael McNamara", party: "Independent", constituency: "South", europarl: "256893" },
  { name: "Cynthia Ní Mhurchú", party: "Fianna Fáil", constituency: "South", europarl: "256891" },
  { name: "Kathleen Funchion", party: "Sinn Féin", constituency: "South", europarl: "256890" },
];

// --- main -----------------------------------------------------------------
async function main() {
  console.log("Fetching Oireachtas members ...");
  const [dailRaw, seanadRaw] = await Promise.all([
    fetchMembers("dail", DAIL_NO),
    fetchMembers("seanad", SEANAD_NO),
  ]);

  const officeholders = [];
  const aliases = [];
  const gaps = [];
  const usedIds = new Set();

  /** Reserves a unique slug id. */
  function uniqueId(name) {
    let id = slugify(name);
    let n = 2;
    while (usedIds.has(id)) id = `${slugify(name)}-${n++}`;
    usedIds.add(id);
    return id;
  }

  function oireachtasSource(uri) {
    return {
      url: uri,
      title: "Members of the Oireachtas",
      publisher: "Houses of the Oireachtas",
      retrievedAt: RETRIEVED_AT,
      confidence: "high",
    };
  }

  // -- Dáil + Government ---------------------------------------------------
  const dailResults = (dailRaw.results ?? [])
    .map((r) => r.member)
    .map((m) => ({ m, ms: houseMembership(m, DAIL_NO) }))
    .filter((x) => x.ms && x.ms.dateRange?.end == null)
    .sort((a, b) => slugify(a.m.fullName).localeCompare(slugify(b.m.fullName)));

  let ministerCount = 0;
  for (const { m, ms } of dailResults) {
    const id = uniqueId(m.fullName);
    const memberUri = m.uri.replace("data.oireachtas.ie/ie/oireachtas/member/id", "www.oireachtas.ie/en/members/member");
    const terms = [
      { from: DAIL_START, to: null, role: "Teachta Dála", bodyId: "dail" },
    ];
    for (const office of activeOffices(ms)) {
      const title = office.officeName.showAs;
      const { bodyId, gap } = bodyForOffice(title);
      if (gap) gaps.push({ holder: m.fullName, office: gap, anchoredTo: bodyId });
      const from = String(office.dateRange.start).slice(0, 10);
      terms.push({ from, to: null, role: title, bodyId });
      ministerCount += 1;
    }
    for (const t of EXTRA_TERMS[id] ?? []) terms.push(t);
    officeholders.push({
      id,
      fullName: m.fullName,
      partyId: partyIdFor(activeParty(ms)),
      level: "national",
      constituency: constituencyOf(ms),
      terms,
      sources: [oireachtasSource(memberUri), ...(EXTRA_SOURCES[id] ?? [])],
    });
    aliases.push({
      canonicalId: id,
      externalIds: [
        { source: "oireachtas", externalId: m.memberCode, sourceUrl: memberUri },
      ],
      knownNames: [m.fullName],
    });
  }
  const tdCount = dailResults.length;

  // -- Seanad --------------------------------------------------------------
  const seanadResults = (seanadRaw.results ?? [])
    .map((r) => r.member)
    .map((m) => ({ m, ms: houseMembership(m, SEANAD_NO) }))
    .filter((x) => x.ms && x.ms.dateRange?.end == null)
    .sort((a, b) => slugify(a.m.fullName).localeCompare(slugify(b.m.fullName)));

  for (const { m, ms } of seanadResults) {
    const id = uniqueId(m.fullName);
    const memberUri = m.uri.replace("data.oireachtas.ie/ie/oireachtas/member/id", "www.oireachtas.ie/en/members/member");
    const terms = [
      { from: SEANAD_START, to: null, role: "Senator", bodyId: "seanad" },
    ];
    for (const office of activeOffices(ms)) {
      const title = office.officeName.showAs;
      const { bodyId, gap } = bodyForOffice(title);
      if (gap) gaps.push({ holder: m.fullName, office: gap, anchoredTo: bodyId });
      const from = String(office.dateRange.start).slice(0, 10);
      terms.push({ from, to: null, role: title, bodyId });
    }
    officeholders.push({
      id,
      fullName: m.fullName,
      partyId: partyIdFor(activeParty(ms)),
      level: "national",
      constituency: constituencyOf(ms),
      terms,
      sources: [oireachtasSource(memberUri)],
    });
    aliases.push({
      canonicalId: id,
      externalIds: [
        { source: "oireachtas", externalId: m.memberCode, sourceUrl: memberUri },
      ],
      knownNames: [m.fullName],
    });
  }
  const senatorCount = seanadResults.length;

  // -- MEPs ----------------------------------------------------------------
  for (const mep of MEPS) {
    const id = uniqueId(mep.name);
    const sourceUrl = `https://www.europarl.europa.eu/meps/en/${mep.europarl}`;
    officeholders.push({
      id,
      fullName: mep.name,
      partyId: partyIdFor(mep.party),
      level: "eu",
      constituency: mep.constituency,
      terms: [
        { from: MEP_TERM_FROM, to: null, role: "Member of the European Parliament", bodyId: "ie-root" },
      ],
      sources: [
        {
          url: sourceUrl,
          title: `${mep.name} — Member of the European Parliament`,
          publisher: "European Parliament",
          retrievedAt: RETRIEVED_AT,
          confidence: "high",
        },
      ],
    });
    aliases.push({
      canonicalId: id,
      externalIds: [{ source: "european-parliament", externalId: mep.europarl, sourceUrl }],
      knownNames: [mep.name],
    });
  }
  gaps.push({
    holder: "all MEPs",
    office: "Member of the European Parliament",
    anchoredTo: "ie-root",
    note: "No European Parliament node exists in the structural tree.",
  });

  // -- President -----------------------------------------------------------
  const presId = uniqueId("Catherine Connolly");
  officeholders.push({
    id: presId,
    fullName: "Catherine Connolly",
    partyId: null,
    level: "constitutional",
    terms: [
      { from: "2025-11-11", to: null, role: "President of Ireland", bodyId: "ie-root" },
    ],
    sources: [
      {
        url: "https://president.ie/en/the-president",
        title: "The President of Ireland",
        publisher: "president.ie",
        retrievedAt: RETRIEVED_AT,
        confidence: "high",
      },
    ],
  });
  gaps.push({
    holder: "Catherine Connolly",
    office: "President of Ireland",
    anchoredTo: "ie-root",
    note: "No Office of the President node exists in the structural tree.",
  });

  // -- write ---------------------------------------------------------------
  const partiesOut = PARTIES.map(({ id, name, abbreviation, colour }) => {
    const leader = LEADERS[id];
    return leader ? { id, name, abbreviation, colour, currentLeaderId: leader } : { id, name, abbreviation, colour };
  });

  fs.writeFileSync(
    path.join(dataDir, "parties.json"),
    `${JSON.stringify(partiesOut, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(dataDir, "officeholders.json"),
    `${JSON.stringify(officeholders, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(dataDir, "aliases.json"),
    `${JSON.stringify(aliases, null, 2)}\n`,
  );

  console.log(`TDs: ${tdCount}, Senators: ${senatorCount}, ministerial offices: ${ministerCount}, MEPs: ${MEPS.length}, President: 1`);
  console.log(`officeholders.json: ${officeholders.length} records`);
  console.log(`parties.json: ${partiesOut.length} parties`);
  console.log(`aliases.json: ${aliases.length} aliases`);
  if (gaps.length) {
    console.log("\nbodyId gaps (no exact structural node):");
    for (const g of gaps) console.log(`  - ${g.holder}: "${g.office}" -> ${g.anchoredTo}${g.note ? ` (${g.note})` : ""}`);
  }
}

// Leader officeholder ids are resolved by slug after the fact.
const LEADERS = {
  "fianna-fail": "micheal-martin",
  "fine-gael": "simon-harris",
  "sinn-fein": "mary-lou-mcdonald",
};

main().catch((err) => {
  console.error(`build failed: ${err.message}`);
  process.exit(1);
});
