# Methodology & source-confidence framework

This document explains how the accountability layer turns the structural map of
the Irish government into an auditable accountability instrument. It is written
to be **reproducible by an outside reader**: anyone with the same source
documents should be able to assign the same `status`, the same `Source.confidence`,
and recompute the same scores.

It covers:

1. How commitment `status` values are assigned, and the evidentiary bar for each.
2. The `Source.confidence` rubric.
3. How the accountability score is computed (a summary that cross-links the
   authoritative [`data/accountability/scoring-methodology.md`](../data/accountability/scoring-methodology.md)).
4. The no-black-box / decomposability principle.
5. The corrections & disputes process.

The data model itself is documented field-by-field in
[`docs/data-dictionary.md`](./data-dictionary.md).

---

## 1. Commitment status — the evidentiary bar

Every `Commitment` carries a `status` of type `CommitmentStatus`. Status is a
**judgement about delivery**, and the project treats it as a claim that must be
defensible against cited evidence. A status is only valid if the commitment's
`evidence[]` array contains at least one `Source` that supports it.

The seven status values, and the bar each must clear:

| Status | Meaning | Evidentiary bar |
| --- | --- | --- |
| `promised` | Stated, not yet assessed against delivery. | The commitment text itself, cited to the originating document (Programme for Government, manifesto, budget, ministerial statement). No delivery evidence is required — and none should be implied. This is the correct status for every manifesto pledge until it is actively tracked. |
| `in-progress` | Concrete delivery work is under way but not complete. | Evidence of *action*: legislation published or progressing, funding allocated, a scheme opened, a contract awarded, a body stood up. A press release announcing an intention is **not** enough — there must be a verifiable step beyond restating the promise. |
| `stalled` | Work began but has visibly halted or slipped with no current activity. | Evidence that progress has stopped: a missed milestone, a paused scheme, an official acknowledgement of delay, or a long gap since the last `in-progress` evidence with a passed `expectedDeliveryBy`. |
| `partially-delivered` | Part of the commitment is verifiably done; part is not. | Evidence that a **distinct, measurable portion** is complete (e.g. a numeric target part-met) **and** evidence that the remainder is outstanding. Both halves must be cited. |
| `delivered` | The commitment is verifiably and fully met. | **The highest bar.** Evidence must show the *full* substance of the promise is done — for a commitment with a numeric target, the target must be met or exceeded; for a deadline, met on or before it. The evidence must be a primary or authoritative source (see the confidence rubric): an enacted Act, official statistics, a completed-project record, an audited outturn. A government claim of completion is itself only evidence of a claim — corroborate it. If any element is outstanding, use `partially-delivered`, not `delivered`. |
| `broken` | The commitment will not be met, or a deadline passed unmet. | **A high bar, symmetric with `delivered`.** Use only where evidence shows the promise cannot or will not be honoured as stated: a deadline has passed with the target unmet, the responsible body has confirmed it will not proceed, or a contrary measure has been enacted. Slow progress is `stalled`, not `broken`. Do not infer `broken` from political commentary alone — cite the missed target or the official reversal. |
| `abandoned` | The commitment has been formally dropped. | Evidence of an explicit decision to discontinue: a government statement, a revised programme that omits or reverses it, or a budget that defunds it. `abandoned` differs from `broken` in that the commitment was *withdrawn* rather than *failed*. |

Principles for assigning status:

- **Default to the weaker claim.** When evidence is ambiguous between two
  statuses, choose the one that asserts less (`in-progress` over `delivered`,
  `stalled` over `broken`). Over-claiming delivery and over-claiming failure are
  both accountability failures.
- **`delivered` and `broken` are the two consequential verdicts** and carry the
  strictest evidentiary bar. Neither may rest on a single low-confidence source.
- **Status is dated.** `lastUpdatedAt` records when the status was last
  reviewed; a status with stale evidence and a passed `expectedDeliveryBy` should
  be re-reviewed before it is trusted.
- **Manifesto commitments stay `promised`.** Manifesto pledges in
  `commitments-manifesto.json` are recorded as stated at publication, not assessed.
  Promoting one to another status requires delivery evidence and a review.

---

## 2. Source-confidence rubric

Every fact-bearing record carries one or more `Source` entries. Each `Source`
has a `confidence` field — `high`, `medium`, or `low` — that records how much
weight the claim it backs can bear. Confidence describes the **source**, not the
claim: a `high`-confidence source can still be cited for a tentative `in-progress`
status.

