/**
 * Generates plain-language summaries + semantic impact analysis for every
 * accountability entity and writes data/accountability/summaries.json.
 *
 * Two backends:
 *   - LLM (OpenRouter, free-tier deepseek by default) for bills, bodies,
 *     mandates, commitments, divisions and parties: text-shaped entities
 *     where the bullets need natural-language synthesis.
 *   - Template (deterministic field assembly, no model) for officeholders:
 *     1202 records of structured term + party + civil-service data.
 *
 * Hard invariants enforced before a summary is written:
 *   - Every bullet cites at least one Source whose url appears verbatim in
 *     the entity's source records (or, for officeholders, on a record that
 *     directly references the officeholder - terms / scores / divisions).
 *   - 3..7 bullets per summary. Out-of-range responses are retried once.
 *   - Direct + indirect impact and leverage points are computed
 *     deterministically; no LLM involvement.
 *
 * Build-time only. Run: pnpm data:summaries  (requires OPENROUTER_API_KEY).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const dataDir = path.join(rootDir, "data", "accountability");

const METHODOLOGY_VERSION = "summaries-1.0.0";
const AS_OF = new Date().toISOString().slice(0, 10);

const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL ?? "google/gemma-4-31b-it:free";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
// Optional Groq fallback for contributors who have exhausted OpenRouter's free
// daily quota. Both paths produce the same EntitySummary records; the
// validator guards the output the same way. Set LLM_PROVIDER=groq + GROQ_API_KEY.
const LLM_PROVIDER = (process.env.LLM_PROVIDER ?? "openrouter").toLowerCase();
const GROQ_MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CONCURRENT = Number(process.env.SUMMARIES_CONCURRENCY ?? 2);
const MAX_INDIRECT_IMPACT = 10;
// OpenRouter free tier is capped at ~20 requests/min across all free models;
// Groq's free tier is much more generous (~30/min, higher per-day). Serialise
// calls behind a minimum interval to stay under the cap of whichever provider
// is active.
const MIN_REQUEST_INTERVAL_MS = Number(process.env.SUMMARIES_REQUEST_INTERVAL_MS ??
  (process.env.LLM_PROVIDER === "groq" ? 1100 : 3500));
let _lastRequestAt = 0;
const _requestQueue = [];
let _requestQueueRunning = false;
async function _drainRequestQueue() {
  if (_requestQueueRunning) return;
  _requestQueueRunning = true;
  while (_requestQueue.length > 0) {
    const wait = Math.max(0, MIN_REQUEST_INTERVAL_MS - (Date.now() - _lastRequestAt));
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const { run, resolve, reject } = _requestQueue.shift();
    _lastRequestAt = Date.now();
    try { resolve(await run()); } catch (err) { reject(err); }
  }
  _requestQueueRunning = false;
}
function scheduleRequest(run) {
  return new Promise((resolve, reject) => {
    _requestQueue.push({ run, resolve, reject });
    _drainRequestQueue();
  });
}

// Optional wall-clock budget for the LLM pass. The officeholder template pass
// always completes; commitments + divisions are queued last so a budget cut
// preserves smaller, higher-leverage groups (bills, parties, bodies, mandates).
const WALL_BUDGET_MS = Number(process.env.SUMMARIES_BUDGET_MS ?? 60 * 60 * 1000);
const STARTED_AT = Date.now();
const budgetExceeded = () => Date.now() - STARTED_AT > WALL_BUDGET_MS;

const LLM_KINDS_ORDERED = ["bill", "party", "body", "mandate", "commitment", "division"];

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), "utf8"));
}
function readOptionalJson(file) {
  const full = path.join(dataDir, file);
  return fs.existsSync(full) ? readJson(file) : null;
}

// --- Load datasets --------------------------------------------------------
const bills = readJson("bills.json");
const parties = readJson("parties.json");
const mandates = readJson("mandates.json");
const commitmentsPfg = readJson("commitments.json");
const commitmentsManifesto = readJson("commitments-manifesto.json");
const commitments = [...commitmentsPfg, ...commitmentsManifesto];
const divisions = readJson("divisions.json");
const officeholdersNational = readJson("officeholders.json");
const officeholdersLocalDoc = readJson("officeholders-local.json");
const officeholders = [
  ...officeholdersNational,
  ...(officeholdersLocalDoc?.officeholders ?? []),
];
const edges = readJson("edges.json");
const systemsDoc = readJson("systems.json");
const systems = systemsDoc.systems ?? [];
const scoresDoc = readOptionalJson("scores.json");
const scores = scoresDoc?.scores ?? [];

// Body graph: id -> name.
const bodies = (function () {
  const tree = JSON.parse(
    fs.readFileSync(path.join(rootDir, "data", "irish-public-sector.json"), "utf8"),
  );
  const out = new Map();
  const walk = (n) => {
    out.set(n.id, n.name);
    (n.children ?? []).forEach(walk);
  };
  walk(tree);
  return out;
})();

const partyById = new Map(parties.map((p) => [p.id, p]));
const officeholderById = new Map(officeholders.map((o) => [o.id, o]));
const mandateById = new Map(mandates.map((m) => [m.id, m]));
const commitmentById = new Map(commitments.map((c) => [c.id, c]));
const divisionById = new Map(divisions.map((d) => [d.id, d]));
const billById = new Map(bills.map((b) => [b.id, b]));

function entityExists(kind, id) {
  switch (kind) {
    case "bill": return billById.has(id);
    case "body": return bodies.has(id);
    case "commitment": return commitmentById.has(id);
    case "division": return divisionById.has(id);
    case "mandate": return mandateById.has(id);
    case "officeholder": return officeholderById.has(id);
    case "party": return partyById.has(id);
    default: return false;
  }
}

// --- Source pool index ----------------------------------------------------
// Every URL the entity directly references, used as the anti-invention guard:
// LLM bullets MUST cite a URL already in this set.
function sourcesOnRecord(kind, id) {
  switch (kind) {
    case "bill": return billById.get(id)?.sources ?? [];
    case "mandate": return mandateById.get(id)?.sources ?? [];
    case "division": return divisionById.get(id)?.sources ?? [];
    case "officeholder": return officeholderById.get(id)?.sources ?? [];
    case "party": {
      // Parties carry no direct sources field; assemble from sources cited
      // anywhere the party id appears in a commitment evidence or in an
      // officeholder source for a member of the party.
      const out = [];
      for (const c of commitments) {
        if (c.partyId === id) for (const s of c.evidence ?? []) out.push(s);
      }
      return out;
    }
    case "commitment": return commitmentById.get(id)?.evidence ?? [];
    case "body": {
      // Bodies aggregate from mandates they own + commitments they are
      // responsible for + edges + budget votes for that body + officeholder
      // term records that point at them.
      const out = [];
      for (const m of mandates) if (m.bodyId === id) for (const s of m.sources ?? []) out.push(s);
      for (const c of commitments) if (c.responsibleBodyId === id) for (const s of c.evidence ?? []) out.push(s);
      for (const e of edges) {
        if ((e.from?.kind === "body" && e.from.id === id) ||
            (e.to?.kind === "body" && e.to.id === id)) {
          for (const s of e.sources ?? []) out.push(s);
        }
      }
      for (const o of officeholders) {
        if ((o.terms ?? []).some((t) => t.bodyId === id)) {
          for (const s of o.sources ?? []) out.push(s);
        }
      }
      return out;
    }
    default: return [];
  }
}

function dedupeSources(list) {
  const seen = new Map();
  for (const s of list) {
    if (!s?.url) continue;
    if (!seen.has(s.url)) seen.set(s.url, s);
  }
  return [...seen.values()];
}

// --- Direct impact computation -------------------------------------------
// Pure derivation from the records and the edge layer.
function directImpact(kind, id) {
  const out = [];
  switch (kind) {
    case "bill": {
      // Bills surface via divisions, then via mandates that cite the bill in
      // legislativeReferences (legacy text-match), and via commitments that
      // cite the bill in evidence.title.
      const bill = billById.get(id);
      if (!bill) return out;
      for (const d of divisions) {
        if (d.billId === id) {
          out.push({ kind: "direct", target: { kind: "division", id: d.id }, relation: "voted on in division" });
        }
      }
      const titleHay = `${bill.title} ${bill.billNumber}`.toLowerCase();
      for (const m of mandates) {
        const refs = (m.legislativeReferences ?? []).join(" ").toLowerCase();
        if (refs && titleHay && refs.includes(bill.title.toLowerCase())) {
          out.push({ kind: "direct", target: { kind: "mandate", id: m.id }, relation: "cited as legislative reference" });
        }
      }
      break;
    }
    case "body": {
      for (const m of mandates) {
        if (m.bodyId === id) out.push({ kind: "direct", target: { kind: "mandate", id: m.id }, relation: "owns statutory mandate" });
      }
      for (const c of commitments) {
        if (c.responsibleBodyId === id) {
          out.push({ kind: "direct", target: { kind: "commitment", id: c.id }, relation: "responsible for commitment" });
        }
      }
      for (const o of officeholders) {
        for (const t of o.terms ?? []) {
          if (t.bodyId === id) {
            out.push({ kind: "direct", target: { kind: "officeholder", id: o.id }, relation: `holds role: ${t.role}` });
            break;
          }
        }
      }
      for (const e of edges) {
        if (e.from?.kind === "body" && e.from.id === id) {
          out.push({ kind: "direct", target: { kind: e.to.kind, id: e.to.id }, relation: humaniseEdgeOutgoing(e.type) });
        } else if (e.to?.kind === "body" && e.to.id === id) {
          out.push({ kind: "direct", target: { kind: e.from.kind, id: e.from.id }, relation: humaniseEdgeIncoming(e.type) });
        }
      }
      break;
    }
    case "mandate": {
      const m = mandateById.get(id);
      if (!m) return out;
      if (bodies.has(m.bodyId)) {
        out.push({ kind: "direct", target: { kind: "body", id: m.bodyId }, relation: "duty held by body" });
      }
      for (const c of commitments) {
        if (c.mandateId === id) {
          out.push({ kind: "direct", target: { kind: "commitment", id: c.id }, relation: "implements mandate via commitment" });
        }
      }
      for (const e of edges) {
        if (e.from?.kind === "mandate" && e.from.id === id) {
          out.push({ kind: "direct", target: { kind: e.to.kind, id: e.to.id }, relation: humaniseEdgeOutgoing(e.type) });
        } else if (e.to?.kind === "mandate" && e.to.id === id) {
          out.push({ kind: "direct", target: { kind: e.from.kind, id: e.from.id }, relation: humaniseEdgeIncoming(e.type) });
        }
      }
      break;
    }
    case "commitment": {
      const c = commitmentById.get(id);
      if (!c) return out;
      if (c.responsibleBodyId && bodies.has(c.responsibleBodyId)) {
        out.push({ kind: "direct", target: { kind: "body", id: c.responsibleBodyId }, relation: "delivery owned by body" });
      }
      if (c.responsibleOfficeholderId && officeholderById.has(c.responsibleOfficeholderId)) {
        out.push({ kind: "direct", target: { kind: "officeholder", id: c.responsibleOfficeholderId }, relation: "delivery owned by officeholder" });
      }
      if (c.mandateId && mandateById.has(c.mandateId)) {
        out.push({ kind: "direct", target: { kind: "mandate", id: c.mandateId }, relation: "implements mandate" });
      }
      if (c.partyId && partyById.has(c.partyId)) {
        out.push({ kind: "direct", target: { kind: "party", id: c.partyId }, relation: "owned by party" });
      }
      break;
    }
    case "division": {
      const d = divisionById.get(id);
      if (!d) return out;
      if (d.billId && billById.has(d.billId)) {
        out.push({ kind: "direct", target: { kind: "bill", id: d.billId }, relation: "decided on bill" });
      }
      // Member votes - skip listing every voter to keep panel readable; the
      // division page already lists them. Surface only the bill link.
      break;
    }
    case "officeholder": {
      const o = officeholderById.get(id);
      if (!o) return out;
      if (o.partyId && partyById.has(o.partyId)) {
        out.push({ kind: "direct", target: { kind: "party", id: o.partyId }, relation: "member of party" });
      }
      const seenBodies = new Set();
      for (const t of o.terms ?? []) {
        if (bodies.has(t.bodyId) && !seenBodies.has(t.bodyId)) {
          out.push({ kind: "direct", target: { kind: "body", id: t.bodyId }, relation: `holds role: ${t.role}` });
          seenBodies.add(t.bodyId);
        }
      }
      for (const c of commitments) {
        if (c.responsibleOfficeholderId === id) {
          out.push({ kind: "direct", target: { kind: "commitment", id: c.id }, relation: "responsible for commitment" });
        }
      }
      for (const e of edges) {
        if (e.from?.kind === "officeholder" && e.from.id === id) {
          out.push({ kind: "direct", target: { kind: e.to.kind, id: e.to.id }, relation: humaniseEdgeOutgoing(e.type) });
        } else if (e.to?.kind === "officeholder" && e.to.id === id) {
          out.push({ kind: "direct", target: { kind: e.from.kind, id: e.from.id }, relation: humaniseEdgeIncoming(e.type) });
        }
      }
      break;
    }
    case "party": {
      for (const o of officeholders) {
        if (o.partyId === id) {
          out.push({ kind: "direct", target: { kind: "officeholder", id: o.id }, relation: "party member" });
        }
      }
      for (const c of commitments) {
        if (c.partyId === id) {
          out.push({ kind: "direct", target: { kind: "commitment", id: c.id }, relation: "party commitment" });
        }
      }
      for (const e of edges) {
        if (e.from?.kind === "party" && e.from.id === id) {
          out.push({ kind: "direct", target: { kind: e.to.kind, id: e.to.id }, relation: humaniseEdgeOutgoing(e.type) });
        } else if (e.to?.kind === "party" && e.to.id === id) {
          out.push({ kind: "direct", target: { kind: e.from.kind, id: e.from.id }, relation: humaniseEdgeIncoming(e.type) });
        }
      }
      break;
    }
  }
  // Dedupe by (target.kind, target.id, relation).
  const dedup = new Map();
  for (const im of out) {
    const k = `${im.target.kind}:${im.target.id}:${im.relation}`;
    if (!dedup.has(k)) dedup.set(k, im);
  }
  return [...dedup.values()].filter((im) => entityExists(im.target.kind, im.target.id));
}

function humaniseEdgeOutgoing(type) {
  return ({
    "regulates": "regulates",
    "funds": "funds",
    "accountable-to": "is accountable to",
    "appoints": "appoints",
    "requires-input-from": "requires input from",
    "set-by": "is set by",
    "vetoes": "has veto over",
    "must-be-consulted": "must be consulted on",
    "informal-blocker": "is an informal blocker on",
    "gatekeeps-access-to": "gatekeeps access to",
  })[type] ?? type;
}
function humaniseEdgeIncoming(type) {
  return ({
    "regulates": "is regulated by",
    "funds": "is funded by",
    "accountable-to": "holds accountable",
    "appoints": "is appointed by",
    "requires-input-from": "provides input to",
    "set-by": "sets rule for",
    "vetoes": "is vetoed by",
    "must-be-consulted": "must consult",
    "informal-blocker": "is blocked by",
    "gatekeeps-access-to": "is gatekept by",
  })[type] ?? `${type} (incoming)`;
}

// --- Indirect impact: 2-hop traversal, capped + ranked -------------------
function rankScore(im, allDirect) {
  // Higher if same kind as a direct target's body (signals shared domain),
  // higher for incoming-edge sourced direct hops (i.e. things acting on us),
  // and slight preference for bodies/mandates over divisions.
  let r = 0;
  if (im.target.kind === "body" || im.target.kind === "mandate") r += 1;
  if (allDirect.some((d) => d.target.kind === im.target.kind)) r += 0.5;
  return r;
}

function indirectImpact(kind, id, direct) {
  const seen = new Set([`${kind}:${id}`, ...direct.map((d) => `${d.target.kind}:${d.target.id}`)]);
  const out = [];
  for (const d of direct) {
    const innerDirect = directImpact(d.target.kind, d.target.id);
    for (const i2 of innerDirect) {
      const key = `${i2.target.kind}:${i2.target.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        kind: "indirect",
        via: d.target.id,
        target: i2.target,
        relation: `${d.relation} → ${i2.relation}`,
      });
    }
  }
  out.sort((a, b) => rankScore(b, direct) - rankScore(a, direct));
  return out.slice(0, MAX_INDIRECT_IMPACT);
}

// --- Leverage points ------------------------------------------------------
function leveragePointsFor(kind, id) {
  const out = [];
  for (const sys of systems) {
    for (const step of sys.steps ?? []) {
      const involved = (step.actorRefs ?? []).some((a) => a.kind === kind && a.id === id);
      if (!involved) continue;
      if (step.meadowsLevel == null) continue;
      out.push({
        systemId: sys.id,
        stepId: step.id,
        meadowsLevel: step.meadowsLevel,
        rationale: step.meadowsNote ?? `${step.title} — Meadows level ${step.meadowsLevel}`,
      });
    }
  }
  return out;
}

// --- Template summaries: officeholders ------------------------------------
// Sanitise template text. Some upstream records contain en/em dashes inside
// constituency or role labels; the validator forbids them in any summary text,
// so we substitute a plain hyphen here. The substitution applies only to
// derivative bullet copy - it never mutates the source records.
function sanitiseText(s) {
  return String(s ?? "").replace(/—/g, "-").replace(/–/g, "-");
}

function templateOfficeholder(o) {
  const bullets = [];
  const ohSources = o.sources ?? [];
  if (ohSources.length === 0) return null; // can't satisfy "every bullet cites a source"

  const party = o.partyId ? partyById.get(o.partyId) : null;
  const currentTerm = (o.terms ?? []).find((t) => t.to === null) ?? o.terms?.[0];
  const partyText = party ? party.name : (o.partyId === null ? "as an independent" : "with no party affiliation recorded");

  const push = (text) => bullets.push({ text: sanitiseText(text), sources: [ohSources[0]] });

  // Bullet 1: who and what level / constituency.
  if (currentTerm) {
    const where = bodies.get(currentTerm.bodyId) ?? currentTerm.bodyId;
    const constituency = o.constituency ? `, representing ${o.constituency}` : "";
    push(`${o.fullName} currently serves as ${currentTerm.role} at ${where}${constituency}, ${party ? `for ${party.name}` : partyText}.`);
  } else {
    push(`${o.fullName} is recorded as an officeholder ${party ? `for ${party.name}` : partyText}.`);
  }

  // Bullet 2: tier of government.
  const levelLabel = {
    "national": "national-level",
    "local-authority": "local-authority",
    "eu": "European",
    "constitutional": "constitutional",
  }[o.level] ?? o.level;
  push(`Holds office at ${levelLabel} tier.`);

  // Bullet 3: term history depth.
  const termCount = (o.terms ?? []).length;
  if (termCount > 0) {
    const firstFrom = o.terms.reduce((acc, t) => (acc == null || t.from < acc ? t.from : acc), null);
    push(`Term history covers ${termCount} role${termCount === 1 ? "" : "s"} from ${firstFrom} to present.`);
  }

  // Bullet 4: civil-service grade (when applicable).
  if (o.civilServiceGrade) {
    push(`Civil service grade: ${o.civilServiceGrade.replace(/-/g, " ")}.`);
  }

  // Bullet 5: parliamentary participation (Diligence score, if any).
  const diligence = scores.find(
    (s) => s.dimension === "diligence" && s.entityType === "officeholder" && s.entityId === o.id,
  );
  if (diligence && diligence.divisionCount > 0) {
    const pct = Math.round(diligence.participationRate * 100);
    push(`Voted in ${diligence.votedCount} of ${diligence.divisionCount} Dail or Seanad divisions during the recorded term (${pct}% participation).`);
  }

  // Bullet 6: commitments owned.
  const owned = commitments.filter((c) => c.responsibleOfficeholderId === o.id);
  if (owned.length > 0) {
    push(`Carries direct responsibility for ${owned.length} Programme-for-Government commitment${owned.length === 1 ? "" : "s"}.`);
  }

  // Trim to 7, ensure >=3.
  const trimmed = bullets.slice(0, 7);
  if (trimmed.length < 3) return null;
  return trimmed;
}

// --- LLM context payload --------------------------------------------------
// Kept small to stay under free-tier per-minute token caps. Sources are passed
// separately (see allowedUrls) so we don't duplicate them inside the records.
function llmContextFor(kind, id) {
  switch (kind) {
    case "bill": {
      const b = billById.get(id);
      if (!b) return null;
      const divs = divisions.filter((d) => d.billId === id);
      return {
        kind, id,
        title: b.title,
        billNumber: b.billNumber,
        sponsorType: b.sponsorType,
        sponsor: b.sponsor,
        status: b.status,
        relatedDivisionCount: divs.length,
        relatedDivisionsSample: divs.slice(0, 3).map((d) => ({ subject: d.subject, outcome: d.outcome, date: d.date })),
      };
    }
    case "body": {
      const name = bodies.get(id) ?? id;
      const ownedMandates = mandates.filter((m) => m.bodyId === id);
      const ownedCommitments = commitments.filter((c) => c.responsibleBodyId === id);
      const bodyEdges = edges.filter(
        (e) => (e.from?.kind === "body" && e.from.id === id) ||
               (e.to?.kind === "body" && e.to.id === id),
      );
      return {
        kind, id,
        name,
        mandateCount: ownedMandates.length,
        mandatesSample: ownedMandates.slice(0, 4).map((m) => ({ title: m.title, summary: m.description?.slice(0, 220) })),
        commitmentsCount: ownedCommitments.length,
        commitmentsSample: ownedCommitments.slice(0, 4).map((c) => ({ title: c.title, status: c.status, policyArea: c.policyArea })),
        edgesSample: bodyEdges.slice(0, 6).map((e) => ({ type: e.type, other: e.from?.id === id ? e.to : e.from, note: e.description?.slice(0, 120) })),
      };
    }
    case "mandate": {
      const m = mandateById.get(id);
      if (!m) return null;
      const bodyName = bodies.get(m.bodyId);
      const impl = commitments.filter((c) => c.mandateId === id);
      return {
        kind, id,
        title: m.title,
        description: m.description?.slice(0, 400),
        bodyName,
        legislativeReferences: (m.legislativeReferences ?? []).slice(0, 4),
        implementingCommitmentsCount: impl.length,
      };
    }
    case "commitment": {
      const c = commitmentById.get(id);
      if (!c) return null;
      const bodyName = c.responsibleBodyId ? bodies.get(c.responsibleBodyId) : null;
      const oh = c.responsibleOfficeholderId ? officeholderById.get(c.responsibleOfficeholderId) : null;
      const party = c.partyId ? partyById.get(c.partyId) : null;
      return {
        kind, id,
        title: c.title,
        description: c.description?.slice(0, 400),
        status: c.status,
        origin: c.origin,
        policyArea: c.policyArea,
        bodyName,
        officeholderName: oh?.fullName ?? null,
        partyName: party?.name ?? null,
        firstStatedAt: c.firstStatedAt,
        expectedDeliveryBy: c.expectedDeliveryBy ?? null,
      };
    }
    case "division": {
      const d = divisionById.get(id);
      if (!d) return null;
      const bill = d.billId ? billById.get(d.billId) : null;
      return {
        kind, id,
        chamber: d.chamber,
        date: d.date,
        subject: d.subject?.slice(0, 300),
        outcome: d.outcome,
        tallies: d.tallies,
        billTitle: bill?.title ?? null,
      };
    }
    case "party": {
      const p = partyById.get(id);
      if (!p) return null;
      const members = officeholders.filter((o) => o.partyId === id);
      const partyCommitments = commitments.filter((c) => c.partyId === id);
      return {
        kind, id,
        name: p.name,
        abbreviation: p.abbreviation,
        membersCount: members.length,
        commitmentsCount: partyCommitments.length,
        commitmentsSample: partyCommitments.slice(0, 5).map((c) => ({ title: c.title, status: c.status })),
      };
    }
  }
  return null;
}

// --- LLM call -------------------------------------------------------------
function llmConfig() {
  if (LLM_PROVIDER === "groq") {
    const key = process.env.GROQ_API_KEY;
    if (!key) throw new Error("GROQ_API_KEY not set (LLM_PROVIDER=groq)");
    return { endpoint: GROQ_ENDPOINT, model: GROQ_MODEL, key, extraHeaders: {} };
  }
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY not set");
  return {
    endpoint: OPENROUTER_ENDPOINT,
    model: OPENROUTER_MODEL,
    key,
    extraHeaders: {
      "HTTP-Referer": "https://governmentmapped.vercel.app/",
      "X-Title": "governmentmapped summaries",
    },
  };
}

async function llmRequest(messages) {
  const { endpoint, model, key, extraHeaders } = llmConfig();
  let attempt = 0;
  while (true) {
    attempt += 1;
    let res;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 90_000);
    try {
      res = await scheduleRequest(() => fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
          ...extraHeaders,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 700,
        }),
        signal: ctrl.signal,
      }));
    } catch (err) {
      clearTimeout(t);
      // Transient fetch failure (DNS, TLS, socket reset). Back off and retry.
      if (attempt >= 4) throw new Error(`fetch failed after 4 attempts: ${err?.cause?.message ?? err?.message ?? err}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    clearTimeout(t);
    if (res.status === 429) {
      // Honour the Reset header when present; otherwise back off.
      const resetMs = Number(res.headers.get("x-ratelimit-reset"));
      let waitMs;
      if (Number.isFinite(resetMs) && resetMs > Date.now()) {
        waitMs = Math.min(30_000, resetMs - Date.now() + 250);
      } else {
        waitMs = 4_000 * attempt;
      }
      if (process.env.SUMMARIES_VERBOSE) {
        console.warn(`  ! 429 — waiting ${waitMs}ms (attempt ${attempt})`);
      }
      if (attempt >= 6) throw new Error("Rate-limited by OpenRouter after 6 attempts");
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    if (res.status >= 500) {
      if (attempt >= 4) throw new Error(`OpenRouter ${res.status} after 4 attempts`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    const content = json.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("OpenRouter returned no string content");
    return content;
  }
}

const LLM_SYSTEM_PROMPT = `You are an analyst writing plain-language summaries of Irish public-sector entities for a layperson audience.

Hard rules:
1. Output strictly valid JSON. Top level: { "bullets": [ { "text": "...", "sources": ["URL", ...] } ] }.
2. Produce between 3 and 7 bullets. Each bullet text under 200 characters. Plain English at a layperson reading level.
3. Every bullet MUST cite at least one source URL. Sources MUST be drawn verbatim from the URL list provided in the user message. Do NOT invent URLs.
4. Do NOT include facts that are not in the provided records. If a fact is not in the context, do not state it.
5. No em dashes anywhere. No emoji. No headings or markdown. No mention of AI, models, LLMs, or how the summary was generated.
6. State what the entity is, what it does or has decided, who it relates to, and why it matters for accountability.

The records are the ground truth. Your output is a derivative aid.`;

function llmUserPrompt(ctx, allowedUrls) {
  return `Entity kind: ${ctx.kind}
Entity id: ${ctx.id}

Allowed source URLs (you MAY ONLY cite these; do not invent):
${allowedUrls.map((u) => `- ${u}`).join("\n")}

Entity records (JSON):
${JSON.stringify(ctx, null, 2)}

Return JSON only.`;
}

function tryParseLLM(content) {
  // Strip code fences if present.
  let s = content.trim();
  if (s.startsWith("```")) s = s.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  // If model wrapped in prose, grab the first {...} block.
  const m = s.match(/\{[\s\S]*\}/);
  if (m) s = m[0];
  return JSON.parse(s);
}

function validateLLMBullets(parsed, allowedUrlSet, sourcesByUrl) {
  if (!parsed || !Array.isArray(parsed.bullets)) throw new Error("missing bullets");
  if (parsed.bullets.length < 3 || parsed.bullets.length > 7) {
    throw new Error(`bullet count out of range: ${parsed.bullets.length}`);
  }
  const out = [];
  for (let i = 0; i < parsed.bullets.length; i++) {
    const b = parsed.bullets[i];
    if (typeof b?.text !== "string" || b.text.trim() === "") throw new Error(`bullet ${i}: empty text`);
    if (b.text.includes("—") || b.text.includes("–")) throw new Error(`bullet ${i}: contains em or en dash`);
    if (b.text.length > 260) throw new Error(`bullet ${i}: text too long (${b.text.length})`);
    if (!Array.isArray(b.sources) || b.sources.length === 0) throw new Error(`bullet ${i}: zero sources`);
    const matched = [];
    for (const u of b.sources) {
      if (typeof u !== "string") throw new Error(`bullet ${i}: non-string source`);
      if (!allowedUrlSet.has(u)) throw new Error(`bullet ${i}: URL not in allowed list: ${u}`);
      matched.push(sourcesByUrl.get(u));
    }
    out.push({ text: b.text.trim(), sources: matched });
  }
  return out;
}

async function llmSummaryFor(kind, id) {
  const ctx = llmContextFor(kind, id);
  if (!ctx) return null;
  const recordSources = kind === "party"
    ? (ctx.aggregatedSources ?? [])
    : dedupeSources(sourcesOnRecord(kind, id));
  if (recordSources.length === 0) return null; // can't satisfy citation rule.
  const allowedUrls = recordSources.map((s) => s.url);
  const allowedUrlSet = new Set(allowedUrls);
  const sourcesByUrl = new Map(recordSources.map((s) => [s.url, s]));

  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const messages = [
        { role: "system", content: LLM_SYSTEM_PROMPT },
        { role: "user", content: llmUserPrompt(ctx, allowedUrls) },
      ];
      const content = await llmRequest(messages);
      const parsed = tryParseLLM(content);
      const bullets = validateLLMBullets(parsed, allowedUrlSet, sourcesByUrl);
      return bullets;
    } catch (err) {
      lastErr = err;
    }
  }
  console.warn(`  ! skipped ${kind}:${id} after 2 LLM failures: ${lastErr?.message ?? lastErr}`);
  return null;
}

// --- Hash-based caching --------------------------------------------------
function hashFor(kind, id, direct) {
  const h = crypto.createHash("sha256");
  // Hash the record itself plus the direct impact set; the LLM input only
  // changes when one of those changes.
  let rec;
  switch (kind) {
    case "bill": rec = billById.get(id); break;
    case "body": rec = { name: bodies.get(id), id }; break;
    case "mandate": rec = mandateById.get(id); break;
    case "commitment": rec = commitmentById.get(id); break;
    case "division": rec = divisionById.get(id); break;
    case "officeholder": rec = officeholderById.get(id); break;
    case "party": rec = partyById.get(id); break;
  }
  h.update(METHODOLOGY_VERSION);
  h.update("\0");
  h.update(JSON.stringify(rec ?? null));
  h.update("\0");
  h.update(JSON.stringify(direct));
  return h.digest("hex");
}

function loadExistingSummaries() {
  const file = path.join(dataDir, "summaries.json");
  if (!fs.existsSync(file)) return new Map();
  try {
    const doc = JSON.parse(fs.readFileSync(file, "utf8"));
    const map = new Map();
    for (const s of doc.summaries ?? []) {
      map.set(`${s.entityRef.kind}:${s.entityRef.id}`, s);
    }
    return map;
  } catch {
    return new Map();
  }
}

// --- Concurrency-limited LLM pass ----------------------------------------
async function runLimited(tasks, limit) {
  const results = new Array(tasks.length);
  let i = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (true) {
      const idx = i++;
      if (idx >= tasks.length) return;
      results[idx] = await tasks[idx]();
    }
  });
  await Promise.all(workers);
  return results;
}

// --- Main -----------------------------------------------------------------
async function main() {
  if (LLM_PROVIDER === "groq") {
    if (!process.env.GROQ_API_KEY) {
      console.error("LLM_PROVIDER=groq but GROQ_API_KEY is not set.");
      process.exit(1);
    }
  } else if (!process.env.OPENROUTER_API_KEY) {
    console.error("OPENROUTER_API_KEY is not set.");
    console.error("Set it before running: export OPENROUTER_API_KEY=sk-or-... && pnpm data:summaries");
    console.error("Or use Groq: export LLM_PROVIDER=groq GROQ_API_KEY=gsk_... && pnpm data:summaries");
    process.exit(1);
  }
  console.log(`[provider] ${LLM_PROVIDER} model=${LLM_PROVIDER === "groq" ? GROQ_MODEL : OPENROUTER_MODEL}`);

  const existing = loadExistingSummaries();
  const summaries = [];
  const stats = {
    total: 0,
    template: 0,
    llmGenerated: 0,
    cached: 0,
    skipped: 0,
    skippedReasons: {},
  };

  // Officeholders: template, no LLM, always full.
  console.log(`[template] officeholders: ${officeholders.length}`);
  for (const o of officeholders) {
    stats.total += 1;
    const direct = directImpact("officeholder", o.id);
    const indirect = indirectImpact("officeholder", o.id, direct);
    const levers = leveragePointsFor("officeholder", o.id);
    const bullets = templateOfficeholder(o);
    if (!bullets) {
      stats.skipped += 1;
      stats.skippedReasons["officeholder-no-template"] = (stats.skippedReasons["officeholder-no-template"] ?? 0) + 1;
      continue;
    }
    summaries.push({
      entityRef: { kind: "officeholder", id: o.id },
      summaryBullets: bullets,
      directImpact: direct,
      indirectImpact: indirect,
      leveragePoints: levers,
      source: "template",
      methodologyVersion: METHODOLOGY_VERSION,
      generatedAt: AS_OF,
    });
    stats.template += 1;
  }
  console.log(`  template: produced ${stats.template} officeholder summaries`);

  // LLM batches, ordered so smaller / higher-leverage groups go first.
  const llmJobs = [];
  for (const kind of LLM_KINDS_ORDERED) {
    const ids = (function () {
      switch (kind) {
        case "bill": return bills.map((b) => b.id);
        case "party": return parties.map((p) => p.id);
        case "body": return [...bodies.keys()];
        case "mandate": return mandates.map((m) => m.id);
        case "commitment": return commitments.map((c) => c.id);
        case "division": return divisions.map((d) => d.id);
        default: return [];
      }
    })();
    for (const id of ids) llmJobs.push({ kind, id });
  }

  console.log(`[llm] queued ${llmJobs.length} jobs (model: ${OPENROUTER_MODEL}, concurrency: ${MAX_CONCURRENT})`);
  console.log(`  budget: ${Math.round(WALL_BUDGET_MS / 60000)} minutes`);

  // Incremental writer: flushes the dataset every N successful LLM additions so
  // a budget cut or SIGINT does not lose work. The final write at the bottom of
  // main() rewrites with the canonical sorted order.
  const outPathIncremental = path.join(dataDir, "summaries.json");
  let lastFlushAt = 0;
  function flushIncremental() {
    if (Date.now() - lastFlushAt < 8000) return; // throttle disk writes
    lastFlushAt = Date.now();
    try {
      const tmp = `${outPathIncremental}.tmp`;
      const dataset = {
        methodologyVersion: METHODOLOGY_VERSION,
        generatedAt: AS_OF,
        summaries: [...summaries].sort((a, b) => {
          const k = a.entityRef.kind.localeCompare(b.entityRef.kind);
          return k !== 0 ? k : a.entityRef.id.localeCompare(b.entityRef.id);
        }),
      };
      fs.writeFileSync(tmp, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
      fs.renameSync(tmp, outPathIncremental);
    } catch (err) {
      console.warn(`  ! incremental flush failed: ${err.message}`);
    }
  }
  process.on("SIGINT", () => { console.log("SIGINT — flushing"); flushIncremental(); process.exit(130); });
  process.on("SIGTERM", () => { console.log("SIGTERM — flushing"); flushIncremental(); process.exit(143); });

  // Build a list of async thunks so runLimited can paginate concurrency.
  const thunks = llmJobs.map((job) => async () => {
    stats.total += 1;
    if (budgetExceeded()) {
      stats.skipped += 1;
      stats.skippedReasons["budget-exceeded"] = (stats.skippedReasons["budget-exceeded"] ?? 0) + 1;
      return;
    }
    const direct = directImpact(job.kind, job.id);
    const indirect = indirectImpact(job.kind, job.id, direct);
    const levers = leveragePointsFor(job.kind, job.id);
    const key = `${job.kind}:${job.id}`;
    const hash = hashFor(job.kind, job.id, direct);
    const cached = existing.get(key);
    if (cached && cached.source === "llm" && cached.methodologyVersion === METHODOLOGY_VERSION && cached.__hash === hash) {
      // Reuse cached LLM bullets, but refresh direct/indirect/leverage (cheap).
      summaries.push({
        ...cached,
        directImpact: direct,
        indirectImpact: indirect,
        leveragePoints: levers,
        generatedAt: AS_OF,
      });
      stats.cached += 1;
      return;
    }

    let bullets;
    try {
      bullets = await llmSummaryFor(job.kind, job.id);
    } catch (err) {
      console.warn(`  ! ${key} threw: ${err.message ?? err}`);
      bullets = null;
    }
    if (!bullets) {
      stats.skipped += 1;
      stats.skippedReasons[`${job.kind}-llm-fail`] = (stats.skippedReasons[`${job.kind}-llm-fail`] ?? 0) + 1;
      return;
    }
    summaries.push({
      entityRef: { kind: job.kind, id: job.id },
      summaryBullets: bullets,
      directImpact: direct,
      indirectImpact: indirect,
      leveragePoints: levers,
      source: "llm",
      methodologyVersion: METHODOLOGY_VERSION,
      generatedAt: AS_OF,
      __hash: hash,
    });
    stats.llmGenerated += 1;
    if (stats.llmGenerated % 5 === 0 || stats.llmGenerated <= 5) {
      console.log(`  llm progress: ${stats.llmGenerated} generated, ${stats.cached} cached, ${stats.skipped} skipped`);
    }
    flushIncremental();
  });

  await runLimited(thunks, MAX_CONCURRENT);

  // Sort summaries by (kind, id) for stable diffs.
  summaries.sort((a, b) => {
    const k = a.entityRef.kind.localeCompare(b.entityRef.kind);
    if (k !== 0) return k;
    return a.entityRef.id.localeCompare(b.entityRef.id);
  });

  // Keep __hash on each entry: it is needed for the next run's cache check
  // and is harmless to ship in the JSON; the validator ignores unknown keys.
  // It is NOT surfaced in any user-visible component.
  const publicSummaries = summaries;

  const dataset = {
    methodologyVersion: METHODOLOGY_VERSION,
    generatedAt: AS_OF,
    summaries: publicSummaries,
  };
  const outPath = path.join(dataDir, "summaries.json");
  fs.writeFileSync(outPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");

  console.log("");
  console.log("Summaries pipeline complete.");
  console.log(`  total entities considered: ${stats.total}`);
  console.log(`  template officeholder summaries: ${stats.template}`);
  console.log(`  llm summaries generated: ${stats.llmGenerated}`);
  console.log(`  llm summaries reused from cache: ${stats.cached}`);
  console.log(`  skipped: ${stats.skipped}`);
  for (const [reason, n] of Object.entries(stats.skippedReasons)) console.log(`    ${reason}: ${n}`);
  console.log(`  written: ${path.relative(rootDir, outPath)}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
