# Accountability Data Ingestion Pipeline

This document describes how the accountability dataset (parties, officeholders,
mandates, commitments) is kept current without silent drift. The design layers
**automated fetchers** under a **manual curation layer**, with **dated snapshots**
providing an auditable history and a reviewable diff on every run.

## Goals

- Refresh data from authoritative sources (Oireachtas, gov.ie, etc.) on a schedule.
- Never overwrite human-curated corrections silently.
- Make every change reviewable before it reaches the published dataset.
- Preserve provenance (`Source` records) end to end.
- Be idempotent: re-running a fetcher against unchanged upstream data produces no diff.

## Stages

A fetcher run moves through four stages: **fetch → normalise → diff → review → publish**.

### 1. Fetch

- Each source has a dedicated fetcher under `scripts/fetchers/`.
- Fetchers are Node ESM scripts, network-only at this stage; no transformation.
- Raw responses are kept verbatim so normalisation can be re-run offline.
- Network failure is non-fatal to the *file* but fatal to the *run*: the script
  prints a clear message and exits non-zero. It never throws unhandled.

### 2. Normalise

- Maps raw API records toward the model types in `src/types/accountability.ts`
  (e.g. an Oireachtas member record → an `Officeholder`).
- Assigns stable slug ids (`firstname-lastname`) so records are diffable across runs.
- Attaches a `Source` to every fact-bearing record with `retrievedAt` set to the
  run date and a `confidence` reflecting the source's authority.
- Normalisation is pure and deterministic: same input → same output. This is what
  makes the pipeline idempotent.

### 3. Diff

- The normalised output is compared against the **current published dataset**
  (`data/accountability/*.sample.json`, later the canonical dataset) *after* the
  manual-override layer has been applied (see below).
- The diff is computed per record id and classified as: `added`, `removed`,
  `changed` (with a field-level delta), or `unchanged`.
- A run with only `unchanged` records is a no-op and exits 0 without writing.

### 4. Review

- Each run writes a **dated snapshot** plus a human-readable diff summary.
- A maintainer reviews the diff. Nothing is published automatically.
- Approved changes are promoted by a separate publish step (out of scope for the
  skeleton; for now the maintainer copies vetted records into the canonical files).

### 5. Publish

- The reviewed snapshot is merged into the canonical dataset.
- `node scripts/validate-accountability-data.mjs` must pass before publish.

## Manual curation overrides

Automated values are the *default*, not the *truth*. Human corrections live in an
**overrides layer** that is applied on top of fetched data.

- Overrides are stored separately (proposed: `data/accountability/overrides/*.json`),
  keyed by record id and field path.
- An override entry records: the record id, the field, the curated value, a
  rationale, and its own `Source`. This preserves provenance for the manual fact.
- During the **diff** stage, the override layer is applied to the fetched record
  *before* comparison. Effect:
  - If upstream now matches the override, the override is flagged as redundant
    (candidate for removal) but the value is unchanged — no spurious diff.
  - If upstream contradicts the override, the override wins and the diff shows the
    upstream value as a *suppressed* change, surfacing the conflict for review.
- Result: a fetcher can never silently revert a human correction. The curated
  value and its provenance always survive a run.

## Snapshot / versioning strategy

Snapshots live under `data/accountability/snapshots/` and are immutable once written.

```
data/accountability/snapshots/
  .gitkeep
  2026-05-21/
    oireachtas-members.json        # normalised output for this run
    oireachtas-members.diff.json   # diff vs the previous published state
  2026-05-28/
    oireachtas-members.json
    oireachtas-members.diff.json
```

Convention:

- One directory per run date: `data/accountability/snapshots/YYYY-MM-DD/`.
- One `<source>.json` file per fetcher containing the full normalised payload.
- An optional `<source>.diff.json` capturing the classified diff for that run.
- If a fetcher runs twice in one day, the later run overwrites that day's file
  (same date = same logical snapshot). Idempotency guarantees this is safe when
  upstream is unchanged.
- Snapshots are committed to git, so history is the snapshot history. `git log`
  on a snapshot file is the audit trail.
- The existing `data/accountability/*.sample.json` files are the current
  *published* dataset and are **never** written by a fetcher.

## Idempotency requirements

- Normalisation must be deterministic: stable id generation, stable key ordering,
  no timestamps in record bodies other than the `Source.retrievedAt` field.
- JSON is written with sorted/stable key order and a trailing newline so byte-level
  diffs are meaningful.
- A run against unchanged upstream data produces an identical snapshot file and an
  empty diff; the script reports "no changes" and writes nothing new for that day.
- `retrievedAt` is the one intentionally non-deterministic field. To keep
  re-runs clean it is only updated on records that actually changed; unchanged
  records keep their previous `retrievedAt`.