| Confidence | Use for | Examples |
| --- | --- | --- |
| `high` | Primary, authoritative, stable documents from the body with direct authority over the fact. Enacted legislation; official statistics; the Iris Oifigiúil; an Oireachtas record (debate, division, question); a returning officer's declared result; an audited financial outturn; a department's own published Programme for Government or manifesto PDF; the C&AG. Also: a credible established news outlet (e.g. RTÉ) used to corroborate an event of record. | Programme for Government PDF on gov.ie; `api.oireachtas.ie` division record; CSO statistics; an Act on the Irish Statute Book. |
| `medium` | Reliable secondary sources, or primary sources that are not perfectly stable or specific. Encyclopaedic summaries that themselves cite primary results (e.g. a Wikipedia election article); an official remit/landing page rather than the establishing instrument; a web document that may change without versioning. | The per-council 2024 election Wikipedia articles used for `officeholders-local.json`; a departmental "what we do" page cited for a mandate; Aontú's manifesto web page (no stable PDF). |
| `low` | Sources used only as a lead or weak corroboration, never as the sole basis for a consequential status. Single-outlet reporting without a primary record; opinion or commentary; social-media statements; unverified third-party trackers. | A blog post; an unsourced claim; a politician's tweet asserting completion. |

Rules:

- **A `low`-confidence source can never be the sole evidence for `delivered` or
  `broken`.** Those verdicts require at least one `high` (or, with care, `medium`)
  source.
- **`low` sources do not count toward `coverage`** (see §3). A commitment backed
  only by `low` evidence is treated as *uncovered* in the score.
- **Prefer the primary record.** If a news report describes a division, cite the
  Oireachtas division record itself and keep the news report as corroboration.
- **Record retrieval.** `Source.retrievedAt` is the date the source was last
  checked. Web pages change; the retrieval date tells a reader how current the
  citation is.
- **Upgrade over time.** Where a `medium` source was used for expedience (e.g.
  the local-councillor layer), a later depth pass should replace it with a `high`
  primary source and raise the confidence.

---

## 3. How the accountability score is computed

The scoring layer produces a **Delivery** score for parties, officeholders,
bodies and the government as a whole. The authoritative specification is
[`data/accountability/scoring-methodology.md`](../data/accountability/scoring-methodology.md)
(Delivery dimension at methodology version `delivery-2.0.0`). This section
summarises it; where the two documents differ, the scoring-methodology file
governs.

In brief:

- **Status → value.** Each commitment's status maps to a delivery value in
  `[0,1]`: `delivered` = 1.0, `partially-delivered` = 0.5, `in-progress` = 0.3,
  `stalled` = 0.1, `broken` = 0.0, `abandoned` = 0.0. `promised` is *excluded*
  from the delivery rate (see time-awareness below).
- **Significance weighting.** Each commitment is weighted by `significance`:
  `flagship` = 3, `standard` = 1, `minor` = 0.5. A missing significance defaults
  to `standard`.
- **Delivery rate.** `deliveryRate` is the weight-weighted mean of the delivery
  values of all *counted* (due) commitments:
  `Σ(value · weight) / Σ(weight)`.
- **Time-awareness.** A `promised` commitment that is not yet due is **not a
  failure**. It is excluded from `deliveryRate` and counted instead toward
  `onTrackRate` — the share of `promised` commitments still on track relative to
  their `expectedDeliveryBy` and the score's `asOf` date.
- **Coverage.** Every score reports `coverage`: the share of the entity's
  commitments backed by at least one `high`- or `medium`-confidence evidence
  source. `low`-confidence (or absent) evidence does not count. Coverage is
  reported **independently** so a high delivery rate built on thin evidence is
  visible.
- **Versioning.** `methodologyVersion` is stamped on the dataset and on every
  score. It is bumped whenever the status→value mapping, weights, time-awareness
  rule or coverage definition changes, so historical scores stay interpretable.
