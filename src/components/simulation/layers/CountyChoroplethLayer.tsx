'use client';

/**
 * CountyChoroplethLayer — county-level special class provision heatmap.
 *
 * Takes a county polygons FeatureCollection (26 RoI counties from
 * /public/geodata/places/counties.geojson) and a county statistics
 * FeatureCollection (from /public/geodata/education/waiting-list-by-county.json)
 * and renders filled county polygons colour-coded by sanctionedClasses2024_25.
 *
 * County stats are joined to polygons by matching `properties.NAME_1` /
 * `properties.name` in the polygon layer to `properties.county` in the stats.
 */

import { useMemo } from 'react';
import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { PickingInfo } from 'deck.gl';
import type { GeoJSON } from 'geojson';

// ---------------------------------------------------------------------------
// DeckGL overlay helper
// ---------------------------------------------------------------------------

function DeckGLOverlay(props: MapboxOverlayProps & { interleaved?: boolean }) {
  const overlay = useControl<MapboxOverlay>(() => new MapboxOverlay(props));
  overlay.setProps(props);
  return null;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CountyStats {
  county: string;
  sanctionedClasses2024_25: number;
  newSanctionedClasses2024_25: number;
  yoyGrowthPct: number;
  estimatedChildrenInSpecialClasses: number;
  estimatedChildrenAwaitingPlacement: number | null;
  waitingListConfidence: string;
}

export interface CountyChoroplethLayerProps {
  /** County polygon FeatureCollection (26 RoI counties with real geometry). */
  countiesGeojson?: GeoJSON.FeatureCollection | null;
  /**
   * County statistics FeatureCollection — geometry may be null; joined to
   * polygons by county name.
   */
  countyStatsGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether the layer is visible. @default true */
  visible?: boolean;
  /** Called with deck.gl picking info on hover, or null when cursor leaves. */
  onHover?: (info: PickingInfo | null) => void;
}

// ---------------------------------------------------------------------------
// Colour scale — sequential blue-green for sanctioned class count
// ---------------------------------------------------------------------------

type RGBA = [number, number, number, number];

// Quantile breaks derived from NCSE 2024/25 county data (range: ~40–300+)
function choroplethColor(count: number): RGBA {
  if (count >= 300) return [8,  81, 156, 160]; // dark blue — high provision
  if (count >= 200) return [49, 130, 189, 140];
  if (count >= 150) return [107, 174, 214, 120];
  if (count >= 100) return [158, 202, 225, 100];
  if (count >= 60)  return [198, 219, 239, 80];
  return                    [222, 235, 247, 60]; // very light blue — low provision
}

// ---------------------------------------------------------------------------
// Merge helper — joins stats into polygon features by county name
// ---------------------------------------------------------------------------

function buildEnrichedFeatures(
  polygons: GeoJSON.FeatureCollection,
  statsMap: Map<string, CountyStats>
): GeoJSON.FeatureCollection {
  const features = polygons.features.map((feature) => {
    const props = (feature.properties ?? {}) as Record<string, unknown>;
    // counties.geojson uses NAME_1 (GADM convention); fall back to name/county.
    const rawName =
      (props['NAME_1'] as string | undefined) ??
      (props['name'] as string | undefined) ??
      (props['county'] as string | undefined) ??
      '';
    const normalized = rawName.toLowerCase().trim();
    const stats = statsMap.get(normalized);
    return {
      ...feature,
      properties: {
        ...props,
        _countyStats: stats ?? null,
      },
    };
  });
  return { type: 'FeatureCollection', features } as GeoJSON.FeatureCollection;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders a choropleth of sanctioned special-education class counts per county.
 *
 * Colour key (sequential blue — darker = more sanctioned classes):
 * - Deep blue:  300+
 * - Dark blue:  200–299
 * - Mid blue:   150–199
 * - Light blue: 100–149
 * - Very light: 60–99
 * - Near white: <60
 */
export function CountyChoroplethLayer({
  countiesGeojson,
  countyStatsGeojson,
  visible = true,
  onHover,
}: CountyChoroplethLayerProps) {
  // Build a lookup from lowercase county name → stats row
  const statsMap = useMemo<Map<string, CountyStats>>(() => {
    const m = new Map<string, CountyStats>();
    if (!countyStatsGeojson) return m;
    for (const feat of countyStatsGeojson.features) {
      const p = (feat.properties ?? {}) as Record<string, unknown>;
      const name = typeof p['county'] === 'string' ? p['county'].toLowerCase().trim() : '';
      if (name) {
        m.set(name, p as unknown as CountyStats);
      }
    }
    return m;
  }, [countyStatsGeojson]);

  // Merge stats into polygon features once per dataset change
  const enrichedGeojson = useMemo<GeoJSON.FeatureCollection | null>(() => {
    if (!countiesGeojson || statsMap.size === 0) return countiesGeojson ?? null;
    return buildEnrichedFeatures(countiesGeojson, statsMap);
  }, [countiesGeojson, statsMap]);

  if (!enrichedGeojson) return null;

  const handleHover = onHover
    ? (info: PickingInfo) => {
        onHover(info?.object ? info : null);
      }
    : undefined;

  const layer = new GeoJsonLayer({
    id: 'county-choropleth-layer',
    data: enrichedGeojson as GeoJSON.FeatureCollection,
    visible,
    pickable: true,
    autoHighlight: true,
    highlightColor: [255, 215, 0, 80],
    stroked: true,
    filled: true,
    extruded: false,
    getFillColor: (feature: GeoJSON.Feature) => {
      const p = (feature.properties ?? {}) as Record<string, unknown>;
      const stats = p['_countyStats'] as CountyStats | null;
      if (!stats) return [220, 220, 220, 40] as RGBA;
      return choroplethColor(stats.sanctionedClasses2024_25);
    },
    getLineColor: [100, 140, 180, 180] as RGBA,
    getLineWidth: 1,
    lineWidthUnits: 'pixels',
    lineWidthMinPixels: 1,
    onHover: handleHover,
  } as ConstructorParameters<typeof GeoJsonLayer>[0]);

  return <DeckGLOverlay layers={[layer]} />;
}
