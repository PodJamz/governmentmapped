/**
 * MapBase — MapLibre GL JS basemap primitive (Wave A5).
 *
 * Tile provider: Carto Voyager (free for non-commercial use).
 *   Style URL: https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json
 *   Attribution required: "© OpenStreetMap contributors © CARTO"
 *   Docs: https://carto.com/basemaps
 *
 * This component is a dumb wrapper: it mounts a MapLibre GL JS canvas,
 * fits the initial viewport to the given extent, and exposes an imperative
 * handle (flyTo / fitBounds / getMap) for Wave B1 deck.gl layers and Wave
 * D1 Cesium migration. It does NOT contain any data-layer logic.
 *
 * Wave B1 can pass deck.gl overlay children via the `children` prop — they
 * will be rendered inside the <Map> container where react-map-gl exposes the
 * MapLibre context.
 *
 * Imperative ref API (MapBaseHandle):
 *   flyTo(options: maplibregl.FlyToOptions)   — animated camera move
 *   fitBounds(bounds, options?)               — fit viewport to bounds
 *   getMap()                                  — raw maplibregl.Map instance
 *
 * Accessibility: honours useReducedMotion (A3). When the user has
 * prefers-reduced-motion: reduce all animated transitions use duration: 0.
 */

"use client";

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";
import Map, { type MapRef } from "react-map-gl/maplibre";
import type { Map as MaplibreMap, FlyToOptions, FitBoundsOptions, LngLatBoundsLike } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useReducedMotion } from "@/hooks/simulation/useReducedMotion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CARTO_VOYAGER_STYLE =
  "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

// Attribution required by Carto Voyager tile terms of service.
export const MAP_ATTRIBUTION =
  "© <a href='https://www.openstreetmap.org/copyright' target='_blank'>OpenStreetMap contributors</a> © <a href='https://carto.com/attributions' target='_blank'>CARTO</a>";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Bounding box as [[west, south], [east, north]] (lng/lat WGS-84). */
export type Extent = [[number, number], [number, number]];

export interface MapBaseProps {
  /** Bounding box to fit the initial viewport: [[west, south], [east, north]]. */
  extent: Extent;
  /**
   * Padding in pixels applied when fitting the initial extent and when
   * fitBounds is called without explicit padding.
   * @default 40
   */
  padding?: number;
  /**
   * Whether the map accepts pointer / keyboard interaction.
   * @default true
   */
  interactive?: boolean;
  /**
   * Children rendered inside the Map container (e.g. deck.gl overlays added
   * in Wave B1, popups, markers).
   */
  children?: ReactNode;
  /** Called once when the MapLibre GL JS instance has finished loading. */
  onLoad?: (map: MaplibreMap) => void;
}

/** Imperative handle forwarded by MapBase. */
export interface MapBaseHandle {
  /**
   * Animate the camera to a new position/zoom. Duration is forced to 0 when
   * the user prefers reduced motion.
   */
  flyTo(options: FlyToOptions): void;
  /**
   * Fit the viewport to the given bounds. Padding defaults to the `padding`
   * prop. Duration is forced to 0 when the user prefers reduced motion.
   */
  fitBounds(bounds: LngLatBoundsLike, options?: FitBoundsOptions): void;
  /** Returns the underlying maplibregl.Map instance, or null if not yet mounted. */
  getMap(): MaplibreMap | null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * MapBase — dumb MapLibre basemap wrapper.
 *
 * Renders a full-size MapLibre GL JS canvas with the Carto Voyager tile style.
 * Exposes an imperative handle for camera control (flyTo / fitBounds / getMap).
 *
 * @example
 * const mapRef = useRef<MapBaseHandle>(null);
 * <MapBase
 *   ref={mapRef}
 *   extent={[[-6.67, 53.20], [-5.99, 53.65]]}
 *   onLoad={(map) => console.log("map ready", map)}
 * />
 */
const MapBase = forwardRef<MapBaseHandle, MapBaseProps>(function MapBase(
  {
    extent,
    padding = 40,
    interactive = true,
    children,
    onLoad,
  },
  ref
) {
  const mapRef = useRef<MapRef>(null);
  const reducedMotion = useReducedMotion();

  // Derive initial viewport bounds from extent.
  const initialBounds: LngLatBoundsLike = [
    [extent[0][0], extent[0][1]],
    [extent[1][0], extent[1][1]],
  ];

  // Expose imperative API.
  useImperativeHandle(
    ref,
    () => ({
      flyTo(options: FlyToOptions) {
        const map = mapRef.current?.getMap();
        if (!map) return;
        map.flyTo(reducedMotion ? { ...options, duration: 0 } : options);
      },
      fitBounds(bounds: LngLatBoundsLike, options: FitBoundsOptions = {}) {
        const map = mapRef.current?.getMap();
        if (!map) return;
        const opts: FitBoundsOptions = {
          padding,
          ...options,
          ...(reducedMotion ? { duration: 0 } : {}),
        };
        map.fitBounds(bounds, opts);
      },
      getMap(): MaplibreMap | null {
        return mapRef.current?.getMap() ?? null;
      },
    }),
    // reducedMotion and padding are captured by value; re-create handle when
    // they change so callers always get up-to-date behaviour.
    [reducedMotion, padding]
  );

  const handleLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map && onLoad) {
      onLoad(map);
    }
  }, [onLoad]);

  return (
    <div
      style={{ width: "100%", height: "100%", position: "relative" }}
      aria-label="Map"
    >
      <Map
        ref={mapRef}
        mapStyle={CARTO_VOYAGER_STYLE}
        initialViewState={{
          bounds: initialBounds,
          fitBoundsOptions: { padding },
        }}
        interactive={interactive}
        attributionControl={{ compact: true, customAttribution: MAP_ATTRIBUTION }}
        onLoad={handleLoad}
        style={{ width: "100%", height: "100%" }}
      >
        {children}
      </Map>
    </div>
  );
});

export default MapBase;