## How a run produces a reviewable diff

1. Fetcher pulls raw records and normalises them to model shapes.
2. It loads the current published dataset and applies the overrides layer.
3. It computes a per-id, per-field diff (`added` / `removed` / `changed` /
   `unchanged`).
4. It writes the normalised snapshot to `snapshots/YYYY-MM-DD/<source>.json` and
   the diff to `snapshots/YYYY-MM-DD/<source>.diff.json`.
5. It prints a summary (counts per change class) to stdout.
6. A maintainer reviews the snapshot + diff (in a PR), resolves any override
   conflicts, then promotes vetted records into the canonical dataset.

## Scheduling

Fetchers are plain scripts, so any scheduler works (GitHub Actions cron, etc.).
Each scheduled run opens a PR containing the new snapshot and diff for review;
the published dataset only changes when that PR is merged.

## Source registry

The authoritative Irish data sources the pipeline draws on, what each is good
for, the roadmap layer it feeds, and any licensing note. A new fetcher should
cite its source from this list and set `Source.confidence` accordingly (see
[`docs/methodology.md`](./methodology.md) for the confidence rubric).

Roadmap layers referenced below: **people** (officeholders, parties, terms),
**voting** (debates, divisions, legislative votes), **spending**
(procurement, contracts, purchase orders), **mandates** (statutory duties),
**elections** (results, constituencies).

| Source | URL | Good for | Feeds layer | Licence note |
| --- | --- | --- | --- | --- |
| Houses of the Oireachtas Open Data APIs | `api.oireachtas.ie` | Members, debates, divisions, questions, legislation — the primary record for the national people and voting layers. | people, voting, mandates | Published under the PSI (Re-use of Public Sector Information) framework; the PSI licence waives the need to seek permission to re-use. Attribute the Houses of the Oireachtas. `high` confidence. |
| KildareStreet.com | `kildarestreet.com` | Independent civic-tech tracker of Oireachtas activity (speeches, votes, written answers). Best used to **cross-check** the official API, not as the primary record. | voting, people (cross-check) | Independent project; check site terms before bulk re-use. Cite as corroboration — typically `medium` confidence. |
| data.gov.ie | `data.gov.ie` | Ireland's central open-data portal — 8,800+ datasets from ~100 publishers. A discovery layer pointing to authoritative datasets across all themes. | all (discovery) | Datasets are individually licensed; most are CC-BY-4.0 / PSI. Check each dataset's licence. Confidence depends on the underlying publisher. |
| Office of Government Procurement — eTenders open data | `etenders.gov.ie` | Public procurement and contract award notices, including awards above the EU/national thresholds (contracts > €25k). Primary record for the spending layer. | spending | Public-sector procurement data published for re-use under PSI terms. `high` confidence for award notices. |
| OpenGov.ie | `opengov.ie` | Departmental purchase orders and expenditure transparency data — granular spend below contract level. | spending | Government transparency publication; PSI re-use terms. `high` confidence. |
| Public Service Data Catalogue | `datacatalogue.gov.ie` | Catalogue of public-service datasets (the inventory, not the data) — used to discover which body holds what. | all (discovery) | Catalogue metadata; follow through to each dataset's own licence. |
| Electoral Commission (An Coimisiún Toghcháin) | `electoralcommission.ie` | Constituency boundaries, register information, referendum and electoral-event material. Authoritative for the elections layer. | elections, people | Statutory body; PSI re-use terms. `high` confidence. |
| TCD Irish elections data archive | Trinity College Dublin | Historical Irish election results and constituency data — long-run series for the elections layer and for back-filling officeholder histories. | elections | Academic archive; check archive terms and attribute TCD. Typically `medium`–`high` confidence depending on the dataset. |
| "Open Data in Ireland" GitHub list | `github.com/virtualarchitectures/Open-Data-in-Ireland` | A community-maintained index of Irish open-data sources — a starting point for finding new authoritative sources. | all (discovery) | A link list, not data; each linked source carries its own licence. Not cited directly in records. |

### Using the registry

- A fetcher under `scripts/fetchers/` should target one source from this list and
  record it as the `Source` on every record it produces.
- `Source.confidence` is set from the rubric in `docs/methodology.md`: primary
  authoritative APIs (Oireachtas, eTenders, OpenGov.ie, Electoral Commission) are
  `high`; independent trackers and encyclopaedic secondaries are `medium`.
- Discovery sources (`data.gov.ie`, `datacatalogue.gov.ie`, the GitHub list) are
  used to *find* datasets; the `Source` cited on a record should be the
  underlying authoritative dataset, not the catalogue entry.
- When adding a new source, append a row here and note its licence so re-use
  terms travel with the data.
