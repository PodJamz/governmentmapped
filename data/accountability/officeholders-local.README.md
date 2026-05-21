# officeholders-local.json — local-authority people layer

Currently serving councillors of the 31 Irish local authorities, elected at the
2024 Irish local elections (polling day **2024-06-07**). Each record is an
`Officeholder` (`src/types/accountability.ts`) with `level: "local-authority"`,
`constituency` set to the local electoral area (LEA), and one `Term` for the
councillor role.

The file is a single object: `_meta` (coverage + caveats) and `officeholders`
(the array of `Officeholder` records). A per-LA `coverage` map lives in
`_meta.coverage`.

## Coverage

948 councillors recorded across all 31 local authorities.

- **Complete (30 LAs):** Carlow, Cavan, Clare, Cork City, Cork County, Donegal,
  Dublin City, Dún Laoghaire–Rathdown, Fingal, Galway City, Galway County,
  Kerry, Kildare, Kilkenny, Laois, Leitrim, Limerick, Longford, Louth, Mayo,
  Meath, Monaghan, Offaly, Roscommon, Sligo, Tipperary, Waterford, Westmeath,
  Wexford, Wicklow.
- **Partial (1 LA):** South Dublin — 39 of 40 seats. Cllr Paddy Holohan was
  elected in both Tallaght Central and Tallaght South and chose Tallaght South;
  the co-option that filled the vacated Tallaght Central seat (reported as Dean
  Donnelly) is not yet confirmed against a primary source and is omitted. A
  future pass should verify and add it.
- **Not-yet-done:** none.

The full per-LA breakdown (status, councillor count, source URL, notes) is in
`_meta.coverage` in the JSON.

## Sources

Primary source for every record: the per-council Wikipedia "2024 \<council\>
election" article, which lists every elected member by LEA with party. These
articles are sourced from official RTÉ/returning-officer results. Confidence is
set to `medium` (encyclopaedic secondary source). A future depth pass should
upgrade to each council's own membership page or ElectionsIreland and raise
confidence to `high`, and capture post-2024 co-options/resignations.

## Known gaps / reviewer notes

1. **`bodyId` gap.** `Term.bodyId` uses ids of the form `la-<laId>-members`
   (e.g. `la-carlow-members`). These match the runtime graph produced by
   `src/data/elected-layers.ts` (`mergeElectedLayers` →
   `buildLocalAuthoritiesSubtree`), but they are **not** present in the static
   `data/irish-public-sector.json`. `scripts/validate-accountability-data.mjs`
   currently resolves `bodyId` against the static tree only, so validation of
   this file must either run against the merged tree, or the validator's body-id
   set must be extended with the `la-*` ids from `elected-layers.ts`. No nodes
   were added to `irish-public-sector.json` per the task constraints.

2. **New party ids.** Records reference party ids not yet in
   `parties.sample.json`: `green-party`, `social-democrats`,
   `people-before-profit`, `solidarity`, `aontu`, `independent-ireland`,
   `independents-4-change`, `redress-100`, `kerry-independent-alliance`,
   `wexford-independent-alliance`, `workers-and-unemployed-action`,
   `republican-sinn-fein`, `right-to-change`, `national-party`,
   `irish-freedom-party`. Suggested `name`/`abbreviation`/`colour` values are in
   `_meta.newPartiesReferenced`. The officeholder validator rejects unknown
   `partyId`, so the parent must extend the parties dataset before validating
   this file (independents correctly use `partyId: null`).

3. **Duplicate names.** Edenderry LEA (Offaly) elected two distinct councillors
   both named "Claire Murray" (one Fianna Fáil, one Sinn Féin); both are present
   with distinct slug ids.
