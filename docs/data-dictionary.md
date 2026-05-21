# Data dictionary

Reference for the accountability data model and the files that hold it. The
canonical type definitions are in
[`src/types/accountability.ts`](../src/types/accountability.ts); this document
must be kept in sync with that file. Integrity rules are enforced by
[`scripts/validate-accountability-data.mjs`](../scripts/validate-accountability-data.mjs),
run with `pnpm run data:validate`.

For *how* status and confidence are assigned, see
[`docs/methodology.md`](./methodology.md). For *how* data is refreshed, see
[`docs/ingestion-pipeline.md`](./ingestion-pipeline.md).

In the tables below, **Req.** marks whether a field is required (`yes`),
optional (`opt`), or nullable (`null` — the field is present but may be `null`).

---

## Part 1 — Types

### Enumerations

| Type | Values |
| --- | --- |
| `GovLevel` | `national`, `local-authority`, `eu`, `constitutional` |
| `ExternalIdSource` | `oireachtas`, `elections-ireland`, `gov-ie`, `european-parliament`, `local-authority` |
| `CommitmentStatus` | `promised`, `in-progress`, `delivered`, `partially-delivered`, `broken`, `abandoned`, `stalled` |
| `CommitmentOrigin` | `programme-for-government`, `manifesto`, `budget`, `ministerial-statement` |
| `PolicyArea` | `housing`, `health`, `mental-health`, `disability`, `children-and-youth`, `education`, `higher-education`, `climate-and-environment`, `energy`, `transport`, `justice-and-policing`, `migration`, `enterprise-and-employment`, `agriculture-and-marine`, `social-protection`, `finance-and-taxation`, `defence`, `rural-and-community`, `arts-culture-and-sport`, `foreign-affairs`, `public-service-reform` |

`GovLevel` is the tier of government a record belongs to. The `PolicyArea`
vocabulary is flat and department-aligned; per-value scope definitions are in
[`data/accountability/commitments.README.md`](../data/accountability/commitments.README.md).

### `Party`

A political party.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `id` | `string` | yes | Stable slug identifier. Must be unique across the party set. |
| `name` | `string` | yes | Full registered name. |
| `abbreviation` | `string` | yes | Common abbreviation, e.g. `"FF"`. |
| `colour` | `string` | yes | Brand colour as a 6-digit hex string, e.g. `"#66BB66"`. Validator enforces the `#RRGGBB` pattern. |
| `currentLeaderId` | `string` | opt | `Officeholder.id` of the current leader. If present, must resolve to an officeholder in the same set. |

### `Source`

A citation backing a fact-bearing record. Every fact-bearing record carries one
or more; the validator rejects an empty source list.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `url` | `string` | yes | Canonical URL of the source document. Must be non-empty. |
| `title` | `string` | yes | Human-readable title of the source. |
| `publisher` | `string` | yes | Publishing organisation, e.g. `"gov.ie"`. |
| `retrievedAt` | `string` | yes | ISO date (`YYYY-MM-DD`) the source was retrieved. Validator checks the format and that it parses as a date. |
| `confidence` | `'high' \| 'medium' \| 'low'` | yes | Weight to place on the source. See the rubric in [`methodology.md`](./methodology.md). |

### `Term`

A period during which a person held a particular role at a body.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `from` | `string` | yes | ISO date the term began. |
| `to` | `string \| null` | null | ISO date the term ended, or `null` if ongoing. |
| `role` | `string` | yes | Role held, e.g. `"Taoiseach"`, `"Minister for Finance"`. |
| `bodyId` | `string` | yes | Node id in `data/irish-public-sector.json`. Validator resolves it against the structural tree (plus the `la-*-members` ids for the local layer). |

### `ExternalIdSource` and `ExternalId`

`ExternalIdSource` (enum above) names a source system that issues its own
identifiers for people or bodies. `ExternalId` is one identity within one such
system:

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `source` | `ExternalIdSource` | yes | Which system issued the id. Must be one of the five valid sources. |
| `externalId` | `string` | yes | The identifier verbatim, as it appears in that system (not slugified). |
| `sourceUrl` | `string` | yes | Canonical URL of the record in that system. |

