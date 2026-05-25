# Education datasets — Special Education simulation

Source data backing the GovernmentMapped Special Education map (school dots + county heatmap).

Retrieved **2026-05-25**.

## Files

| File | Features | What it is |
| --- | --- | --- |
| `schools-primary.geojson` | 3,207 | Every recognised primary school in the Republic of Ireland, including 145 Special Schools. Point geometry (WGS84, 5-dp). |
| `schools-postprimary.geojson` | 720 | Every recognised post-primary school. Point geometry (WGS84, 5-dp). |
| `waiting-list-by-county.json` | 26 | Per-county aggregate of sanctioned special classes, new classes added 2024/25, YoY growth, estimated children in classes, plus an explicit `null` for waiting list with a confidence flag. No geometry — join on `county`. |

## Per-feature properties

### `schools-primary.geojson` / `schools-postprimary.geojson`

| Property | Type | Source |
| --- | --- | --- |
| `rollNumber` | string | DoE School Roll (e.g. `00359V`) |
| `name` | string | DoE official name |
| `address` | string | Concatenation of DoE address lines 1–4 |
| `county` | string | DoE county field |
| `ethos` | string \| null | DoE `School_Ethos` (Catholic / Multi-Denominational / Church of Ireland / Inter-Denominational / etc.) |
| `enrolment` | integer \| null | DoE latest enrolment count (school-year 2025/26 snapshot, layer published Feb 2026) |
| `deisStatus` | `"DEIS"` \| `"non-DEIS"` \| null | DoE `DEIS (Yes/No)` flag. **Limitation: the Schools Map layer does not expose DEIS Band 1 vs Band 2 — only Yes/No.** Bands require joining the separate gov.ie DEIS schools list which is published as PDF only. |
| `specialClassCount` | integer \| null | Count of NCSE-sanctioned special classes in 2024/25 list. `null` for Special Schools (whole-school SEN provision — per-class count not meaningful). `0` for mainstream schools not on the NCSE list. |
| `specialSchoolFlag` | boolean | `true` if school is on the NCSE list of Special Schools OR DoE School_Type = "Special School". |
| `schoolType` (post-primary only) | string | DoE `Post-Primary School Type` — Secondary / Community / Comprehensive / Community College / Vocational |

### `waiting-list-by-county.json`

| Property | Type | Notes |
| --- | --- | --- |
| `county` | string | Irish county name (matches `county` field on school features) |
| `sanctionedClasses2024_25` | integer | NCSE active special class count for 2024/25 (high confidence) |
| `sanctionedClasses2023_24` | integer | NCSE active special class count for 2023/24 |
| `newSanctionedClasses2024_25` | integer | Difference (24/25 − 23/24). Net new classes including any that were closed. |
| `yoyGrowthPct` | number | Year-on-year growth, 1 dp |
| `estimatedChildrenInSpecialClasses` | integer | **Estimate.** Active classes × 6.5 (national mean derived from NCSE 25/26 aggregate enrolment of 15,230 primary + 6,323 post-primary pupils across 3,336 classes ≈ 6.46 per class). Per-county pupil counts are not published. |
| `estimatedChildrenAwaitingPlacement` | `null` | **Always null.** Per-county waiting-list figures are not published — see "Confidence and gaps" below. |
| `historicalClassCounts` | object | Six-year time series 2019/20 → 2024/25 |
| `confidence` | `"high"` | Refers to `sanctionedClasses*` figures (direct from NCSE) |
| `estimateConfidence` | `"medium"` | Refers to `estimatedChildrenInSpecialClasses` (national-mean approximation) |
| `waitingListConfidence` | `"low"` | Refers to `estimatedChildrenAwaitingPlacement` — see caveat |
| `sources` | object | URLs and method notes for each derived field |

## Sources, publishers, and licences

### 1. School locations and attributes (primary + post-primary)

