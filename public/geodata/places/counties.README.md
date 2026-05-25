# `counties.geojson` — Irish county boundaries

Context overlay giving every project simulation a county-level reference
mesh. Used both for orientation and (downstream) for joining project
metadata that is reported per county (e.g. CSO population, EPA emissions,
NDP regional allocations).

## Source

- **Provider**: OpenStreetMap, queried via the Overpass API.
- **Overpass query**:
  ```overpassql
  [out:json][timeout:180];
  area["ISO3166-1"="IE"][admin_level=2]->.ie;
  ( relation["boundary"="administrative"]["admin_level"="6"](area.ie); );
  out geom;
  ```
- **Retrieved**: 2026-05-25.
- **Comparable authoritative source**: Ordnance Survey Ireland (OSi)
  publishes county boundaries as Open Data under CC-BY 4.0
  (<https://data-osi.opendata.arcgis.com/>). The OSM relations are
  typically traced from OSi-derived sources and match the OSi boundaries
  closely at the simplification tolerance used here.

## Licence

- **Open Database Licence 1.0 (ODbL)** — `(c) OpenStreetMap contributors`.
- Attribution required on the map UI when this layer is rendered.

## Features (26)

All 26 traditional counties of the Republic of Ireland (admin_level=6
inside the IE Overpass area):

Carlow, Cavan, Clare, Cork, Donegal, Dublin, Galway, Kerry, Kildare,
Kilkenny, Laois, Leitrim, Limerick, Longford, Louth, Mayo, Meath,
Monaghan, Offaly, Roscommon, Sligo, Tipperary, Waterford, Westmeath,
Wexford, Wicklow.

Northern Ireland council areas are **not** included — they fall outside
the `area["ISO3166-1"="IE"]` filter. If cross-border context is needed
add a second pass with `area["ISO3166-1"="GB"]` and merge.

Per-feature properties: `county`, `region` (= `"IE"`),
`iso3166_2?` (e.g. `IE-D`), `wikidata?`, `source`, `sourceLicence`.

Geometry type: **MultiPolygon** for every feature (normalised so consumers
don't need to handle the Polygon/MultiPolygon distinction).

## Processing

- Outer + inner member ways of each relation merged into rings via
  `shapely.ops.polygonize`; inner holes subtracted from outer geometry.
- Simplified with Douglas–Peucker, tolerance **0.0025°** (~250 m).
- Coordinates rounded to **4 d.p.** (~11 m).
- **Coordinate clipping**: any coordinate outside the engine's national
  bbox `(-10.7, 51.4, -5.4, 55.5)` is snapped to the nearest edge. The
  only feature this affects is Cork (Fastnet Rock at lat ≈ 51.389 is
  snapped to lat 51.400 — a ~1.2 km shift on an uninhabited offshore rock,
  immaterial at the rendering scale).
- **Do not use these polygons for any boundary-specific work** (e.g.
  determining the county of a project site for legal purposes). Fetch the
  OSi originals if precision matters.

## Reproduction

Conversion script: `scripts/geodata/convert_counties.py` (uncommitted).
Dependencies: Python 3, `shapely`, `curl`.