The pair `(source, externalId)` must be unique across all aliases — no external
id may be claimed by two entities.

### `EntityAlias`

Maps one canonical entity to every external identity and name spelling it is
known by. Produced and maintained by `scripts/reconcile-entities.mjs`.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `canonicalId` | `string` | yes | Stable canonical id. For officeholders this equals the `Officeholder.id` slug. Must resolve to an officeholder; must be unique across the alias set. |
| `externalIds` | `ExternalId[]` | yes | Every external-system identity. Must have at least one entry. |
| `knownNames` | `string[]` | yes | Every name spelling seen across sources (Irish/anglicised forms etc.), for fuzzy matching. Must have at least one non-empty entry. |

**Invariant:** `canonicalId` is stable and is **never reused**. Once assigned it
belongs to that entity permanently; if an entity is removed its id is retired,
never handed to another entity. This is what lets records from independent
sources reconcile reliably over time.

### `Officeholder`

An elected or appointed officeholder.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `id` | `string` | yes | Stable slug identifier (`firstname-lastname`). Also serves as the `EntityAlias.canonicalId`. Unique across the set. |
| `fullName` | `string` | yes | Full name. |
| `partyId` | `string \| null` | null | `Party.id`, or `null` for independents. If non-null, must resolve to a party. |
| `level` | `GovLevel` | yes | Tier of government. Must be a valid `GovLevel`. |
| `constituency` | `string` | opt | Electoral constituency or area. For local councillors this is the local electoral area (LEA). |
| `terms` | `Term[]` | yes | Roles held over time. Must have at least one term. |
| `sources` | `Source[]` | yes | Citations backing the record. Must have at least one. |
| `aliases` | `EntityAlias` | opt | Optional inline alias linkage. Normally undefined — the canonical alias table is the source of truth. Populated only when a caller wants external ids resolved in-place. |

Officeholders do **not** embed their external ids inline by default; external
ids live in a separate alias table so published officeholder records stay stable
when only upstream ids change.

### `Mandate`

A statutory or constitutional duty assigned to a body.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `id` | `string` | yes | Stable slug identifier. Unique across the set. |
| `bodyId` | `string` | yes | Node id in `data/irish-public-sector.json`. Must resolve against the structural tree. |
| `title` | `string` | yes | Short title of the duty. |
| `description` | `string` | yes | What the body is obliged to do. |
| `legislativeReferences` | `string[]` | opt | Legislation or constitutional articles establishing the mandate. If present, must be an array of non-empty strings. |
| `sources` | `Source[]` | yes | Citations backing the record. Must have at least one. |

### `Commitment`

A trackable government or party commitment.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `id` | `string` | yes | Stable slug identifier. Unique across the set. |
| `title` | `string` | yes | Short title of the commitment. |
| `description` | `string` | yes | What was promised. |
| `origin` | `CommitmentOrigin` | yes | Where the commitment originated. Must be a valid origin. |
| `status` | `CommitmentStatus` | yes | Current delivery state. Must be a valid status. See the evidentiary bar in [`methodology.md`](./methodology.md). |
| `partyId` | `string \| null` | null | Owning `Party.id`, or `null` if not party-specific. If non-null, must resolve to a party. |
| `responsibleBodyId` | `string \| null` | null | Body responsible for delivery (node id), or `null`. If non-null, must resolve in the structural tree. |
| `responsibleOfficeholderId` | `string \| null` | null | Responsible `Officeholder.id`, or `null`. If non-null, must resolve to an officeholder. |
| `mandateId` | `string \| null` | null | Related `Mandate.id`, or `null`. If non-null, must resolve to a mandate. |
| `evidence` | `Source[]` | yes | Citations and evidence backing the status. Must have at least one. |
| `firstStatedAt` | `string` | yes | ISO date the commitment was first stated. |
| `lastUpdatedAt` | `string` | yes | ISO date the record was last reviewed. |
| `policyArea` | `PolicyArea` | opt* | Controlled policy-area classification. Optional in the type for backward compatibility, but **required on every production commitment** — the validator enforces it on production and manifesto sets. |
| `expectedDeliveryBy` | `string \| null` | opt | ISO date the commitment is expected to be delivered by, or `null`. Used by the scorer's time-awareness rule. |
| `significance` | `'flagship' \| 'standard' \| 'minor'` | opt | Relative importance; weights the commitment in scoring. Absent defaults to `standard`. |
| `hasNumericTarget` | `boolean` | opt | Whether the commitment states a measurable numeric target. If absent it is derived in-memory by the scorer from the text. |
| `hasDeadline` | `boolean` | opt | Whether the commitment states a delivery deadline. If absent it is derived in-memory by the scorer. |

