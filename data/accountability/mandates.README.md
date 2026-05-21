# Mandates dataset (`mandates.json`)

The mandates layer records the statutory or constitutional duties each
government body owns. Every `Mandate` carries `legislativeReferences` (the
establishing Act, statutory instrument or constitutional article) and at least
one `Source`. `bodyId` resolves to a node id in `data/irish-public-sector.json`.

`mandates.sample.json` remains a small illustrative fixture; `mandates.json` is
the production dataset validated by `scripts/validate-accountability-data.mjs`.

## Coverage

70 mandates across 53 distinct bodies. Every ministerial department node and
every state agency node in the structural tree has at least one mandate, plus
the constitutional bodies; larger bodies carry several.

- Constitutional / Oireachtas / courts: `taoiseach`, `tanaiste`,
  `cabinet-collective`, `dail`, `seanad`, `courts-sc`, `courts-co`, `courts-hc`.
- Ministerial departments (all 17): `dept-taoiseach`, `dept-foreign`,
  `dept-finance`, `dept-expenditure`, `dept-health`, `dept-justice`,
  `dept-education`, `dept-further`, `dept-enterprise`, `dept-transport`,
  `dept-housing`, `dept-environment`, `dept-agriculture`, `dept-social`,
  `dept-children`, `dept-defence`, `dept-rural`. Larger departments carry
  multiple mandates covering distinct statutory functions.
- State agencies / bodies under departments: `ntma`, `revenue`, `ogp`, `hse`,
  `hiqa`, `hpra`, `garda`, `ips`, `lpi`, `sec-exams`, `ncca`, `hei-authority`,
  `sfi`, `enterprise-ireland`, `ida`, `wrc`, `nta`, `irish-rail`, `lgma`,
  `housing-agency`, `epa`, `seai`, `teagasc`, `bord-bia`, `intreo`, `tusla`,
  `df`, `pobal`.

## Gaps and notes

- HSE sub-divisions (`hse-cho-*`, `hse-hg-*`) and Garda regional divisions
  (`garda-*`) are internal divisions, not separate statutory bodies; mandates
  sit at the parent `hse` / `garda` node.
- Oireachtas administrative nodes (`dail-clerk`, `dail-committees`,
  `dail-debates`, `seanad-clerk`, `seanad-panels`) and `superior-courts` are not
  given mandates; duties sit at the parent `dail` / `seanad` / court nodes.
- `departments` and `executive-cluster` are grouping nodes, not bodies.
- A few mandates rely on an official remit page rather than a named Act where
  the establishing instrument is an administrative order or where functions are
  being consolidated (`mandate-dept-foreign-overseas-development`,
  `mandate-pobal-programme-administration`,
  `mandate-dept-environment-energy-communications`); these carry `medium`
  confidence sources and note the consolidation where relevant.

## Commitment linkage

42 of the 66 production commitments in `commitments.json` have been linked to a
mandate via `mandateId` where the commitment clearly falls under a body's
statutory duty (e.g. social-housing commitments to the social housing mandate,
emissions targets to the climate policy mandate). The remaining 24 commitments
keep `mandateId: null` where no single mandate is a clear fit.
