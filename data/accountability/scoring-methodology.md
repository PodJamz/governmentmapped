# Accountability scoring methodology — Delivery dimension

Methodology version: **`delivery-1.0.0`**

This document describes the **Delivery** scoring dimension produced by
`scripts/compute-scores.mjs` and written to `data/accountability/scores.json`.

## No black box, fully decomposable

The scorer is a **deterministic rules function**, not a learned model. The same
inputs always produce the same outputs. Every `AccountabilityScore` carries a
`breakdown[]` array — one `ScoreContribution` per commitment — so any rate can be
expanded back into the exact commitments, weights and values that produced it.
No commitment-level data is hidden inside an aggregate.

The Delivery dimension is scored **on its own**. It is never blended with other
accountability dimensions into a single composite number.

## Status → delivery value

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

## Significance weighting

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

## Time-awareness

A `promised` commitment that is not yet due is **not a failure**. It is
**excluded** from `deliveryRate` (its `ScoreContribution` has `counted: false`)
and counted instead toward `onTrackRate`:

```
onTrackRate = (promised commitments still on track) / (all promised commitments)
```

A `promised` commitment is "on track" unless its `expectedDeliveryBy` date has
already passed relative to the score's `asOf` date. With no `expectedDeliveryBy`
it is treated as on track.

## Coverage

Every score carries a **coverage** figure — data completeness, never omitted.

```
coverage = (commitments backed by ≥1 high/medium-confidence evidence source)
           / (all of the entity's commitments)
```

Evidence sources with `confidence` of `low` (or absent) do not count toward
coverage. Coverage is reported independently of the delivery and on-track rates
so a high rate built on thin evidence is visible.

## Derived fields: numeric target and deadline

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

## Entities scored

One `AccountabilityScore` (`dimension: "delivery"`) is emitted per:

- **`government`** — all Programme for Government commitments, collectively.
- **`body`** — grouped by each PfG commitment's `responsibleBodyId`.
- **`officeholder`** — grouped by each PfG commitment's `responsibleOfficeholderId`.
- **`party`** — grouped by each GE2024 manifesto commitment's `partyId`.

## Versioning

`methodologyVersion` (`delivery-1.0.0`) is stamped on the dataset and on every
score. Bump it whenever the status→value mapping, the weights, the
time-awareness rule or the coverage definition change, so historical scores
remain interpretable against the rules that produced them.
