'use client';

/**
 * SimulationMap — composed map component for the civic simulation engine.
 *
 * Wraps MapBase with deck.gl overlay layers for:
 *   - Rail alignment LineStrings (current + historic)
 *   - Project waypoints / station dots
 *   - NPWS biodiversity designation polygons (SAC / SPA / NHA)
 *
 * Wave B1 — map layers.
 *
 * NOTE: This component is `'use client'`. Pages should load it via
 * `next/dynamic` with `ssr: false` to avoid server-side rendering issues
 * with WebGL / MapLibre canvas.
 *
 * @example
 * // In a Next.js page:
 * const SimulationMap = dynamic(
 *   () => import('@/components/simulation/SimulationMap'),
 *   { ssr: false }
 * );
 */

import type { Ref } from 'react';
import MapBase, { type MapBaseHandle, type Extent } from '@/components/simulation/basemap/MapBase';
import { AlignmentLayer } from './layers/AlignmentLayer';
import { WaypointLayer } from './layers/WaypointLayer';
import { BiodiversityLayer } from './layers/BiodiversityLayer';
import type { ProjectWaypoint } from '@/types/projects';
import type { GeoJSON } from 'geojson';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default map extent covering the Dublin–Navan corridor. */
const DUBLIN_NAVAN_EXTENT: Extent = [
  [-6.9, 53.4],
  [-6.3, 53.85],
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SimulationMapProps {
  /** GeoJSON FeatureCollection for the current / proposed alignment. */
  alignmentGeojson?: GeoJSON.FeatureCollection | null;
  /** GeoJSON FeatureCollection for the historic rail alignment. */
  historicGeojson?: GeoJSON.FeatureCollection | null;
  /** Ordered waypoints to render as dots on the map. */
  waypoints?: ProjectWaypoint[];
  /** Id of the currently focused waypoint (highlighted with crimson). */
  activeWaypointId?: string;
  /** Whether to show the NPWS biodiversity polygon layers. @default true */
  showBiodiversity?: boolean;
  /** SAC (Special Areas of Conservation) polygon FeatureCollection. */
  sacGeojson?: GeoJSON.FeatureCollection | null;
  /** SPA (Special Protection Areas) polygon FeatureCollection. */
  spaGeojson?: GeoJSON.FeatureCollection | null;
  /** NHA (Natural Heritage Areas) polygon FeatureCollection. */
  nhaGeojson?: GeoJSON.FeatureCollection | null;
  /** Called with the waypoint id when the user clicks a waypoint dot. */
  onWaypointClick?: (id: string) => void;
  /** Forwarded ref to the MapBase imperative handle (flyTo / fitBounds / getMap). */
  mapRef?: Ref<MapBaseHandle>;
  /** CSS class applied to the outer container. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * SimulationMap renders a MapLibre basemap with deck.gl alignment, waypoint,
 * and biodiversity overlay layers.
 *
 * @example
 * <SimulationMap
 *   alignmentGeojson={eprAlignment}
 *   historicGeojson={historicLine}
 *   waypoints={project.alignments[0].waypoints}
 *   activeWaypointId="dunshaughlin"
 *   showBiodiversity
 *   sacGeojson={sacData}
 *   spaGeojson={spaData}
 *   nhaGeojson={nhaData}
 *   onWaypointClick={(id) => setActiveWaypoint(id)}
 * />
 */
export function SimulationMap({
  alignmentGeojson,
  historicGeojson,
  waypoints = [],
  activeWaypointId,
  showBiodiversity = true,
  sacGeojson,
  spaGeojson,
  nhaGeojson,
  onWaypointClick,
  mapRef,
  className,
}: SimulationMapProps) {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
    <MapBase
      ref={mapRef}
      extent={DUBLIN_NAVAN_EXTENT}
    >
      {/* Biodiversity polygons — rendered first so alignment sits on top */}
      <BiodiversityLayer
        sac={sacGeojson}
        spa={spaGeojson}
        nha={nhaGeojson}
        visible={showBiodiversity}
      />

      {/* Historic alignment — rendered below current in gold with lower opacity */}
      {historicGeojson && (
        <AlignmentLayer
          geojson={historicGeojson}
          color={[166, 124, 42]}
          width={3}
          opacity={0.5}
        />
      )}

      {/* Current / proposed alignment — bold gold on top */}
      {alignmentGeojson && (
        <AlignmentLayer
          geojson={alignmentGeojson}
          color={[166, 124, 42]}
          width={4}
          opacity={1}
        />
      )}

      {/* Waypoint dots */}
      {waypoints.length > 0 && (
        <WaypointLayer
          waypoints={waypoints}
          activeWaypointId={activeWaypointId}
          onWaypointClick={onWaypointClick}
        />
      )}
    </MapBase>
    </div>
  );
}

export default SimulationMap;