- **Source:** `Schools_Map_WFL1` ArcGIS Feature Service hosted by the Department of Education Statistics Unit
- **REST endpoint:** `https://services-eu1.arcgis.com/9HteQxumPOXiqlpG/arcgis/rest/services/Schools_Map_WFL1/FeatureServer/0`
- **Discoverable via:** [Education Statistics Hub](https://education-statistics-doeirl.hub.arcgis.com/)
- **Publisher:** `statistics_unit_DOE` (Department of Education, Statistics Unit)
- **ArcGIS item access:** `public`
- **Licence:** No explicit licence string in the item metadata. Treated under the Re-use of Public Sector Information Regulations 2018 (S.I. 484/2018) default open re-use terms (equivalent to CC-BY-4.0 with attribution to the Department of Education). If a stricter licence is later asserted by the publisher, this file must be revisited.
- **Layer count at download:** 3,938 schools (3,067 primary + 721 post-primary + 150 special)
- **Coordinate system fetched:** EPSG:4326 (WGS84) via `outSR=4326` query parameter
- **Retrieved:** 2026-05-25

### 2. NCSE special classes (per-school counts for join)

- **Source:** [Special Classes in Mainstream schools 2024-25](https://opendata.ncse.ie/dataset/special-classes-in-mainstream-schools-2024-2025)
- **Direct CSV:** `https://opendata.ncse.ie/dataset/24b6f06e-ecb6-4c23-9cd0-ed60eb12a7f9/resource/f7f051af-099c-4997-b332-6754cac1eb50/download/mainstream-special-classes-24-25.csv`
- **Publisher:** National Council for Special Education (NCSE)
- **Licence:** Creative Commons Attribution 4.0 International (explicitly declared on dataset page)
- **Records:** 3,342 special classes across 1,633 mainstream schools
- **Last updated by NCSE:** 1 December 2024
- **Retrieved:** 2026-05-25

### 3. NCSE Special Schools list (for `specialSchoolFlag` cross-check)

- **Source:** [List of Special Schools supported by the NCSE (August 2024)](https://opendata.ncse.ie/dataset/a-list-of-the-special-schools-supported-by-the-national-council-for-special-education)
- **Direct CSV:** `https://opendata.ncse.ie/dataset/9efb8b40-da18-49c1-be26-667d50f246eb/resource/1f544432-4cd5-400c-9a4e-36525e96eea3/download/special-schools-supported-by-the-ncse-august-2024.csv`
- **Publisher:** NCSE
- **Licence:** CC-BY-4.0
- **Records:** 124 special schools (DoE Schools Map carries 150 — discrepancy reflects different snapshot dates and inclusion criteria; both used as evidence of `specialSchoolFlag`)
- **Retrieved:** 2026-05-25

### 4. NCSE active special classes by county

- **Source:** [Number of Active Special Classes by County 2019/20 – 2024/25](https://opendata.ncse.ie/dataset/number-of-active-special-classes-by-county-2019-20-2024-25)
- **Direct XLSX:** `https://opendata.ncse.ie/dataset/2caf3b85-c96f-43d5-a712-8987582a8f63/resource/99b6e7af-54b2-42af-8fa9-68691f4ce979/download/number-of-active-special-classes-by-county-2019_20___2024_25.xlsx`
- **Publisher:** NCSE
- **Licence:** CC-BY-4.0
- **Records:** 26 counties × 6 years
- **National total 2024/25:** 3,336 classes
- **Retrieved:** 2026-05-25

### 5. NCSE national pupil counts (used for per-class mean derivation only)

- **Special class pupils 2025/26:** `https://opendata.ncse.ie/dataset/30cec4fd-d600-4362-8a4a-c16bf42cc826/resource/ce23093f-0940-4f88-817d-0198e58072e4/download/pupils_specialclasses_by_gender_2526.csv` (15,230 primary + 6,323 post-primary)
- **Special school pupils 2025/26:** `https://opendata.ncse.ie/dataset/7bc37d95-e6d0-450c-a774-502d47afa0fd/resource/2d504494-faa7-4f5a-b743-c8b12cc65e34/download/pupils_in_special_schools_grouped_by_gender_25_26_2026-02-05t11_32_35.5305815z.csv` (8,952 pupils)
- **Publisher:** NCSE
- **Licence:** CC-BY-4.0
- **Used only to derive the national mean 6.5 pupils-per-class** that underpins `estimatedChildrenInSpecialClasses`.
- **Retrieved:** 2026-05-25

## Confidence and gaps

### What we have at HIGH confidence
- Every recognised mainstream school in Ireland with WGS84 coordinates (DoE Statistics Unit ArcGIS layer)
- NCSE-sanctioned special class count per school (from the official NCSE list published Dec 2024)
- Active special class counts per county 2019/20 → 2024/25 (NCSE annual XLSX)

### What is a MEDIUM-confidence estimate
- `estimatedChildrenInSpecialClasses` per county — derived by applying the national mean ratio (6.5 pupils per class) to each county's class count. NCSE does not publish per-county pupil counts in special classes.

### What we DELIBERATELY left null (LOW confidence — no source exists)
- **`estimatedChildrenAwaitingPlacement` per county.** This is the headline "waiting list" figure but it is **not centrally collected or published**:
  - Minister Helen McEntee confirmed in Dáil PQ (1 April 2025) that the Department of Education does not hold waiting-list data; it relies on NCSE for operational forward-planning, which holds it confidentially.
  - PQ source via KildareStreet: https://www.kildarestreet.com/wrans/?id=2025-04-01a.392 and https://www.kildarestreet.com/wrans/?id=2025-02-05a.1471
  - AsIAm "Same Chance Report 2025" reports that 1-in-4 parents of autistic children say they don't have a school place — but the survey is national, not per-county, so cannot be projected geographically without inventing data.
  - Inclusion Ireland publishes case studies, not county figures.
  - Per the project's "no invented data" rule, we set this field to `null` everywhere with `waitingListConfidence: "low"` rather than fabricate.

### What the Schools Map layer does NOT expose (and we did not source separately)
- **DEIS Band 1 vs Band 2.** Layer only carries a Yes/No DEIS flag. The DoE publishes the banded list only as a PDF (`gov.ie/en/department-of-education/policy-information/deis-delivering-equality-of-opportunity-in-schools/`). A follow-up PR can parse that PDF and back-fill `deisStatus`.
- **Special class type breakdown per school** (ASD / ASD Early Intervention / Mild GLD / etc.). The raw NCSE CSV carries this — only the count was rolled up. Easy follow-up if needed.
- **Per-school SET hours / SNA allocations.** Available on NCSE Open Data (`opendata.ncse.ie`) but out of scope for the dot-map view.

## Re-running

To regenerate, the four NCSE CSVs/XLSX above plus two ArcGIS REST batches (`resultOffset=0` and `resultOffset=2000` against the `Schools_Map_WFL1/0` query endpoint with `outSR=4326&f=geojson&where=1%3D1&outFields=*`) can be re-pulled and re-joined with the Python script kept in the commit history.

## Attribution string for the UI

> School locations: Department of Education Statistics Unit, via Education Statistics ArcGIS Hub. Special class data: National Council for Special Education (CC-BY-4.0). Retrieved May 2026.
