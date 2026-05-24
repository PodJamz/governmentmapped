'use client';

/**
 * AlignmentLayer — deck.gl PathLayer overlay for rail alignment LineStrings.
 *
 * Renders a GeoJSON FeatureCollection of LineStrings as an extruded polyline
 * using deck.gl's PathLayer, integrated into the MapLibre base map via the
 * MapboxOverlay control.
 *
 * Wave B1 — map layers.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer } from 'deck.gl';
import type { GeoJSON } from 'geojson';
import { useReducedMotion } from '@/hooks/simulation/useReducedMotion';

// ---------------------------------------------------------------------------
// DeckGL overlay helper — renders inside the react-map-gl <Map> container
// ---------------------------------------------------------------------------

function DeckGLOverlay(
  props: MapboxOverlayProps & { interleaved?: boolean }
) {
  const overlay = useControl<MapboxOverlay>(() => new MapboxOverlay(props));
  overlay.setProps(props);
  return null;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AlignmentLayerProps {
  /** GeoJSON FeatureCollection of LineString features to render. */
  geojson: GeoJSON.FeatureCollection | null;
  /** RGB line color. Defaults to codex gold [166, 124, 42]. */
  color?: [number, number, number];
  /** Base line width in pixels. Defaults to 4. */
  width?: number;
  /** Layer opacity (0–1). Defaults to 1. */
  opacity?: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders a rail alignment GeoJSON LineString collection as a deck.gl
 * GeoJsonLayer inside the MapLibre base map canvas.
 *
 * @example
 * <MapBase extent={...}>
 *   <AlignmentLayer geojson={alignmentGeoJSON} />
 * </MapBase>
 */
export function AlignmentLayer({
  geojson,
  color = [166, 124, 42],
  width = 4,
  opacity = 1,
}: AlignmentLayerProps) {
  const reducedMotion = useReducedMotion();

  if (!geojson) return null;

  const [r, g, b] = color;

  const layer = new GeoJsonLayer({
    id: 'alignment-layer',
    data: geojson as GeoJSON.FeatureCollection,
    // Lines
    getLineColor: [r, g, b, Math.round(opacity * 255)],
    getLineWidth: width,
    lineWidthUnits: 'pixels',
    lineWidthMinPixels: width,
    lineWidthMaxPixels: width * 3,
    pickable: true,
    // Hover widens the line
    autoHighlight: true,
    highlightColor: [r, g, b, Math.round(opacity * 255)],
    // Disable transitions when user prefers reduced motion
    transitions: reducedMotion
      ? undefined
      : {
          getLineWidth: 150,
        },
    updateTriggers: {
      getLineWidth: [width],
      getLineColor: [r, g, b, opacity],
    },
  } as ConstructorParameters<typeof GeoJsonLayer>[0]);

  const layers: Layer[] = [layer];

  return <DeckGLOverlay layers={layers} />;
}
