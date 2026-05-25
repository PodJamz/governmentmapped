'use client';

/**
 * ContextLayers — national context overlays for the simulation map.
 *
 * Renders four lazily-loaded context layers beneath the project alignment:
 *   - County boundaries (faint gray outline polygons)
 *   - Major motorways (dark gray lines)
 *   - Irish rail network (IÉ blue / Luas red lines)
 *   - Cities & towns (dot sized by population)
 *
 * Data: © OpenStreetMap contributors (ODbL 1.0).
 * City populations: © CSO Census 2022 (CC-BY 4.0).
 * Both attributions must be visible in the UI whenever these layers render.
 *
 * Each layer is independently toggled via the `show*` props.
 * All layers are pickable and forward hover events via `onHover`.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer, PickingInfo } from 'deck.gl';
import type { GeoJSON } from 'geojson';

// ---------------------------------------------------------------------------
// DeckGL overlay helper (reuses the same pattern as BiodiversityLayer)
// ---------------------------------------------------------------------------

function DeckGLOverlay(props: MapboxOverlayProps & { interleaved?: boolean }) {
  const overlay = useControl<MapboxOverlay>(() => new MapboxOverlay(props));
  overlay.setProps(props);
  return null;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ContextLayersProps {
  /** IÉ heavy rail + Luas network — MultiLineString FeatureCollection. */
  railGeojson?: GeoJSON.FeatureCollection | null;
  /** Major motorways — LineString FeatureCollection. */
  motorwaysGeojson?: GeoJSON.FeatureCollection | null;
  /** Top 50 cities/towns by population — Point FeatureCollection. */
  citiesGeojson?: GeoJSON.FeatureCollection | null;
  /** 26 RoI county polygons — MultiPolygon FeatureCollection. */
  countiesGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether to render the rail network layer. @default true */
  showRail?: boolean;
  /** Whether to render the motorways layer. @default true */
  showMotorways?: boolean;
  /** Whether to render the cities layer. @default true */
  showCities?: boolean;
  /** Whether to render the county boundaries layer. @default true */
  showCounties?: boolean;
  /** Called with deck.gl picking info on hover, or null when cursor leaves. */
  onHover?: (info: PickingInfo | null) => void;
}

// ---------------------------------------------------------------------------
// Rail colour accessor — IÉ blue vs Luas red, keyed on `operator` property.
// ---------------------------------------------------------------------------

const IE_BLUE:  [number, number, number, number] = [60,  90,  140, 220];
const LUAS_RED: [number, number, number, number] = [170, 40,  40,  220];

function getRailColor(feature: GeoJSON.Feature): [number, number, number, number] {
  const op = (feature.properties as Record<string, unknown> | null)?.['operator'] as string | undefined;
  return op?.includes('Luas') ? LUAS_RED : IE_BLUE;
}

// ---------------------------------------------------------------------------
// City radius accessor — sqrt(population) / 25, clamped 3–16 px
// ---------------------------------------------------------------------------

function getCityRadius(feature: GeoJSON.Feature): number {
  const pop = (feature.properties as Record<string, unknown> | null)?.['population'];
  const n = typeof pop === 'number' ? pop : 10_000;
  return Math.max(3, Math.min(16, Math.sqrt(n) / 25));
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ContextLayers({
  railGeojson,
  motorwaysGeojson,
  citiesGeojson,
  countiesGeojson,
  showRail = true,
  showMotorways = true,
  showCities = true,
  showCounties = true,
  onHover,
}: ContextLayersProps) {
  const layers: Layer[] = [];

  const handleHover = onHover
    ? (info: PickingInfo) => onHover(info.object ? info : null)
    : undefined;

  // 1. County boundaries — bottom-most, subtle gray outline, no fill
  if (countiesGeojson) {
    layers.push(
      new GeoJsonLayer({
        id: 'context-counties',
        data: countiesGeojson as GeoJSON.FeatureCollection,
        visible: showCounties,
        pickable: true,
        stroked: true,
        filled: false,
        getLineColor: [140, 140, 140, 120],
        getLineWidth: 1,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: 1,
        onHover: handleHover,
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  // 2. Motorways — dark gray, 2 px, above county outlines
  if (motorwaysGeojson) {
    layers.push(
      new GeoJsonLayer({
        id: 'context-motorways',
        data: motorwaysGeojson as GeoJSON.FeatureCollection,
        visible: showMotorways,
        pickable: true,
        stroked: true,
        filled: false,
        getLineColor: [80, 80, 80, 200],
        getLineWidth: 2,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: 2,
        onHover: handleHover,
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  // 3. Rail network — IÉ blue / Luas red, colour per feature via accessor
  if (railGeojson) {
    layers.push(
      new GeoJsonLayer({
        id: 'context-rail',
        data: railGeojson as GeoJSON.FeatureCollection,
        visible: showRail,
        pickable: true,
        stroked: true,
        filled: false,
        getLineColor: getRailColor,
        getLineWidth: 2,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: 1.5,
        onHover: handleHover,
        updateTriggers: { getLineColor: [] },
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  // 4. Cities/towns — dot sized by population, black fill, white stroke
  if (citiesGeojson) {
    layers.push(
      new GeoJsonLayer({
        id: 'context-cities',
        data: citiesGeojson as GeoJSON.FeatureCollection,
        visible: showCities,
        pickable: true,
        pointType: 'circle',
        stroked: true,
        filled: true,
        getFillColor: [30, 30, 30, 200],
        getLineColor: [255, 255, 255, 220],
        getPointRadius: getCityRadius,
        pointRadiusUnits: 'pixels',
        lineWidthMinPixels: 1,
        onHover: handleHover,
        updateTriggers: { getPointRadius: [] },
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  if (layers.length === 0) return null;
  return <DeckGLOverlay layers={layers} />;
}
