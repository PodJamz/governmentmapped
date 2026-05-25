# `rail-network.geojson` — Irish operational rail network

Context overlay for the project simulation engine. Shows the existing
operational rail network (Iarnród Éireann heavy rail + Luas trams) so that
transport project alignments (Navan Rail, MetroLink, DART+, etc.) can be
rendered against the rest of the network rather than as a single line in a
void.

## Source

- **Provider**: OpenStreetMap, queried via the Overpass API
  (<https://overpass-api.de/api/interpreter>).
- **Overpass query (heavy rail)**:
  ```overpassql
  [out:json][timeout:120];
  area["ISO3166-1"="IE"][admin_level=2]->.ie;
  ( way["railway"="rail"]["usage"!="industrial"]["service"!~"."](area.ie); );
  out geom;
  ```
- **Overpass query (Luas / tram)**:
  ```overpassql
  [out:json][timeout:120];
  area["ISO3166-1"="IE"][admin_level=2]->.ie;
  ( way["railway"="tram"](area.ie); );
  out geom;
  ```
- **Overpass `osm_base` timestamp**: 2026-05-24T23:54:59Z (heavy rail) /
  2026-05-24T23:57Z (tram).
- **Retrieved**: 2026-05-25.

## Licence

- **Open Database Licence 1.0 (ODbL)** — `(c) OpenStreetMap contributors`.
- Attribution and share-alike obligations apply when this layer is rendered
  or redistributed. The map UI must display the credit
  "(c) OpenStreetMap contributors" whenever this layer is visible.

## Features (3)

| name | operator | mode | description |
| --- | --- | --- | --- |
| Iarnród Éireann network | Iarnród Éireann | heavy_rail | All operational `railway=rail` ways in IE dissolved into a single multilinestring |
| Luas Red Line | Transdev (Luas) | tram | Tallaght / Saggart ↔ The Point |
| Luas Green Line | Transdev (Luas) | tram | Broombridge ↔ Brides Glen (Cross City extension merged in) |

Per-feature properties: `name`, `operator`, `mode`, `ref?`, `source`,
`sourceLicence`.

## Processing

- Dual-track / parallel geometry merged with `shapely.ops.linemerge`.
- Simplified with Douglas–Peucker, tolerance **0.0005°** (~50 m).
- Coordinates rounded to **5 d.p.** (~1.1 m at Irish latitudes).
- Filters: skipped `service=*` (yards / sidings / spurs),
  `usage=industrial|military`, `railway:preserved=yes`.
- Heavy rail is consolidated into one feature on purpose — OSM tags
  individual tracks / bridges / curves with distinct names ("Up Slow",
  "Boyne Viaduct", "Newcomen Curve", etc.) which would clutter the
  overview map. If a richer per-line breakdown is needed later, regroup
  by the `ref` tag.

## Reproduction

Conversion script: `scripts/geodata/convert_rail.py` (uncommitted; see
`docs/richer-overlays-plan.md`). Dependencies: Python 3, `shapely`,
`curl`.
