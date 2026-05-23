# Related projects and external data sources

## 8GI Foundation — `8gi.org`

The 8GI Foundation runs `8gi.org`, a Next.js 16.2 / Clerk / Convex site. Source repo: `8gi-foundation/8gi-org` (private).

### `8gi.org/policy/disability/ireland`

The disability-services page already does meaningful structural and analytical work that is directly relevant to this project's systems layer. Entities and metrics it models:

- 494 disability provider organisations (~45% private for‑profit).
- 237 Section 39 organisations; 15 Section 38 bodies.
- 93 Children's Disability Network Teams (CDNTs).
- 6 HSE Health Regions (replacing the legacy 9 CHOs).
- 8,648 children awaiting first CDNT contact (April 2026); 65 % queued > 1 year.
- 2.5× regional spread in caseload-per-therapist (17.1 → 42.8 children per WTE).
- 34.2 % CDNT vacancy rate in Dublin & South East; 77 % of that waitlist > 1 year.
- 60 % of disability resources funding residential services for 8,800 people.

Sourced from HSE parliamentary responses, CSO Census 2022, Social Democrats policy documents and HSE Roadmap reports.

This is, in effect, an in‑progress system model of Irish disability services. It already names actors, structural fragmentation, regional disparity, and waitlist dynamics. Plugging it into the relationships layer described in `systems-layer.md` is the obvious move.

### Open question — one source of truth, or two specialised sites?

Two options:

1. **Pull the disability data into `governmentmapped`.** The structural-government project becomes the canonical place; `8gi.org` consumes from it or links to it. Single source of truth, single schema, easier to keep consistent.
2. **Keep both, share the model.** `8gi.org` stays the curated narrative site; `governmentmapped` is the dataset + map. They share schema and reference each other.

Decision pending. Practical blocker right now: this session's GitHub MCP access is scoped to `podjamz/governmentmapped` only, so the contents of `8gi-foundation/8gi-org` are not directly readable from here. To merge or align, either:

- extend MCP scope to include `8gi-foundation/8gi-org`, or
- hand-export the disability data file(s) into this repo.

## Other 8GI repos in the orbit

- `8gi-foundation/8gi-org` — the website source.
- `8gi-foundation/8gi-governance` — private, active (governance / board infrastructure / member registry).
- `8gi-foundation/Skills` — public Claude Code skills used across 8GI projects.
- `PodJamz/R-and-D` — exploratory research across frontier technologies.

## Authoritative Irish data sources

These are the primary sources the data pipeline depends on. The full registry, with which roadmap layer each one feeds, is in `ingestion-pipeline.md` (see the "Source registry" section).

Headline sources:

- **Houses of the Oireachtas Open Data APIs** (`api.oireachtas.ie`) — debates, divisions, legislation. PSI licence waives reuse permission. Feeds the people, voting and legislation layers.
- **data.gov.ie** — 8,800+ datasets, ~100 publishers; Ireland is 4th in the EU on open-data maturity.
- **Office of Government Procurement / eTenders open data** — tender notices and contract awards >€25k; feeds the spending and fiscal-stewardship layers.
- **OpenGov.ie** — departmental purchase orders.
- **datacatalogue.gov.ie** — Public Service Data Catalogue.
- **Electoral Commission Ireland** — constituency and local-election data.
- **TCD Irish elections data archive** — historical results.
- **KildareStreet.com** — independent civic-tech tracker of TD/Senator activity; good for cross-checking joins.
- **virtualarchitectures/Open-Data-in-Ireland** (GitHub) — curated meta-list of Irish open-data sources.
