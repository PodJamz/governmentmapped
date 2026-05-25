# Richer context overlays — integration plan

Adds four reusable national context layers to `ProjectSimulation` so a
transport simulation shows more than its own alignment line. Data
sourcing is complete; this doc covers wiring only.

## Files (all under 500 KB)

| Path | Size | Geometry | Features |
| --- | --- | --- | --- |
| `public/geodata/transport/rail-network.geojson` | 50 KB | (Multi)LineString | 3 (IÉ network, Luas Red, Luas Green) |
| `public/geodata/transport/motorways.geojson` | 33 KB | (Multi)LineString | 13 (M1–M50) |
| `public/geodata/places/cities.geojson` | 17 KB | Point | 50 top settlements |
| `public/geodata/places/counties.geojson` | 273 KB | MultiPolygon | 26 RoI counties |

All four from OpenStreetMap via Overpass (ODbL); city populations from
CSO Census 2022 (CC-BY 4.0). Per-file `.README.md` has queries, dates,
simplification.

## Loading pattern

Mirror the SAC/SPA pattern in `ProjectSimulation.tsx`. Lazy-fetch each
file on mount **only when the project opts in** via the new
`contextLayers` field:

```tsx
const wants = new Set(project.contextLayers ?? []);
useEffect(() => {
  if (wants.has('rail-network')) fetchGeoJson('/geodata/transport/rail-network.geojson').then(setRail);
  if (wants.has('motorways'))    fetchGeoJson('/geodata/transport/motorways.geojson').then(setMotorways);
  if (wants.has('cities'))       fetchGeoJson('/geodata/places/cities.geojson').then(setCities);
  if (wants.has('counties'))     fetchGeoJson('/geodata/places/counties.geojson').then(setCounties);
}, [project.id]);
```

## Suggested deck.gl config

| Layer | Class | Colour | Width | Notes |
| --- | --- | --- | --- | --- |
| `counties` | `GeoJsonLayer` | stroke `[140,140,140,140]`, no fill | 1 px | Bottom |
| `motorways` | `GeoJsonLayer` | `[80,80,80,200]` | 2 px | `TextLayer` on `ref` at zoom ≥ 8 |
| `rail-network` | `GeoJsonLayer` | IÉ `[60,90,140,220]`, Luas `[170,40,40,220]` | 1.5 px | colour-accessor on `operator` |
| `cities` | `ScatterplotLayer` + `TextLayer` | dot `[40,40,40,200]` | r = `sqrt(pop)/40` | label `name` at zoom ≥ 7 |

Alignment layers render on top in their existing colours.

## Schema addition

In `src/types/projects.ts`:

```ts
/** National context overlays to render behind this project's alignment. */
contextLayers?: Array<'rail-network' | 'motorways' | 'cities' | 'counties'>;
```

Defaults: Navan Rail / DART+ / MetroLink → `["rail-network","cities","counties"]`;
BusConnects → `["rail-network","cities"]`; M20 / Cork Light Rail → all four.

## Attribution

When any layer renders show `(c) OpenStreetMap contributors` (ODbL).
When city populations appear in tooltips, also credit `(c) CSO, CC-BY 4.0`.
