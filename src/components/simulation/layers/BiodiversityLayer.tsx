'use client';

/**
 * BiodiversityLayer — deck.gl GeoJsonLayer overlays for NPWS designations.
 *
 * Renders three polygon layers: SAC, SPA, and NHA with distinct colour coding.
 * Each layer is pickable for tooltip integration.
 *
 * Wave B1 — map layers.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer } from 'deck.gl';
import type { GeoJSON } from 'geojson';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Codex crimson: [176, 30, 47] — used for SAC */
const SAC_COLOR: [number, number, number] = [176, 30, 47];
/** Olive: [107, 142, 35] — used for SPA */
const SPA_COLOR: [number, number, number] = [107, 142, 35];
/** Slate: [70, 100, 130] — used for NHA */
const NHA_COLOR: [number, number, number] = [70, 100, 130];

const FILL_OPACITY = Math.round(0.1 * 255); // 10% opacity → ~26
const OUTLINE_WIDTH = 2;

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

export interface BiodiversityLayerProps {
  /** SAC (Special Areas of Conservation) polygon FeatureCollection. */
  sac?: GeoJSON.FeatureCollection | null;
  /** SPA (Special Protection Areas) polygon FeatureCollection. */
  spa?: GeoJSON.FeatureCollection | null;
  /** NHA (Natural Heritage Areas) polygon FeatureCollection. */
  nha?: GeoJSON.FeatureCollection | null;
  /**
   * Whether the biodiversity layers are visible.
   * @default true
   */
  visible?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders NPWS biodiversity designation polygons as deck.gl GeoJsonLayer overlays.
 *
 * - SAC: codex crimson fill (10% opacity), 2px crimson outline
 * - SPA: olive fill (10% opacity), 2px olive outline
 * - NHA: slate fill (10% opacity), 2px slate outline
 *
 * All layers are pickable for hover tooltip integration.
 *
 * @example
 * <MapBase extent={...}>
 *   <BiodiversityLayer
 *     sac={sacGeojson}
 *     spa={spaGeojson}
 *     nha={nhaGeojson}
 *     visible={showBiodiversity}
 *   />
 * </MapBase>
 */
export function BiodiversityLayer({
  sac,
  spa,
  nha,
  visible = true,
}: BiodiversityLayerProps) {
  const layers: Layer[] = [];

  if (sac) {
    layers.push(
      new GeoJsonLayer({
        id: 'biodiversity-sac-layer',
        data: sac as GeoJSON.FeatureCollection,
        visible,
        pickable: true,
        stroked: true,
        filled: true,
        extruded: false,
        getFillColor: [...SAC_COLOR, FILL_OPACITY] as [number, number, number, number],
        getLineColor: [...SAC_COLOR, 255] as [number, number, number, number],
        getLineWidth: OUTLINE_WIDTH,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: OUTLINE_WIDTH,
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  if (spa) {
    layers.push(
      new GeoJsonLayer({
        id: 'biodiversity-spa-layer',
        data: spa as GeoJSON.FeatureCollection,
        visible,
        pickable: true,
        stroked: true,
        filled: true,
        extruded: false,
        getFillColor: [...SPA_COLOR, FILL_OPACITY] as [number, number, number, number],
        getLineColor: [...SPA_COLOR, 255] as [number, number, number, number],
        getLineWidth: OUTLINE_WIDTH,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: OUTLINE_WIDTH,
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  if (nha) {
    layers.push(
      new GeoJsonLayer({
        id: 'biodiversity-nha-layer',
        data: nha as GeoJSON.FeatureCollection,
        visible,
        pickable: true,
        stroked: true,
        filled: true,
        extruded: false,
        getFillColor: [...NHA_COLOR, FILL_OPACITY] as [number, number, number, number],
        getLineColor: [...NHA_COLOR, 255] as [number, number, number, number],
        getLineWidth: OUTLINE_WIDTH,
        lineWidthUnits: 'pixels',
        lineWidthMinPixels: OUTLINE_WIDTH,
      } as ConstructorParameters<typeof GeoJsonLayer>[0])
    );
  }

  if (layers.length === 0) return null;

  return <DeckGLOverlay layers={layers} />;
}
