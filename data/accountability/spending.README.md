# Spending & budget layer (`spending.json`)

Vote-level public expenditure that ties government duties and commitments to
money. Implements the `SpendingDataset` model in `src/types/accountability.ts`
(`BudgetVote`, `BudgetProgramme`, `BudgetSubhead`).

## Coverage

- **Fiscal year:** 2025 (the latest fully published Revised Estimates Volume;
  the 2026 Estimates volume is published alongside Budget 2026).
- **Votes:** 19 of the largest departmental Votes, covering Health, Social
  Protection, Education, Children, Housing, Further & Higher Education,
  Transport, Justice, An Garda Síochána, Agriculture, Defence, Environment,
  Foreign Affairs, Enterprise, Revenue, Rural & Community Development, Public
  Expenditure, the Department of the Taoiseach and the Office of the Minister
  for Finance.
- **Programmes:** programme-level breakdown for the largest Votes (Health,
  Social Protection, Housing) where the split is reliably published.
- **Subheads:** an illustrative subhead (State Pension Contributory) showing the
  Vote → Programme → Subhead structure.

Figures are gross allocations (estimates) rounded to the published presentation.
Outturn (actual spend) is omitted because the 2025 year is not yet closed; the
model carries an optional `outturn` field for when audited actuals are available.

## Sources

All figures cite the **Revised Estimates for Public Services 2025**, published by
the Department of Public Expenditure, NDP Delivery and Reform on gov.ie. The
fetcher targets the Public Expenditure Databank for future automated refreshes.

## Body links

Every record's `bodyId` resolves to a node in `data/irish-public-sector.json`.
Department-level Votes link to their `dept-*` node. Two Votes are administered by
agencies that have their own tree node, so they link there rather than to a
department: Vote 20 (An Garda Síochána) → `garda`, Vote 9 (Revenue
Commissioners) → `revenue`. No gaps: every modelled Vote maps to a real node.

## Accuracy

Curated by hand from official publications — no figures are invented. The
committed `spending.json` is the source of truth; `scripts/fetchers/public-expenditure.mjs`
is a skeleton for future automated ingestion. Run `pnpm run data:validate` to
check integrity.
