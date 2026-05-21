# Contributing

Thanks for helping improve this project — a manuscript-inspired atlas of Irish
public sector bodies, with an accountability layer that tracks government duties,
officeholders and political commitments.

## Getting set up

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm lint       # eslint
pnpm build      # static export to out/
```

The project is Next.js 16 / React 19 / TypeScript. See [`README.md`](./README.md)
for the stack and deployment notes.

## General guidelines

- Keep pull requests focused; one logical change per PR.
- Run `pnpm lint` before submitting. Run `pnpm build` if you touched anything the
  build depends on.
- Match the existing style. Don't reformat unrelated code.
- Don't commit secrets, large binaries, or generated artifacts (`out/`,
  `node_modules/`).

---

## Contributing or correcting accountability data

The accountability layer lives in `data/accountability/` and is defined by the
types in [`src/types/accountability.ts`](./src/types/accountability.ts). Before
editing it, read:

- [`docs/data-dictionary.md`](./docs/data-dictionary.md) — every type and file,
  field by field.
- [`docs/methodology.md`](./docs/methodology.md) — how `status` and
  `Source.confidence` are assigned, and the corrections process.
- The per-dataset `*.README.md` files in `data/accountability/`.

### Data standards

**Every fact needs a `Source`.** This is the core rule. Any fact-bearing record
— a `Party`, `Officeholder`, `Mandate`, `Commitment` — must carry at least one
`Source` (commitments use the `evidence` field). A `Source` records a URL, a
title, a publisher, an ISO `retrievedAt` date, and a `confidence` of `high`,
`medium` or `low`. The validator rejects any record with an empty source list.

- Prefer **primary, `high`-confidence** sources (legislation, official
  statistics, Oireachtas records, returning-officer results, the originating
  Programme for Government / manifesto document).
- A consequential `status` — `delivered` or `broken` — can never rest on a single
  `low`-confidence source. See the evidentiary bar in
  [`docs/methodology.md`](./docs/methodology.md).
- When you correct a fact, add or update the `Source` that justifies the new
  value and advance the record's `lastUpdatedAt` (commitments) where applicable.
- Use the controlled vocabularies as defined in the types: `CommitmentStatus`,
  `CommitmentOrigin`, `PolicyArea`, `GovLevel`, `ExternalIdSource`. Do not invent
  new values — propose them in an issue first.

### The canonical-ID stability rule

Slug ids (`Party.id`, `Officeholder.id`, `Mandate.id`, `Commitment.id`, and the
`EntityAlias.canonicalId`) are **stable and never reused**. Once an id is
assigned to an entity it belongs to that entity permanently. If an entity is
removed, its id is retired — never handed to a different entity. This is what
lets records from independent sources reconcile reliably over time, and what
makes snapshot diffs in the ingestion pipeline meaningful.

- Never rename an existing id to "fix" it; if an id is genuinely wrong, retire it
  and add a new record.
- New officeholder ids follow the `firstname-lastname` slug convention.

### Validate before you submit

Run the data validator and make sure it passes:

```bash
pnpm run data:validate
```

This checks every accountability dataset against the model: required fields,
controlled-vocabulary values, ISO dates, source presence, unique ids, and
reference integrity (every `bodyId`, `partyId`, `mandateId`,
`responsibleOfficeholderId`, `canonicalId`, `commitmentId` must resolve). It
exits non-zero with a per-error report if anything fails. A PR that fails the
validator will not be merged.

If you changed a commitment that feeds the scores, also re-run:

```bash
pnpm run data:scores
```

(If `node_modules` is missing, run `pnpm install --frozen-lockfile` first.)

### Review expectation

Accountability data changes are reviewed against the cited evidence, not taken
on trust:

- A maintainer checks each new or changed fact against its `Source` and the
  confidence rubric. A correction without a citation cannot be merged, because
  the fix would itself be unsourced.
- Status changes (especially to `delivered` or `broken`) get extra scrutiny —
  the evidence must clear the bar in [`docs/methodology.md`](./docs/methodology.md).
- Discussion stays public on the issue or PR. If a correction is declined, the
  maintainer explains why, citing the evidence on file.
- Automated fetches never silently overwrite a human correction — manual
  overrides carry their own rationale and `Source` (see
  [`docs/ingestion-pipeline.md`](./docs/ingestion-pipeline.md)).

### Raising a correction without editing files

If you can't open a pull request, open a GitHub issue describing the record id,
the field, what you believe is correct, and **at least one citation**. See the
corrections & disputes process in [`docs/methodology.md`](./docs/methodology.md).

The project's credibility rests on being correctable in public. Corrections are
welcomed from everyone — the only requirement is evidence.
