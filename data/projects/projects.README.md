# Projects layer (`data/projects/*.json`)

The Projects layer is the "chaos to clarity" surface: when a citizen flags a
contentious public project (rail, hospital, capital programme, broadband
rollout, etc.), we decompose it into sourced facts and link every fact-bearing
record into the rest of the accountability dataset.

Each project lives in a single JSON file: `data/projects/<slug>.json`, matching
the `Project` type in `src/types/projects.ts`. The matching page route is
`/projects/<slug>/`.

## When to add a project

Add a project record when **all** of the following hold:

1. The project is a discrete public investment large enough that public
   accountability for it is non-trivial (typically > €100m, or with notable
   environmental, heritage or community impact).
2. Public information exists across at least three independent primary sources
   (department announcement, agency document, EU instrument or planning ruling).
3. The case study can be linked into the wider dataset — at least one of:
   responsible officeholder, lead body, related commitment, or related
   biodiversity / heritage designation.

Do NOT add a project just because it's in the news. The point of this layer is
durable structured records, not a news ticker.

## Schema

The single source of truth is `src/types/projects.ts`. The Project record
carries:

| Section | Field | Purpose |
| --- | --- | --- |
| Identity | `id`, `name`, `tagline`, `summary`, `status`, `sector` | Card + page header |
| Ownership | `leadDepartmentBodyId`, `leadAgencyBodyId`, `responsibleOfficeholderIds` | Linkage into bodies + officeholders |
| Timeline | `history[]` | Dated milestones with at least one cited source each |
| Footprint | `alignments[]` | One or more route / extent variants (current, historic, alternative) |
| Impacts | `impacts[]` | Biodiversity / heritage / community / fiscal / displacement effects with affected assets |
| Obligations | `obligations[]` | EU directives, Irish statutes, treaties that constrain the project |
| Commitments | `relatedCommitments[]` | Cross-reference into `commitments*.json` |
| Citizen voice | `citizenObjections[]` | Public objections; can carry verbatim text and link out to claims |
| Comparables | `comparableProjects[]` | Delay / cost-overrun analogs for context |
| Headlines | `cost`, `schedule` | Stated cost envelope + delay risk window |
| Sources | `sources[]` | Top-level citations for the project as a whole |
| Metadata | `asOf`, `methodologyVersion` | Authoring stamps |

Every fact-bearing sub-record (milestone, impact, obligation, objection,
comparable) carries its own `sources[]` so the page renders citation-by-claim,
not citation-by-page.

## Source rules

The same source tiers as the rest of the accountability dataset apply:

1. **Primary government** — `gov.ie`, agency portals (`tii.ie`,
   `nationaltransport.ie`, `npws.ie`, `epa.ie`).
2. **Parliamentary** — `oireachtas.ie`.
3. **EU primary** — `eur-lex.europa.eu`.
4. **Quality press** — only as corroboration, never as the only source for a
   numeric claim.

If a citizen objection cites a fact we can't independently verify, the
objection record carries it as `summary` / `fullText` (the citizen said this)
but the project's top-level `impacts[]` and `obligations[]` only carry facts
backed by at least one primary or EU source.

See `.claude/skills/gov-ie-research/SKILL.md` for the workflow to follow when
building a new case study.

## Linkage hygiene

- `leadDepartmentBodyId` and `leadAgencyBodyId` must resolve against
  `data/irish-public-sector.json`. Use `getBodyName` from
  `src/lib/accountability-data.ts` if you want to render a label alongside.
- `responsibleOfficeholderIds[]` must resolve against
  `data/accountability/officeholders*.json`.
- `relatedCommitments[].commitmentId` must resolve against
  `commitments.json` or `commitments-manifesto.json`.
- Where possible, every `actors[]` reference on a milestone uses
  `EntityRef` so the route page can render a chip with the right `href`.

## Coverage today

| Slug | Name | Sector | Status |
| --- | --- | --- | --- |
| `navan-rail` | Navan Rail Line | transport | reannounced |

Planned (not yet authored):

- `metrolink` — MetroLink (Swords ↔ Charlemont)
- `childrens-hospital` — New Children's Hospital, St James's site
- `bus-connects-dublin` — BusConnects Dublin
- `national-broadband-plan` — National Broadband Plan
- `national-maternity-hospital` — New National Maternity Hospital, Elm Park

## Deferred

The interactive Ireland map overlay (rail alignment + biodiversity layers from
NPWS SAC/SPA + protected-structure pins) is a follow-up PR. The data shape
above already carries the geographic information the map will need
(`alignments[].waypoints[].lat/lon`, `impacts[].affectedAssets[].lat/lon`); the
map UI just hasn't been built yet.
