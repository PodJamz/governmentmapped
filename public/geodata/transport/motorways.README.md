# `motorways.geojson` — Irish motorway network

Context overlay for the project simulation engine. Shows the existing
operational motorway network (all M-prefix roads in the Republic of
Ireland) so road projects (M20 Cork–Limerick, etc.) can be contrasted
against the existing strategic road network.

## Source

- **Provider**: OpenStreetMap, queried via the Overpass API.
- **Overpass query**:
  ```overpassql
  [out:json][timeout:120];
  area["ISO3166-1"="IE"][admin_level=2]->.ie;
  ( way["highway"="motorway"](area.ie); );
  out geom;
  ```
- **Overpass `osm_base` timestamp**: 2026-05-24T23:57Z.
- **Retrieved**: 2026-05-25.

## Licence

- **Open Database Licence 1.0 (ODbL)** — `(c) OpenStreetMap contributors`.
- Attribution required on the map UI when this layer is rendered.

## Features (13)

All 13 currently-operational M-roads in the Republic of Ireland:

| ref | canonical name |
| --- | --- |
| M1 | M1 Dublin – Belfast (Border) |
| M2 | M2 Dublin – Ashbourne / Slane |
| M3 | M3 Dublin – Kells |
| M4 | M4 Dublin – Mullingar |
| M6 | M6 Kinnegad – Galway |
| M7 | M7 Dublin – Limerick |
| M8 | M8 Portlaoise – Cork |
| M9 | M9 Naas – Waterford |
| M11 | M11 Dublin – Wexford |
| M17 | M17 Galway – Tuam |
| M18 | M18 Galway – Limerick (Gort) |
| M20 | M20 Limerick – Patrickswell |
| M50 | M50 Dublin C-Ring |

Per-feature properties: `ref`, `name`, `highway` (= `"motorway"`),
`source`, `sourceLicence`.

## Processing

- Ways grouped by their `ref` tag (first value if `;`-separated).
- Dual-carriageway parallel geometry merged via `shapely.ops.linemerge`.
- Simplified with Douglas–Peucker, tolerance **0.0008°** (~80 m).
- Coordinates rounded to **5 d.p.**
- Slip-roads (`highway=motorway_link`) intentionally excluded so each
  M-road is a single clean line.

## Reproduction

Conversion script: `scripts/geodata/convert_motorways.py` (uncommitted).
Dependencies: Python 3, `shapely`, `curl`.
