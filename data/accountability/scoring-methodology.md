# Accountability scoring methodology

Methodology version: **`accountability-2.0.0`**

This document describes the accountability scoring dimensions produced by
`scripts/compute-scores.mjs` and written to `data/accountability/scores.json`.

There are four dimensions: **Delivery**, **Diligence**, **Mandate-fulfilment**
and **Fiscal-stewardship**. Each is computed and reported **on its own**. They
are never blended into a single composite number.

## No black box, fully decomposable

Every scorer is a **deterministic rules function**, not a learned model. The
same inputs always produce the same outputs, and the output order is stable.
Every `AccountabilityScore` carries a `breakdown[]` array — one row per
underlying record — so any rate can be expanded back into the exact records,
weights and values that produced it. No record-level data is hidden inside an
aggregate.

Every score also carries a **`coverage`** figure — data completeness — and it is
never omitted. Coverage is reported independently of the headline rate so a high
rate built on thin data is always visible.

---

## Delivery dimension

Weighted commitment delivery for an entity. Unchanged from methodology version
`delivery-1.0.0`.

### Status → delivery value

Each commitment's `CommitmentStatus` maps to a delivery value in `[0,1]`:

| Status                | Value |
| --------------------- | ----- |
| `delivered`           | 1.0   |
| `partially-delivered` | 0.5   |
| `in-progress`         | 0.3   |
| `stalled`             | 0.1   |
| `broken`              | 0.0   |
| `abandoned`           | 0.0   |
| `promised`            | excluded — see Time-awareness |

### Significance weighting

Each commitment is weighted by its `significance` field:

| Significance | Weight |
| ------------ | ------ |
| `flagship`   | 3      |
| `standard`   | 1      |
| `minor`      | 0.5    |

If `significance` is absent, the commitment defaults to **`standard`** (weight 1).

`deliveryRate` is the weight-weighted mean of the delivery values of all
**counted** (due) commitments:

```
deliveryRate = Σ(value · weight) / Σ(weight)   over counted commitments
```

### Time-awareness

A `promised` commitment that is not yet due is **not a failure**. It is
**excluded** from `deliveryRate` (its `ScoreContribution` has `counted: false`)
and counted instead toward `onTrackRate`:

```
onTrackRate = (promised commitments still on track) / (all promised commitments)
```

A `promised` commitment is "on track" unless its `expectedDeliveryBy` date has
already passed relative to the score's `asOf` date. With no `expectedDeliveryBy`
it is treated as on track.

### Delivery coverage

```
coverage = (commitments backed by ≥1 high/medium-confidence evidence source)
           / (all of the entity's commitments)
```

Evidence sources with `confidence` of `low` (or absent) do not count.

### Derived fields: numeric target and deadline

`hasNumericTarget` and `hasDeadline` are used for downstream analysis. When a
commitment file does not set them they are derived in-memory from the
commitment text (the committed JSON is not modified):

- **`hasNumericTarget`** — true when the title/description contains a number
  followed by a unit keyword (`homes`, `units`, `beds`, `jobs`, `MW`, `staff`,
  …), a percentage, a monetary figure (`€`/`$`/`£`), or a bare 3+ digit number.
- **`hasDeadline`** — true when `expectedDeliveryBy` is set, or the text mentions
  a target year/quarter (`by 2030`, `by the end of 2027`, `Q3`, `mid-2026`) or a
  relative window (`within 5 years`).

These are simple, transparent heuristics; they do not feed the delivery rate.

### Delivery entities scored

One `AccountabilityScore` (`dimension: "delivery"`) is emitted per:

- **`government`** — all Programme for Government commitments, collectively.
- **`body`** — grouped by each PfG commitment's `responsibleBodyId`.
- **`officeholder`** — grouped by each PfG commitment's `responsibleOfficeholderId`.
- **`party`** — grouped by each GE2024 manifesto commitment's `partyId`.

---

## Diligence dimension

Per **officeholder** parliamentary participation. Measures how reliably an
officeholder turns up to recorded votes (divisions).

### Inputs

`divisions.json` (every recorded division) joined to `member-votes.json` (one
row per officeholder per division they were present for). Absence is represented
by the **lack of a member-vote row**, not by an explicit record.

### Term scoping

A division counts toward an officeholder only if its `date` falls within one of
the officeholder's `terms` (`from`/`to` window, an open `to` meaning still in
office). An officeholder is never penalised for divisions held before they took
office or after they left.

### Participation value

For each in-term division, the officeholder's vote is one of `ta`, `nil`,
`staon` or `absent`. A vote of `ta`/`nil`/`staon` is **participation** (value 1);
`absent` (no member-vote row) is value 0.

```
participationRate = (divisions voted in: ta/nil/staon)
                     / (divisions held during the officeholder's term)
```

Every in-term division is `counted`; the score decomposes by division in
`breakdown[]` (a `DivisionContribution` per division).

