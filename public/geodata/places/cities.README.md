# `cities.geojson` — Top 50 Irish cities and towns by population

Context overlay providing reference Point features for orientation. Labels
let a user reading a transport project map see where the alignment passes
relative to settlements.

## Source

- **Provider**: OpenStreetMap, queried via the Overpass API. Population
  values stored in OSM `population=*` tags are sourced — for nearly all
  Republic-of-Ireland features — from **CSO Census 2022** (Central
  Statistics Office), as recorded in the per-feature `population:date`
  tag.
- **Overpass query**:
  ```overpassql
  [out:json][timeout:120];
  area["ISO3166-1"="IE"][admin_level=2]->.ie;
  ( node["place"~"^(city|town)$"]["population"](area.ie); );
  out;
  ```
- **Retrieved**: 2026-05-25.

## Licence

- Geometry + names: **ODbL 1.0** — `(c) OpenStreetMap contributors`.
- Population values: where derived from CSO Census 2022 (see
  `populationDate` on each feature), `(c) Central Statistics Office,
  licensed under CC-BY 4.0` — <https://www.cso.ie/en/copyrightnotice/>.
- The combined file inherits the more restrictive ODbL terms; the CSO
  CC-BY attribution must additionally be displayed when population values
  are surfaced in UI.

## Features (50)

Top 50 places (by `population`) returned by the Overpass query, sorted
descending. The list mixes `place=city` (Dublin, Cork, Galway,
Limerick, Waterford) with `place=town`, and includes large Dublin
suburbs (Tallaght, Blanchardstown, Clondalkin) tagged as `place=town` in
OSM. As of retrieval, the bottom of the list sits around ~10–12k
population.

Per-feature properties: `name`, `name_ga?` (Irish-language form),
`place`, `population` (integer), `populationDate?`, `wikidata?`,
`source`, `sourceLicence`.

## Processing

- Filtered to nodes with a parseable integer `population` tag.
- Sorted descending by population, top 50 retained.
- Coordinates rounded to **5 d.p.** (~1.1 m).
- No geometric simplification (Points only).

## Reproduction

Conversion script: `scripts/geodata/convert_cities.py` (uncommitted).
Dependencies: Python 3.
