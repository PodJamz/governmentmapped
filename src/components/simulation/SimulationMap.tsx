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
 * Wave E1 — choreography: forwards hover callbacks, biodiversity highlight
 *   ids, and an alignment pulse trigger so the parent can drive viewport,
 *   tooltip, and emphasis state in lockstep with the narration.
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
import type { PickingInfo } from 'deck.gl';
import MapBase, { type MapBaseHandle, type Extent } from '@/components/simulation/basemap/MapBase';
import { AlignmentLayer } from './layers/AlignmentLayer';
import { WaypointLayer } from './layers/WaypointLayer';
import { BiodiversityLayer } from './layers/BiodiversityLayer';
import { SchoolsLayer } from './layers/SchoolsLayer';
import { CountyChoroplethLayer } from './layers/CountyChoroplethLayer';
import { ContextLayers } from './layers/ContextLayers';
import type { ProjectWaypoint } from '@/types/projects';
import type { GeoJSON } from 'geojson';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default map extent covering the Dublin–Navan corridor (legacy default). */
const DUBLIN_NAVAN_EXTENT: Extent = [
  [-6.9, 53.4],
  [-6.3, 53.85],
];

/** Ireland-wide extent — used as a fallback for projects with no alignment geometry. */
const IRELAND_EXTENT: Extent = [
  [-10.6, 51.4],
  [-5.4, 55.5],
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
  /**
   * Counter that triggers a brief alignment pulse — increment whenever the
   * active milestone changes. (Wave E1 — choreography.)
   */
  alignmentPulseTrigger?: number;
  /**
   * Asset ids to visually emphasise in the BiodiversityLayer (matched against
   * `properties.designationRef`, `properties.id`, or `properties.name`).
   * (Wave E1 — choreography.)
   */
  highlightedAssetIds?: string[];
  /**
   * Called with deck.gl picking info when the cursor hovers any pickable
   * layer (alignment line, waypoint dot, biodiversity polygon), or with
   * `null` when the cursor leaves. The parent uses this to position a
   * shared MapTooltip. (Wave E1 — choreography.)
   */
  onFeatureHover?: (info: PickingInfo | null) => void;
  /**
   * Map extent (south-west and north-east corners). Defaults to the Dublin–Navan
   * corridor when the project supplies rail alignment data; pass `IRELAND_EXTENT`
   * (or any other) for projects with no geographic alignment.
   */
  extent?: Extent;
  /** GeoJSON FeatureCollection of primary school points for the schools layer. */
  primarySchoolsGeojson?: GeoJSON.FeatureCollection | null;
  /** GeoJSON FeatureCollection of post-primary school points. */
  postPrimarySchoolsGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether to show the schools layer. @default false */
  showSchools?: boolean;
  /** County polygon FeatureCollection (26 RoI counties with geometry). */
  countiesGeojson?: GeoJSON.FeatureCollection | null;
  /** County statistics FeatureCollection (NCSE data by county). */
  countyStatsGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether to show the county choropleth layer. @default false */
  showCountyChoropleth?: boolean;
  // Context overlay layers (national background — rail, motorways, cities, counties)
  /** IÉ/Luas rail network GeoJSON. */
  railGeojson?: GeoJSON.FeatureCollection | null;
  /** Major motorways GeoJSON. */
  motorwaysGeojson?: GeoJSON.FeatureCollection | null;
  /** Top-50 cities/towns GeoJSON. */
  citiesGeojson?: GeoJSON.FeatureCollection | null;
  /** Whether to show the rail context layer. @default true */
  showRail?: boolean;
  /** Whether to show the motorways context layer. @default true */
  showMotorways?: boolean;
  /** Whether to show the cities context layer. @default true */
  showCities?: boolean;
  /** Whether to show the county outlines context layer. @default true */
  showContextCounties?: boolean;
}

export { DUBLIN_NAVAN_EXTENT, IRELAND_EXTENT };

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
 *   alignmentPulseTrigger={currentMilestoneIndex}
 *   highlightedAssetIds={['002299']}
 *   onFeatureHover={(info) => setTooltip(info)}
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
  alignmentPulseTrigger,
  highlightedAssetIds,
  onFeatureHover,
  extent = DUBLIN_NAVAN_EXTENT,
  primarySchoolsGeojson,
  postPrimarySchoolsGeojson,
  showSchools = false,
  countiesGeojson,
  countyStatsGeojson,
  showCountyChoropleth = false,
  railGeojson,
  motorwaysGeojson,
  citiesGeojson,
  showRail = true,
  showMotorways = true,
  showCities = true,
  showContextCounties = true,
}: SimulationMapProps) {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
    <MapBase
      ref={mapRef}
      extent={extent}
    >
      {/* National context layers — county outlines, motorways, rail, cities */}
      <ContextLayers
        railGeojson={railGeojson}
        motorwaysGeojson={motorwaysGeojson}
        citiesGeojson={citiesGeojson}
        countiesGeojson={countiesGeojson}
        showRail={showRail}
        showMotorways={showMotorways}
        showCities={showCities}
        showCounties={showContextCounties}
        onHover={onFeatureHover}
      />

      {/* County choropleth — education data fill, above context outline */}
      <CountyChoroplethLayer
        countiesGeojson={countiesGeojson}
        countyStatsGeojson={countyStatsGeojson}
        visible={showCountyChoropleth}
        onHover={onFeatureHover}
      />

      {/* School dots — above choropleth fill, below alignment */}
      <SchoolsLayer
        primaryGeojson={primarySchoolsGeojson}
        postPrimaryGeojson={postPrimarySchoolsGeojson}
        visible={showSchools}
        onHover={onFeatureHover}
      />

      {/* Biodiversity polygons — rendered above choropleth so alignment sits on top */}
      <BiodiversityLayer
        sac={sacGeojson}
        spa={spaGeojson}
        nha={nhaGeojson}
        visible={showBiodiversity}
        highlightedAssetIds={highlightedAssetIds}
        onHover={onFeatureHover}
      />

      {/* Historic alignment — rendered below current in gold with lower opacity */}
      {historicGeojson && (
        <AlignmentLayer
          id="alignment-layer-historic"
          geojson={historicGeojson}
          color={[166, 124, 42]}
          width={3}
          opacity={0.5}
          onHover={onFeatureHover}
        />
      )}

      {/* Current / proposed alignment — bold gold on top */}
      {alignmentGeojson && (
        <AlignmentLayer
          id="alignment-layer-current"
          geojson={alignmentGeojson}
          color={[166, 124, 42]}
          width={4}
          opacity={1}
          pulseTrigger={alignmentPulseTrigger}
          onHover={onFeatureHover}
        />
      )}

      {/* Waypoint dots */}
      {waypoints.length > 0 && (
        <WaypointLayer
          waypoints={waypoints}
          activeWaypointId={activeWaypointId}
          onWaypointClick={onWaypointClick}
          onHover={onFeatureHover}
        />
      )}
    </MapBase>
    </div>
  );
}

export default SimulationMap;
