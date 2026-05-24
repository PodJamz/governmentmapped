'use client';

/**
 * WaypointLayer — deck.gl ScatterplotLayer overlay for project waypoints.
 *
 * Renders served/unserved stations and waypoints as circles. Active waypoint
 * is highlighted with codex crimson at a larger radius.
 *
 * Wave B1 — map layers.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { ScatterplotLayer } from '@deck.gl/layers';
import type { Layer, PickingInfo } from 'deck.gl';
import type { ProjectWaypoint } from '@/types/projects';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Codex gold [166, 124, 42] */
const GOLD: [number, number, number] = [166, 124, 42];
/** Codex crimson [176, 30, 47] */
const CRIMSON: [number, number, number] = [176, 30, 47];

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

export interface WaypointLayerProps {
  /** Waypoints to render. Those without lat/lon are silently skipped. */
  waypoints: ProjectWaypoint[];
  /** The currently active waypoint id (highlighted with crimson). */
  activeWaypointId?: string;
  /** Called with the waypoint id when the user clicks a dot. */
  onWaypointClick?: (id: string) => void;
  /**
   * Called with deck.gl picking info on hover, or `null` when the cursor
   * leaves the layer. Used by ProjectSimulation to position a MapTooltip.
   * (Wave E1 — choreography.)
   */
  onHover?: (info: PickingInfo | null) => void;
}

// ---------------------------------------------------------------------------
// Internal type for positioned waypoints
// ---------------------------------------------------------------------------

type PositionedWaypoint = ProjectWaypoint & {
  lat: number;
  lon: number;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders project waypoints as deck.gl ScatterplotLayer dots.
 *
 * - Served stations: solid gold circle, 8px radius
 * - Unserved stations: outline-only gold, 5px radius
 * - Active waypoint: 12px crimson fill
 *
 * @example
 * <MapBase extent={...}>
 *   <WaypointLayer
 *     waypoints={project.alignments[0].waypoints}
 *     activeWaypointId="dunshaughlin"
 *   />
 * </MapBase>
 */
export function WaypointLayer({
  waypoints,
  activeWaypointId,
  onWaypointClick,
  onHover,
}: WaypointLayerProps) {
  // Shared deck.gl hover handler — forwards picking info (or null when the
  // cursor exits the layer) to the parent component.
  const handleHover = onHover
    ? (info: PickingInfo) => {
        if (info && info.object) {
          onHover(info);
        } else {
          onHover(null);
        }
      }
    : undefined;
  // Filter to waypoints that have coordinates
  const positioned: PositionedWaypoint[] = waypoints.filter(
    (w): w is PositionedWaypoint =>
      typeof w.lat === 'number' && typeof w.lon === 'number'
  );

  if (positioned.length === 0) return null;

  // Solid fill layer for served waypoints and active waypoint
  const filledLayer = new ScatterplotLayer<PositionedWaypoint>({
    id: 'waypoint-filled-layer',
    data: positioned,
    pickable: true,
    autoHighlight: true,
    highlightColor: [255, 215, 0, 120],
    stroked: true,
    filled: true,
    radiusUnits: 'pixels',
    lineWidthUnits: 'pixels',
    lineWidthMinPixels: 1,
    getPosition: (d) => [d.lon, d.lat, 0],
    getRadius: (d) => {
      if (d.id === activeWaypointId) return 12;
      return d.served ? 8 : 0; // unserved handled in stroke-only layer
    },
    getFillColor: (d) => {
      if (d.id === activeWaypointId) return [...CRIMSON, 255] as [number, number, number, number];
      return [...GOLD, 255] as [number, number, number, number];
    },
    getLineColor: (d) => {
      if (d.id === activeWaypointId) return [...CRIMSON, 255] as [number, number, number, number];
      return [...GOLD, 255] as [number, number, number, number];
    },
    getLineWidth: 2,
    onClick: onWaypointClick
      ? ({ object }: { object?: PositionedWaypoint }) => {
          if (object) onWaypointClick(object.id);
        }
      : undefined,
    onHover: handleHover,
    updateTriggers: {
      getRadius: [activeWaypointId],
      getFillColor: [activeWaypointId],
      getLineColor: [activeWaypointId],
    },
  });

  // Outline-only layer for unserved waypoints
  const outlineLayer = new ScatterplotLayer<PositionedWaypoint>({
    id: 'waypoint-outline-layer',
    data: positioned.filter((w) => !w.served && w.id !== activeWaypointId),
    pickable: true,
    autoHighlight: true,
    highlightColor: [255, 215, 0, 120],
    stroked: true,
    filled: false,
    radiusUnits: 'pixels',
    lineWidthUnits: 'pixels',
    lineWidthMinPixels: 1,
    getPosition: (d) => [d.lon, d.lat, 0],
    getRadius: () => 5,
    getFillColor: () => [0, 0, 0, 0] as [number, number, number, number],
    getLineColor: () => [...GOLD, 255] as [number, number, number, number],
    getLineWidth: 2,
    onClick: onWaypointClick
      ? ({ object }: { object?: PositionedWaypoint }) => {
          if (object) onWaypointClick(object.id);
        }
      : undefined,
    onHover: handleHover,
  });

  const layers: Layer[] = [filledLayer, outlineLayer];

  return <DeckGLOverlay layers={layers} />;
}
