# Geodata layer (`data/geodata/`)

Shared geographic data used by the project simulation engine (issues #76–#87).
Every file is **GeoJSON in WGS-84 (EPSG:4326 / CRS84, longitude-latitude order)**
and is constrained to Ireland's national extent (-10.7..-5.4 lon, 51.4..55.5
lat). All polygon files carry `properties.name` and `properties.designationRef`
on every feature; rail LineStrings carry `properties.name` plus alignment
metadata.

This layer is **data-only**. UI overlays (Leaflet / MapLibre) live elsewhere —
see issues #77+ for the visual layers that mount this data.

## Files

### `ireland-sac.geojson` — Special Areas of Conservation

- **Source**: National Parks and Wildlife Service (NPWS), *SAC_ITM_2026_01* shapefile.
- **Source URL**: <https://www.npws.ie/sites/default/files/files/SAC_ITM_2026_01.zip>
- **Index page**: <https://www.npws.ie/maps-and-data/designated-site-data/download-boundary-data>
- **NPWS update date**: 03 March 2026
- **Retrieved**: 24 May 2026
- **Licence**: Creative Commons Attribution 4.0 International (CC-BY 4.0) per the NPWS Open Data Policy at <https://www.npws.ie/maps-and-data/open-data-policy>.
- **Attribution**: "Contains data licensed under CC-BY 4.0 from the National Parks and Wildlife Service, Department of Housing, Local Government and Heritage."
- **Features**: 423 SAC polygons (Polygon / MultiPolygon).
- **Per-feature properties**: `name`, `designation` (= `"SAC"`), `designationRef` (NPWS site code, e.g. `002268`), `designatedBy` (= `"NPWS"`), `county`, `areaHa`, `version`, `sourceUrl` (canonical NPWS site page).

### `ireland-spa.geojson` — Special Protection Areas

- **Source**: NPWS, *SPA_ITM_2026_02* shapefile.
- **Source URL**: <https://www.npws.ie/sites/default/files/files/SPA_ITM_2026_02.zip>
- **NPWS update date**: 03 March 2026
- **Retrieved**: 24 May 2026
- **Licence**: CC-BY 4.0 (NPWS Open Data Policy).
- **Features**: 199 SPA polygons.
- **Per-feature properties**: same shape as SAC, with `designation` = `"SPA"`.

### `ireland-nha.geojson` — Natural Heritage Areas

- **Source**: NPWS, *NHA_ITM_2019_06* shapefile.
- **Source URL**: <https://www.npws.ie/sites/default/files/files/NHA_ITM_2019_06(2).zip>
- **NPWS update date**: 28 June 2019 (the NHA dataset has not been republished since; this is the current authoritative file as of retrieval).
- **Retrieved**: 24 May 2026
- **Licence**: CC-BY 4.0 (NPWS Open Data Policy).
- **Features**: 171 NHA polygons.
- **Per-feature properties**: same shape as SAC/SPA, with `designation` = `"NHA"`.
- **Note**: This file covers designated (statutory) NHAs only. The much larger *proposed* NHA (pNHA) dataset (~630 sites, 20 MB shapefile, last updated November 2015) is intentionally **not** included here — including it would push the file well over the 5 MB ceiling and the pNHA layer is historically unstable. A separate `ireland-pnha.geojson` can be added later if a downstream consumer needs it.

### `rail/dublin-navan-1958.geojson` — Historic Dublin–Navan railway line

- **Source**: OpenStreetMap, ways tagged `railway=abandoned` with `name="MGWR Navan Line"`, queried via the Overpass API.
- **Overpass query**: ways within bbox `(53.35,-6.85,53.72,-6.35)` with `railway` in {`disused`,`abandoned`,`razed`,`dismantled`}, filtered to `name="MGWR Navan Line"`. 24 separate way segments stitched into a single LineString by greedy nearest-endpoint chaining (snap tolerance 1 km to bridge tracing gaps).
- **Retrieved**: 24 May 2026 (Overpass timestamp `2026-05-24T15:56:00Z`).
- **Licence**: Open Database Licence 1.0 (ODbL) — `(c) OpenStreetMap contributors`. **Attribution and share-alike obligations apply** when this layer is rendered or redistributed.
- **Features**: 1 LineString, 217 points, running approximately Clonsilla → Dunboyne → Drumree → Dunshaughlin → Kilmessan → Navan.
- **Per-feature properties**: `name`, `lineCode` (`MGWR Navan Line`), `status` (`abandoned`), `operatorHistorical`, `passengerClosureYear` (1958), `trackLiftedYear` (1963), `source`, `sourceLicence`.
- **Caveats**:
  - The 1958 closure refers to the withdrawal of regular *passenger* services. Track was physically lifted in 1963; a freight stub survived on a fragment until 2001 (see `data/projects/navan-rail.json` history).
  - Underlying OSM ways are traced from a mix of National Library of Scotland historic maps and Bing aerial imagery. Geometric accuracy is acceptable for orientation but should not be used for engineering decisions.
  - The line continued north of Navan as the GNR Oldcastle/Kells branch and east as the GNR Drogheda–Navan branch; those segments are excluded so this file represents only the Dublin–Navan corridor the 2026 EPR is being compared against.

