# Fiscal claims layer (`claims.json`)

`claims.json` turns every quantified figure a party (or the Programme for
Government) put forward into a structured record. It is the data behind the
`/accountability/claim/[id]/` entity pages and the `/accountability/fiscal-model/`
interactive page.

Each record matches the `Claim` type in `src/types/accountability.ts`.

## Coverage

- **85 claims** across the 8 GE2024 major-party manifestos (10 each) plus 5
  Programme-for-Government 2025 headline figures.
- Every claim with a manifesto-stated unit count (homes, nurses, Garda
  recruits, hospital beds, etc.) carries that count in the `unit` /
  `unitCount` fields.
- Every claim's fiscal figure is tagged with a `confidence` value so the
  fiscal-model page can render stated and derived figures distinctly.

## Confidence tiers

| `confidence` | Meaning |
| --- | --- |
| `stated` | The euro figure is published verbatim in the manifesto, PfG, or an authoritative costing reference. |
| `estimated-from-unit` | We multiplied a stated unit count by a stated or industry-standard unit cost. The `derivedUnitCostEuros` field records the unit cost we used so the derivation is reproducible. |
| `unstated` | The promise was made but no figure was given. `amountEuros` is left unset; the claim still appears in the model but is flagged so coverage stays honest. |

## Unit-cost assumptions

Where a claim is `estimated-from-unit`, the per-unit cost we used is recorded
explicitly on the claim. The defaults are:

| Unit | Per-unit cost (€) | Rationale |
| --- | --- | --- |
| Home (mixed tenure) | 100,000 state contribution | Help-to-Buy / FHS / AHB averaged across tenure mix. |
| Public/social home | 300,000 all-in state cost | Department of Housing AHB+LA build cost. |
| Garda recruit | 90,000/yr | Garda training + first-year salary + uplift. |
| Nurse / midwife | 65,000/yr | HSE Band 5–6 mid-point all-in. |
| Hospital consultant | 260,000/yr | Public-only consultant contract mid-point. |
| Hospital bed | 500,000/yr | Capital + first-year running, IHF reference figure. |
| Childcare place (public) | 15,000/yr | Per-child full state subsidy in a fully public model. |

These are deliberately blunt. They are not predictions of what something
*would* cost a particular government; they are a transparent translation of a
unit pledge into a euro figure so cross-party totals can be compared on the
same footing. Real costings depend on tenure mix, phasing, capital vs current
split and dozens of other factors the fiscal-model page does not try to
predict.

## Baselines

The dataset header carries `baselines.totalGrossExpenditure` and
`baselines.totalTaxRevenue` for the baseline fiscal year (2025), sourced from
Budget 2025 and the Revised Estimates Volume 2025. The fiscal-model page uses
these as the reference line for "what fits inside the existing envelope".

- 2025 gross voted expenditure: **€105.4bn** (current + capital)
- 2025 Exchequer tax revenue: **€105.7bn**

## Joins

- `partyId` resolves to `parties.json` (or is `null` for PfG claims).
- `commitmentId` resolves to `commitments.json` or
  `commitments-manifesto.json` when the claim underwrites an existing
  commitment record (it is `null` for orphan figures).
- `policyArea` uses the same controlled vocabulary as commitments — see
  `commitments.README.md`.

## What this layer does NOT model

- **Behavioural/dynamic effects.** A wealth tax with a stated yield of
  €700m/yr is recorded as +€700m/yr revenue. We do not attempt to model
  capital flight, base erosion, or labour-supply changes — that is a separate
  layer of analysis that should be wired up explicitly, not buried in a
  manifesto translation.
- **Coalition arithmetic.** The fiscal-model page lets you toggle parties
  on/off and sums their claims, but the claims themselves are recorded as
  each party put them forward. Where two parties make overlapping claims
  (e.g. SF's 300k homes overlaps with its 125k public homes), the `note`
  field flags it; the page surfaces both with the overlap warning.
- **Phasing.** Where a claim is `spend-annual` we record the steady-state
  annual figure; ramp-in is not modelled. `spend-cumulative` records a total
  across `startYear`→`endYear` for one-off / programme-total figures.

## Sources

Every claim cites at least one source — the manifesto PDF or PfG document
that stated the promise. Estimated-from-unit claims additionally cite the
authoritative reference for the unit cost where it was an external figure
(e.g. Revenue Ready Reckoner for tax measures).

## Updates 2026-05-23

Cross-checked every `confidence: "estimated-from-unit"` claim against the
original GE2024 manifesto PDFs (or the Programme for Government 2025 PDF for
null-party claims). Where a verbatim figure or commitment was located, the
claim was upgraded to `confidence: "stated"` and the source set was extended
with a page-anchored citation. Where related text was found but did not
match the recorded figure verbatim, the claim remained as
`estimated-from-unit` and a `verificationNotes` field was added to capture
the gap. The numeric values (`amountEurosPerYear`, `derivedUnitCostEuros`,
`unitCount`) were not modified by this run.

Counts for this run:

- Estimated-from-unit claims processed: 74
- Upgraded to `stated`: 64
- Kept as `estimated-from-unit` with `verificationNotes`: 9
- Fully unverifiable in the source PDF: 1

A full per-claim breakdown is in
[`manifesto-verification-report.md`](./manifesto-verification-report.md).