### `AccountabilityDataset`

Top-level aggregate of the raw accountability records: `{ parties: Party[],
officeholders: Officeholder[], mandates: Mandate[], commitments: Commitment[] }`.
A logical type; the data is stored in the separate JSON files described in Part 2.

### `ScoreContribution`

One commitment's contribution to an aggregate delivery score.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `commitmentId` | `string` | yes | The commitment this row accounts for. Must resolve to a known commitment. |
| `status` | `CommitmentStatus` | yes | Commitment status at scoring time. |
| `weight` | `number` | yes | Significance weight applied. Validator requires it to be positive. |
| `value` | `number` | yes | Status-derived delivery value in `[0,1]` (0 for an excluded `promised`). |
| `counted` | `boolean` | yes | True if the row counts toward `deliveryRate`; false if excluded (not yet due). |
| `note` | `string` | opt | Optional explanation, e.g. why the row was excluded. |

### `AccountabilityScore`

A versioned, deterministic delivery score for one entity. Produced by
`scripts/compute-scores.mjs`.

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `entityType` | `'party' \| 'officeholder' \| 'body' \| 'government'` | yes | Kind of entity scored. |
| `entityId` | `string` | yes | Id of the scored entity. Must resolve to a real entity of the declared type; for `government` it must be the literal `"government"`. |
| `dimension` | `'delivery'` | yes | Scoring dimension. This layer emits only `delivery`. |
| `deliveryRate` | `number` | yes | Weighted delivery value over due commitments, in `[0,1]`. |
| `onTrackRate` | `number` | yes | Share of not-yet-due `promised` commitments still on track, in `[0,1]`. |
| `coverage` | `number` | yes | Share of commitments backed by credible evidence, in `[0,1]`. |
| `commitmentCount` | `number` | yes | Total commitments attributed to the entity. Non-negative; must equal `breakdown.length`. |
| `methodologyVersion` | `string` | yes | Version of the scoring methodology used. |
| `asOf` | `string` | yes | ISO date the score was computed. |
| `breakdown` | `ScoreContribution[]` | yes | Per-commitment decomposition. Length must equal `commitmentCount`. |

### `ScoresDataset`

Top-level aggregate of computed scores, stored in `scores.json`:

| Field | Type | Req. | Meaning / integrity |
| --- | --- | --- | --- |
| `methodologyVersion` | `string` | yes | Methodology version for every score in the dataset. |
| `generatedAt` | `string` | yes | ISO date the scores were generated. |
| `scores` | `AccountabilityScore[]` | yes | Every computed score. |

---

## Part 2 — Files under `data/accountability/`

Two parallel tracks exist: small `*.sample.json` **fixtures** (illustrative,
always present) and the larger production `*.json` files (the real datasets,
treated as optional by the validator until published). The validator applies
**identical integrity rules** to both tracks.