### Diligence coverage

```
coverage = (term divisions with a member-vote row of any kind)
           / (all term divisions)
```

With the current data every member-vote row is a present vote, so coverage
equals `participationRate`; the field is kept distinct so that if upstream ever
records explicit `absent` rows, coverage and participation diverge correctly.

### Diligence entities scored

One score (`dimension: "diligence"`) per officeholder who had at least one
in-term division. Officeholders whose terms cover no division are not scored.

---

## Mandate-fulfilment dimension

Per **body**: how well the commitments linked to that body's statutory mandates
are being delivered.

### Inputs and join

`commitments.json` → `mandateId` → `mandates.json` → `bodyId`. Only PfG
commitments that carry a non-null `mandateId` resolving to a known mandate are
included. The body of the score is the mandate's `bodyId`, which may differ from
the commitment's `responsibleBodyId`.

### Fulfilment value

`fulfilmentRate` **reuses the Delivery status→value mapping and significance
weights** exactly (see Delivery above), applied only to the body's
mandate-linked commitments:

```
fulfilmentRate = Σ(value · weight) / Σ(weight)   over counted mandate-linked commitments
```

`promised` commitments are excluded from the rate (`counted: false`), consistent
with the Delivery dimension.

### Mandate-fulfilment coverage

```
coverage = (mandate-linked commitments backed by ≥1 high/medium-confidence source)
           / (all of the body's mandate-linked commitments)
```

`mandateCount` reports how many distinct mandates of the body have at least one
linked commitment behind the score.

### Mandate-fulfilment entities scored

One score (`dimension: "mandate-fulfilment"`) per body that has at least one
mandate-linked commitment.

---

## Fiscal-stewardship dimension

Per **body**: how closely actual spend tracks the budget that was allocated.

### Inputs

`spending.json` budget votes (`{ votes, programmes, subheads }`). Each
`BudgetVote` carries a `grossAllocation` (always present) and, once a fiscal year
closes, an `outturn` (actual spend — usually **absent**). Scores decompose by
budget vote (`BudgetContribution` per vote).

### Variance → stewardship value

For a vote with a published `outturn`:

```
variance = |grossAllocation − outturn| / grossAllocation
value    = max(0, 1 − variance / 0.20)
```

A vote spent exactly to allocation scores 1.0; a vote 20% or more off allocation
(over or under) scores 0.0; in between the value falls linearly. The 20%
tolerance band is the single tunable parameter of this dimension.

`stewardshipRate` is the **allocation-weighted** mean of the values of votes that
have an outturn, so larger votes dominate the body's score:

```
stewardshipRate = Σ(value · allocation) / Σ(allocation)   over votes with an outturn
```

### Honest handling of missing outturn

Most votes have **no `outturn` yet**. Outturn is **never fabricated**. A vote
with no published outturn is `counted: false`, contributes `value: 0`, carries
`variance: null` / `outturn: null`, and is excluded from `stewardshipRate`.
Instead it lowers coverage, so a body whose budget is mostly unverifiable shows a
low coverage rather than a misleadingly confident rate.

### Fiscal-stewardship coverage

Coverage is the **allocation share** of the body's budget that is backed by a
published outturn:

```
coverage = Σ(allocation of votes with an outturn) / Σ(allocation of all votes)
```

`outturnVoteCount` reports how many of the body's votes have an outturn. With the
current data no outturn is published, so every fiscal-stewardship score has
`coverage: 0`, `stewardshipRate: 0` and `outturnVoteCount: 0` — an honest
"not yet verifiable" signal, not a zero-performance verdict.

### Fiscal-stewardship entities scored

One score (`dimension: "fiscal-stewardship"`) per body that has at least one
budget vote in `spending.json`.

---

## Score shape

`AccountabilityScore` is a discriminated union on `dimension`. Every member
shares a common envelope (`entityType`, `entityId`, `coverage`,
`methodologyVersion`, `asOf`); each dimension then adds its own metric fields and
its own typed `breakdown[]`:

- `delivery` — `deliveryRate`, `onTrackRate`, `commitmentCount`, `ScoreContribution[]`
- `diligence` — `participationRate`, `divisionCount`, `votedCount`, `DivisionContribution[]`
- `mandate-fulfilment` — `fulfilmentRate`, `mandateCount`, `commitmentCount`, `ScoreContribution[]`
- `fiscal-stewardship` — `stewardshipRate`, `voteCount`, `outturnVoteCount`, `BudgetContribution[]`

The `delivery` member is byte-compatible with methodology version
`delivery-1.0.0`, so existing Delivery scores and their consumers are unaffected.

## Versioning

`methodologyVersion` (`accountability-2.0.0`) is stamped on the dataset and on
every score. Bump it whenever any dimension's status/variance/participation
mapping, weights, scoping rule or coverage definition changes, so historical
scores remain interpretable against the rules that produced them.
