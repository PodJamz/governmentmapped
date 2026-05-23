# AGENTS.md

Orientation for any AI agent or contributor picking up this repo. Read this first.

## What this is

A map of the Irish public sector with an accountability layer on top. The structural tree (`data/irish-public-sector.json`) names every body. The accountability layer adds **people, mandates, political commitments, voting records, public spending, and a decomposable scoring system**, surfaced at `/accountability` on the live site.

Live: <https://governmentmapped.vercel.app/>
Roadmap tracker: issue #19 in this repo.

## Quickstart commands

Use **pnpm**. `npm install` hits a pre-existing `@visx/*` peer-dep conflict; the repo ships `pnpm-lock.yaml`.

```sh
pnpm install --frozen-lockfile   # first time only, if node_modules absent
pnpm run lint                    # eslint
pnpm run build                   # Next.js static export to out/
pnpm run dev                     # local dev server

pnpm run data:validate           # validates every dataset under data/accountability/
pnpm run data:scores             # regenerates data/accountability/scores.json
pnpm run data:reconcile          # cross-source ID reconciliation demo
pnpm run data:fetch:members      # Oireachtas members fetcher
pnpm run data:fetch:divisions    # Oireachtas divisions fetcher
pnpm run data:fetch:spending     # public expenditure databank fetcher (skeleton)
pnpm run data:build:national     # rebuild officeholders.json from the API
pnpm run data:graph              # regenerate the structural tree
```

The gates an agent's work must clear before commit: `pnpm run lint`, `pnpm run build`, `pnpm run data:validate` — all green. If you change the scorer, also `pnpm run data:scores`.

## Architecture in 60 seconds

- `data/irish-public-sector.json` — structural tree of every body. Read-only spine.
- `data/accountability/*.json` — the accountability layer:
  - `parties.json`, `officeholders.json`, `officeholders-local.json`, `aliases.json` (people + IDs)
  - `mandates.json` (statutory duties per body)
  - `commitments.json` (Programme for Government), `commitments-manifesto.json` (party manifestos)
  - `divisions.json`, `member-votes.json`, `bills.json` (Oireachtas voting)
  - `spending.json` (vote-level expenditure)
  - `scores.json` (computed — do not hand-edit; rebuilt by `data:scores`)
- `src/types/accountability.ts` — the single source of truth for the data model. Extend additively; do not break existing types.
- `scripts/validate-accountability-data.mjs` — the validator. Every new dataset gets validated here.
- `scripts/compute-scores.mjs` — the deterministic scorer.
- `src/app/accountability/` — the UI. Every entity has its own prerendered route (`commitment/[id]`, `officeholder/[id]`, `body/[id]`, `party/[id]`, `mandate/[id]`, `division/[id]`, `bill/[id]`) so the data is a linkable web.
- `src/components/accountability/` — the UI components.
- `public/a11y/` — the ACCESS personalisation panel (`a11y-menu.js`, `a11y-menu.css`, `a11y-tokens.css`). Wired in via `src/components/AccessibilityPanel.tsx`.

## Non‑negotiables

These are repeatedly forgotten and matter every time:

1. **Every fact carries a `Source`.** No claim in the dataset without `{ url, title, publisher, retrievedAt, confidence }`. The validator rejects records with zero sources. Provenance is the whole point.
2. **The scorer is deterministic and decomposable — never a learned model.** Every score expands to the exact records that produced it via `breakdown[]`. ML is allowed only in the **suggestion** layer (document extraction, status-change candidates, entity matching), never as the scorer itself. See `docs/methodology.md` and `data/accountability/scoring-methodology.md`.
3. **Dimensions are never blended.** Delivery, Diligence, Mandate-fulfilment and Fiscal-stewardship are separate scores with separate metric fields. A single composite "accountability number" is a future stretch with published weights — never invented on the fly.
4. **Every score ships with a `coverage` figure.** No point estimate without its error bar. Fiscal-stewardship at coverage 0 is rendered honestly as "not yet verifiable", not as 0%.
5. **Time-aware.** A `promised` commitment that is not yet due is excluded from the Delivery rate (counted toward `onTrackRate`). Do not score a not-yet-due promise as a failure.
6. **Static export must succeed.** All entity routes use `generateStaticParams`. No server-only features. `pnpm run build` produces `out/` with every prerendered page. Static prerender of every content route is mandatory. Dynamic API routes for read-only LLM queries are allowed but must not gate content rendering.
   - `/ask` and `/api/ask` are auth-gated via Clerk. All other routes are public.
7. **Use pnpm, not npm.**
8. **Default branch for development is `claude/add-accountability-data-C56zI`.** Final changes go to `main` via PR.

## Conventions

- TypeScript everywhere; React 19 / Next.js 16 app router.
- Tailwind v4. Theme tokens are `--codex-*` (parchment/ink manuscript palette). Accessibility-widget tokens (`--8gi-amber`, `--bg`, `--card`, `--text`, …) are **bridged** onto `--codex-*` in `globals.css` so the panel inherits the theme.
- Comments are minimal — one short line where the *why* is non-obvious. Don't write multi-paragraph JSDoc, planning documents inside code files, or running commentary on the implementation.
- Type extensions are additive. Don't break existing fields. Optional fields are fine.
- IDs are stable, slugged, lowercase-with-dashes, and never reused.

## Strategic direction (read these next)

The conversation that shaped this repo identified two big directions beyond mapping. Both are scoped but not yet implemented.

- **`docs/systems-layer.md`** — from map to model. A typed-relationship edge layer on top of the existing nodes, system / process maps, leverage-point tagging (Donella Meadows' 12). The next major wave.
- **`docs/power-and-blockers.md`** — the Curley insight. Civil-service grades as first-class nodes, veto-power edges, `outcomeStatus` separate from delivery status (innovation theatre), reform half-life. Pairs naturally with the systems layer.
- **`docs/related-projects.md`** — 8GI Foundation projects, the disability/Ireland page on `8gi.org`, and the cross-project model decision still open.

## Where to look for what

| Question | File |
|---|---|
| What does a `Source` / `Commitment` / `Officeholder` look like? | `src/types/accountability.ts` |
| Is this body / commitment / score valid? | `scripts/validate-accountability-data.mjs` |
| How is the score calculated? | `scripts/compute-scores.mjs` + `data/accountability/scoring-methodology.md` |
| Where do data sources come from? | `docs/ingestion-pipeline.md` (Source registry section) |
| How do statuses get assigned? Disputes? | `docs/methodology.md` |
| Field-by-field type reference. | `docs/data-dictionary.md` |
| How to contribute / correct data. | `CONTRIBUTING.md` |
| The full roadmap. | Issue #19 on GitHub. |

## How to ship work

1. Branch is already `claude/add-accountability-data-C56zI`.
2. Run the three gates: `pnpm run lint`, `pnpm run build`, `pnpm run data:validate`. They must be green.
3. Commit with a real message. No emoji unless asked.
4. `git push origin claude/add-accountability-data-C56zI`.
5. Open a PR against `main`. Mark draft until reviewed. Merge with the `merge` (not squash) method to preserve the phased commit history.