| File | Holds | Shape | Validator rules |
| --- | --- | --- | --- |
| `parties.sample.json` | Illustrative party fixture. | `Party[]` | Required. Party rules: unique id, hex `colour`, `currentLeaderId` resolves. |
| `parties.json` | Production party dataset. | `Party[]` | Optional until published; same party rules. Resolver target for production officeholders/commitments. |
| `officeholders.sample.json` | Illustrative officeholder fixture. | `Officeholder[]` | Required. Officeholder rules: unique id, `partyId` resolves, valid `level`, ≥1 term, term dates ISO, `bodyId` in tree, ≥1 source. |
| `officeholders.json` | Production national officeholders. | `Officeholder[]` | Optional until published; same officeholder rules. |
| `officeholders-local.json` | Serving councillors of the 31 local authorities (2024 local elections). | Object: `{ _meta, officeholders: Officeholder[] }`. `_meta` carries coverage, caveats and `newPartiesReferenced`. | Optional. Each record: `level` must be `local-authority`; `partyId` resolves against `parties.json`; `bodyId` resolves against the tree **or** the `la-<id>-members` set; ≥1 term; ≥1 source. |
| `aliases.sample.json` | Illustrative alias fixture. | `EntityAlias[]` | Optional. Alias rules: `canonicalId` resolves to an officeholder and is unique; ≥1 `externalId` with valid `source`; `(source, externalId)` globally unique; ≥1 non-empty `knownName`. |
| `aliases.json` | Production alias / reconciliation table. | `EntityAlias[]` | Optional; same alias rules, resolved against production officeholders. |
| `mandates.sample.json` | Illustrative mandate fixture. | `Mandate[]` | Validated. Mandate rules: unique id, required `title`/`description`, `bodyId` in tree, `legislativeReferences` (if present) array of non-empty strings, ≥1 source. |
| `mandates.json` | Production mandates — statutory/constitutional duties per body. | `Mandate[]` | Optional until published; same mandate rules. |
| `commitments.sample.json` | Illustrative commitment fixture. | `Commitment[]` | Validated. Commitment rules: unique id, valid `origin`/`status`, references resolve, `policyArea` validated **if present**, ISO `firstStatedAt`/`lastUpdatedAt`, ≥1 `evidence` source. |
| `commitments.json` | Production Programme for Government 2025 commitments. | `Commitment[]` | Optional until published; same commitment rules **plus `policyArea` required**. `origin` always `programme-for-government`; `partyId` always `null`. |
| `commitments-manifesto.json` | GE2024 party manifesto commitments. | `Commitment[]` | Optional until published; commitment rules **plus `policyArea` required**. `origin` always `manifesto`; `partyId` is the owning party (never `null`); `status` always `promised`. |
| `scores.json` | Computed delivery scores. | `ScoresDataset` | Optional until generated. Score rules: valid `entityType`, `entityId` resolves, `dimension` must be `delivery`, rates in `[0,1]`, `breakdown.length === commitmentCount`, each `ScoreContribution` valid. |
| `snapshots/` | Dated, immutable ingestion snapshots and diffs (`YYYY-MM-DD/<source>.json`). | Per `docs/ingestion-pipeline.md`. | Not validated by the data validator; reviewed in PRs. |
| `commitments.README.md` | Doc: PfG commitment dataset + the `PolicyArea` scope table. | Markdown. | — |
| `commitments-manifesto.README.md` | Doc: GE2024 manifesto dataset + per-party coverage. | Markdown. | — |
| `mandates.README.md` | Doc: mandates dataset, coverage and commitment linkage. | Markdown. | — |
| `officeholders-local.README.md` | Doc: local-authority people layer, coverage and gaps. | Markdown. | — |
| `scoring-methodology.md` | Doc: the Delivery scoring methodology (`delivery-1.0.0`). | Markdown. | — |

The validator also reads `data/irish-public-sector.json` (the structural tree)
to resolve every `bodyId`. It exits non-zero with a per-error report if any rule
fails, and prints a per-dataset count summary on success.

### Reference-integrity graph (summary)

- `Officeholder.partyId` → `Party.id`
- `Officeholder.terms[].bodyId` → structural-tree node id (or `la-*-members`)
- `Party.currentLeaderId` → `Officeholder.id`
- `EntityAlias.canonicalId` → `Officeholder.id`
- `Mandate.bodyId` → structural-tree node id
- `Commitment.partyId` → `Party.id`
- `Commitment.responsibleBodyId` → structural-tree node id
- `Commitment.responsibleOfficeholderId` → `Officeholder.id`
- `Commitment.mandateId` → `Mandate.id`
- `AccountabilityScore.entityId` → `Party.id` / `Officeholder.id` / body node id / `"government"`
- `ScoreContribution.commitmentId` → `Commitment.id`
