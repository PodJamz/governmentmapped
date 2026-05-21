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