- **Outcome-aware adjustment (`delivery-2.0.0`).** Each Delivery score now
  surfaces a second rate, `outcomeAdjustedRate`, alongside the unchanged
  `deliveryRate`. `outcomeAdjustedRate` halves the value of `delivered` /
  `partially-delivered` commitments whose `outcomeStatus` is `outcome-unchanged`
  or `contested`, zeros the value when `outcomeStatus` is `outcome-worsened`,
  and leaves everything else unchanged. The gap between the two rates is the
  absorbed-reform signal: how much of delivery is "delivered on paper" vs
  "delivered and worked". `undefined` outcomeStatus is treated as
  "no adjustment", not as `outcome-unchanged` — missing outcome data is
  surfaced through `coverage`, never by penalising the score. Full rule and
  value table:
  [`data/accountability/scoring-methodology.md`](../data/accountability/scoring-methodology.md)
  section "Delivery 2.0.0 — outcome-aware adjustment".

The Delivery dimension is scored **on its own** and is never blended with other
dimensions into a single composite number.

---

## 4. No black box — decomposability

The scorer is a **deterministic rules function**, not a learned model. The same
inputs always produce the same outputs. This is a deliberate design constraint:
an accountability instrument that cannot be audited is not an accountability
instrument.

Concretely:

- Every `AccountabilityScore` carries a `breakdown[]` array — one
  `ScoreContribution` per commitment — recording the commitment id, its status at
  scoring time, the weight applied, the `[0,1]` value, whether it was `counted`,
  and an optional `note` (e.g. why a row was excluded). Any rate can be expanded
  back into the exact commitments, weights and values that produced it. The
  validator enforces `breakdown.length === commitmentCount`.
- No commitment-level data is hidden inside an aggregate.
- Every `status` traces to cited `evidence`; every `Source` carries a URL, a
  publisher, a retrieval date and a confidence. There is no unsourced fact in the
  dataset — the validator rejects any fact-bearing record with zero sources.
- The scoring rules are published in plain language and the data is in plain
  JSON. The whole pipeline can be re-run and re-verified by a third party.

---

## 5. Corrections & disputes process

The dataset will contain errors. The project treats a correctable, transparent
error as acceptable and an unaccountable one as not. If you believe a record is
wrong — a status, a source, a date, a linkage, an officeholder, a score — here is
how to get it fixed.

### What counts as a dispute

- A factual error (wrong name, wrong date, wrong constituency, broken citation).
- A status you believe the evidence does not support (e.g. `delivered` where you
  believe only `partially-delivered` is warranted).
- A missing or weak source, or a source that no longer resolves.
- A reference-integrity error (a commitment pointing at the wrong body or
  officeholder).
- A score you believe is wrong *given the methodology* (a methodology
  disagreement is a different conversation — see below).

### How to raise it

1. **Open a GitHub issue** on
   [github.com/PodJamz/governmentmapped](https://github.com/PodJamz/governmentmapped/issues).
   Include: the record id (e.g. `commitment-housing-targets`), the field you
   dispute, what you believe is correct, and **at least one citation** — ideally a
   primary, `high`-confidence source. A dispute without a source cannot be acted
   on, because the fix would itself be unsourced.
2. **Or open a pull request** directly editing the relevant file under
   `data/accountability/`, following the data standards in
   [`CONTRIBUTING.md`](../CONTRIBUTING.md). Every changed fact must carry a
   `Source`; run `pnpm run data:validate` before submitting.

### How it is handled

- A maintainer reviews the cited evidence against the rubric in §1 and §2.
- If the evidence supports the correction, the record is updated, its
  `lastUpdatedAt` is advanced, and the new or corrected `Source` is recorded so
  the change is itself auditable. If the correction affects a commitment that
  feeds the scores, `pnpm run data:scores` is re-run.
- If the evidence is insufficient or contradicts the claim, the maintainer
  responds on the issue explaining why, citing the evidence on file. The
  conversation stays public.
- Corrections never overwrite provenance silently. The ingestion pipeline's
  manual-override layer (see [`docs/ingestion-pipeline.md`](./ingestion-pipeline.md))
  ensures a human correction survives later automated fetches and carries its own
  rationale and source.

### Methodology disputes

If your disagreement is with the *rules* — the status→value mapping, the
significance weights, the evidentiary bar — rather than with a specific record,
say so explicitly in the issue. Methodology changes are versioned: an accepted
change bumps `methodologyVersion`, and historical scores remain interpretable
against the rules that produced them. Methodology is meant to be argued with in
the open.

### Good-faith expectation

Corrections are welcomed from anyone — journalists, researchers, the public, and
the officeholders described. The only requirement is evidence. The project's
credibility rests on being *correctable in public*, not on being right the first
time.
