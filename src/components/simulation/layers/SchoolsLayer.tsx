'use client';

/**
 * SchoolsLayer — deck.gl GeoJsonLayer for primary and post-primary school points.
 *
 * Colour-codes each school dot by the number of sanctioned special classes
 * (NCSE 2024/25 data). Special schools are rendered in codex gold.
 * Hoverable for tooltip integration.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer, PickingInfo } from 'deck.gl';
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
// Colour scale — sequential blue for class count, gold for special schools
// ---------------------------------------------------------------------------

type RGBA = [number, number, number, number];

function schoolColor(
  count: number,
  isSpecialSchool: boolean
): RGBA {
  if (isSpecialSchool) return [166, 124, 42, 230];   // codex gold
  if (count === 0)     return [160, 160, 160, 50];    // faint gray
  if (count <= 2)      return [100, 160, 220, 200];   // light blue
  if (count <= 5)      return [50, 110, 200, 220];    // medium blue
  if (count <= 9)      return [20, 60, 180, 235];     // dark blue
  return                      [10, 30, 140, 255];     // deep navy 10+
}

function schoolRadius(count: number, isSpecialSchool: boolean): number {
  if (isSpecialSchool) return 7;
  if (count === 0)     return 2;
  if (count <= 2)      return 4;
  if (count <= 5)      return 6;
  if (count <= 9)      return 8;
  return                      10;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SchoolsLayerProps {
  /** GeoJSON FeatureCollection of primary school points. */
  primaryGeojson?: GeoJSON.FeatureCollection | null;
  /** GeoJSON FeatureCollection of post-primary school points. */
  postPrimaryGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether the schools layers are visible. @default true */
  visible?: boolean;
  /** Called with deck.gl picking info on hover, or null when cursor leaves. */
  onHover?: (info: PickingInfo | null) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders primary and post-primary schools as deck.gl dot layers.
 *
 * Colour key:
 * - Gold: designated special school
 * - Deep navy: 10+ sanctioned special classes
 * - Dark blue: 6–9 classes
 * - Medium blue: 3–5 classes
 * - Light blue: 1–2 classes
 * - Gray (faint): 0 classes
 */
export function SchoolsLayer({
  primaryGeojson,
  postPrimaryGeojson,
  visible = true,
  onHover,
}: SchoolsLayerProps) {
  const layers: Layer[] = [];

  const handleHover = onHover
    ? (info: PickingInfo) => {
        onHover(info?.object ? info : null);
      }
    : undefined;

  const buildLayer = (
    id: string,
    data: GeoJSON.FeatureCollection
  ) =>
    new GeoJsonLayer({
      id,
      data: data as GeoJSON.FeatureCollection,
      visible,
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 215, 0, 160],
      pointType: 'circle',
      filled: true,
      stroked: false,
      getPointRadius: (feature: GeoJSON.Feature) => {
        const p = (feature.properties ?? {}) as Record<string, unknown>;
        const count = typeof p['specialClassCount'] === 'number' ? p['specialClassCount'] : 0;
        const isSpecial = Boolean(p['specialSchoolFlag']);
        return schoolRadius(count, isSpecial);
      },
      getFillColor: (feature: GeoJSON.Feature) => {
        const p = (feature.properties ?? {}) as Record<string, unknown>;
        const count = typeof p['specialClassCount'] === 'number' ? p['specialClassCount'] : 0;
        const isSpecial = Boolean(p['specialSchoolFlag']);
        return schoolColor(count, isSpecial);
      },
      pointRadiusUnits: 'pixels',
      pointRadiusMinPixels: 2,
      onHover: handleHover,
      updateTriggers: {
        getPointRadius: [],
        getFillColor: [],
      },
    } as ConstructorParameters<typeof GeoJsonLayer>[0]);

  if (primaryGeojson) {
    layers.push(buildLayer('schools-primary-layer', primaryGeojson));
  }
  if (postPrimaryGeojson) {
    layers.push(buildLayer('schools-postprimary-layer', postPrimaryGeojson));
  }

  if (layers.length === 0) return null;

  return <DeckGLOverlay layers={layers} />;
}