### `rail/navan-rail-epr-2026.geojson` — 2026 Emerging Preferred Route (derived)

- **Status**: **DERIVED FALLBACK** — NTA and Iarnród Éireann have not published an official GeoJSON / shapefile / KML for the Emerging Preferred Route at retrieval time. This file is a coarse approximation only.
- **Derivation**: straight-line LineString through the five `served: true` waypoints in `data/projects/navan-rail.json` (alignment `alignment-2026-epr`), ordered M3 Parkway → Dunshaughlin → Kilmessan → Navan Central → Navan North.
- **Underlying source**: NTA press release "Plans for new Navan railway published" (20 May 2026) — <https://www.nationaltransport.ie/news/plans-for-new-navan-railway-published/> — and the matching Iarnród Éireann project page <https://www.irishrail.ie/en-ie/about-us/iarnrod-eireann-projects-and-investments/navan-railway-line/nspc1-epr>.
- **Retrieved**: 24 May 2026
- **Licence**: Citation-only. The lat/lon values are coordinates of public landmarks (existing stations or town centres) drawn from the published press materials; there is no proprietary alignment data redistributed here.
- **Features**: 1 LineString, 5 points.
- **Per-feature properties**: `name`, `alignmentId`, `status` (`proposed`), `operator`, `publishedOn`, `totalLengthKm` (34), `derivation` (clear flag that this is a fallback), `waypoints[]` (full station metadata), `source`, `sourceLicence`.
- **Caveats**:
  - This is **not** the actual surveyed centreline. Bends, tunnels (e.g. the ~600 m proposed tunnel section near Navan identified by OSM as "Future Dublin to Navan Rail Line"), and any alignment offset from the historic corridor are **not** represented.
  - Replace this file when NTA / Iarnród Éireann publish the official Phase 1 alignment GeoJSON (expected at the end of the public consultation on 3 July 2026 or shortly thereafter).

## Coordinate reference system

All files are **WGS-84 (EPSG:4326)**, with coordinates in `[longitude, latitude]`
order per the GeoJSON 2008 spec / RFC 7946. The NPWS source shapefiles are
published in Irish Transverse Mercator (EPSG:2157); they were reprojected with
PROJ 9 (`pyproj`).

## Simplification

NPWS polygons were simplified with the Douglas–Peucker algorithm at a 50-metre
tolerance in ITM coordinates **before** reprojection, and coordinates were
rounded to 5 decimal places (≈1.1 m at Irish latitudes). This brings each file
well under 5 MB while preserving boundaries at the scale needed for a national
overview map. **Do not use these polygons for site-level boundary work** —
fetch the originals from NPWS at the URLs above.

Features whose simplified bounding box fell outside Ireland's national extent
(10 SACs, all marine / offshore sites e.g. parts of Lough Foyle, Bristol's
Northern Approaches, Hatton Bank) were dropped during conversion so that every
file in this directory satisfies the engine's Ireland bounding-box invariant.

## Reproduction

The conversion scripts used to generate these files live in `/tmp/npws/` of
the harness session that produced PR #75's companion data; they are not
committed because they depend on `pyshp` + `pyproj` which are not project
dependencies. To regenerate:

1. Download the three NPWS shapefile ZIPs from the URLs above; unzip.
2. Reproject ITM → WGS84 (`pyproj` `EPSG:2157` → `EPSG:4326`).
3. Simplify rings with Douglas–Peucker, tolerance 50 m, in ITM CRS.
4. Drop features whose bbox is outside `(-10.7,51.4,-5.4,55.5)`.
5. Emit FeatureCollection with `properties.name` and `properties.designationRef`
   on every feature.

For the historic rail line: Overpass query as documented above; greedy
endpoint stitching on the `name="MGWR Navan Line"` ways.

For the EPR fallback: read waypoints from `data/projects/navan-rail.json`
and join the `served: true` points in order.

## Validation invariants

The engine (issues #77+) assumes the following invariants on every file in
this directory; the conversion scripts enforce them and any change to these
files should re-check them:

| Invariant | How to check |
| --- | --- |
| Valid GeoJSON FeatureCollection | `jq '.type' file.geojson` returns `"FeatureCollection"` |
| Every feature has `properties.name` (non-empty string) | `jq '[.features[].properties.name] \| all(. != null and . != "")' file.geojson` |
| Designated-site files carry `properties.designationRef` | `jq '[.features[].properties.designationRef] \| all(. != null)' file.geojson` |
| Every coordinate inside the Ireland bbox | see `validate.py` in the PR description |
| File size ≤ 5 MB | `ls -l` |
