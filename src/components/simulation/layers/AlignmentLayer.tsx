'use client';

/**
 * AlignmentLayer — deck.gl GeoJsonLayer overlay for rail alignment LineStrings.
 *
 * Renders a GeoJSON FeatureCollection of LineStrings as a polyline using
 * deck.gl's GeoJsonLayer, integrated into the MapLibre base map via the
 * MapboxOverlay control.
 *
 * Wave B1 — map layers.
 * Wave E1 — choreography: hover tooltips, gold highlight tint, and an
 *   optional milestone-triggered "pulse" that briefly widens the line so the
 *   viewer's eye is drawn to it when a new milestone becomes active.
 */

import { useEffect, useState } from 'react';
import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer, PickingInfo } from 'deck.gl';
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
  /** Stable id for the deck.gl layer. Different alignment instances (current
   *  vs historic) must use different ids so React doesn't reuse layer state. */
  id?: string;
  /** GeoJSON FeatureCollection of LineString features to render. */
  geojson: GeoJSON.FeatureCollection | null;
  /** RGB line color. Defaults to codex gold [166, 124, 42]. */
  color?: [number, number, number];
  /** Base line width in pixels. Defaults to 4. */
  width?: number;
  /** Layer opacity (0–1). Defaults to 1. */
  opacity?: number;
  /**
   * Pulse trigger — incrementing this value (e.g. each time a milestone
   * becomes active) briefly widens the line from `width` → ~2×width → `width`
   * over ~600ms. Skipped if the user prefers reduced motion.
   * (Wave E1 — choreography.)
   */
  pulseTrigger?: number;
  /**
   * Called with deck.gl picking info on hover, or `null` when the cursor
   * leaves the layer. Used by ProjectSimulation to position a MapTooltip.
   * (Wave E1 — choreography.)
   */
  onHover?: (info: PickingInfo | null) => void;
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
 *   <AlignmentLayer
 *     geojson={alignmentGeoJSON}
 *     pulseTrigger={currentMilestoneIndex}
 *     onHover={(info) => setTooltip(info)}
 *   />
 * </MapBase>
 */
export function AlignmentLayer({
  id = 'alignment-layer',
  geojson,
  color = [166, 124, 42],
  width = 4,
  opacity = 1,
  pulseTrigger,
  onHover,
}: AlignmentLayerProps) {
  const reducedMotion = useReducedMotion();
  const [pulseWidth, setPulseWidth] = useState<number>(width);

  // -------------------------------------------------------------------------
  // Pulse animation: when pulseTrigger changes, briefly bloom the line width.
  // Skipped when reduced motion is requested.
  //
  // We intentionally drive setState from the effect: the animation is a
  // synchronisation with an external clock (setTimeout) keyed off a prop —
  // exactly the "synchronise with an external system" pattern react-hooks
  // recommends. Disabling the rule locally with a rationale.
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (pulseTrigger === undefined) return;
    if (reducedMotion) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPulseWidth(width);
      return;
    }
    // Bloom up immediately, then settle back after 300ms, fully restored at 600ms.
    setPulseWidth(width * 2);
    const downId = window.setTimeout(() => setPulseWidth(width * 1.4), 300);
    const restoreId = window.setTimeout(() => setPulseWidth(width), 600);
    return () => {
      window.clearTimeout(downId);
      window.clearTimeout(restoreId);
    };
  }, [pulseTrigger, width, reducedMotion]);

  if (!geojson) return null;

  const [r, g, b] = color;
  const effectiveWidth = pulseWidth;

  const layer = new GeoJsonLayer({
    id,
    data: geojson as GeoJSON.FeatureCollection,
    // Lines
    getLineColor: [r, g, b, Math.round(opacity * 255)],
    getLineWidth: effectiveWidth,
    lineWidthUnits: 'pixels',
    lineWidthMinPixels: effectiveWidth,
    lineWidthMaxPixels: effectiveWidth * 3,
    pickable: true,
    // Hover paints a gold tint highlight (E1)
    autoHighlight: true,
    highlightColor: [255, 215, 0, 100],
    onHover: onHover
      ? (info: PickingInfo) => {
          // deck.gl passes a PickingInfo even when leaving; object is null/undefined then.
          if (info && info.object) {
            onHover(info);
          } else {
            onHover(null);
          }
        }
      : undefined,
    // Smoothly tween width changes when not in reduced motion
    transitions: reducedMotion
      ? undefined
      : {
          getLineWidth: 250,
        },
    updateTriggers: {
      getLineWidth: [effectiveWidth],
      getLineColor: [r, g, b, opacity],
    },
  } as ConstructorParameters<typeof GeoJsonLayer>[0]);

  const layers: Layer[] = [layer];

  return <DeckGLOverlay layers={layers} />;
}
