'use client';

/**
 * BiodiversityLayer — deck.gl GeoJsonLayer overlays for NPWS designations.
 *
 * Renders three polygon layers: SAC, SPA, and NHA with distinct colour coding.
 * Each layer is pickable for tooltip integration.
 *
 * Wave B1 — map layers.
 * Wave E1 — choreography: hover tooltips, gold autoHighlight tint, and
 *   per-feature emphasis driven by `highlightedAssetIds` so the polygons named
 *   in the active milestone visibly thicken their outline.
 */

import { useControl } from 'react-map-gl/maplibre';
import { MapboxOverlay, type MapboxOverlayProps } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import type { Layer, PickingInfo } from 'deck.gl';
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
const HIGHLIGHT_FILL_OPACITY = Math.round(0.28 * 255); // ~71, brighter for emphasis
const OUTLINE_WIDTH = 2;
const HIGHLIGHT_OUTLINE_WIDTH = OUTLINE_WIDTH * 2;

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
  /**
   * Feature ids (matched against `properties.designationRef` or
   * `properties.id` / `properties.name`) that should be emphasised — drawn
   * with a 2× outline and a brighter fill. Used by ProjectSimulation to
   * highlight the affected polygons named in the active milestone.
   * (Wave E1 — choreography.)
   */
  highlightedAssetIds?: string[];
  /**
   * Called with deck.gl picking info on hover, or `null` when the cursor
   * leaves the layer. Used by ProjectSimulation to position a MapTooltip.
   * (Wave E1 — choreography.)
   */
  onHover?: (info: PickingInfo | null) => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Decide whether a polygon feature should be emphasised. We accept a match on
 * `properties.designationRef` (the most reliable id) but fall back to
 * `properties.id` and `properties.name` so authoring can choose whichever
 * handle exists in the data.
 */
function isHighlighted(
  feature: GeoJSON.Feature,
  ids: ReadonlySet<string>
): boolean {
  if (ids.size === 0) return false;
  const props = (feature.properties ?? {}) as Record<string, unknown>;
  const candidates: unknown[] = [
    props['designationRef'],
    props['id'],
    props['name'],
  ];
  return candidates.some((c) => typeof c === 'string' && ids.has(c));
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
 * Features whose id appears in `highlightedAssetIds` are drawn with a 2×
 * outline and a brighter fill so they pop while the milestone discussing
 * them is active. All layers are pickable for hover tooltip integration.
 *
 * @example
 * <MapBase extent={...}>
 *   <BiodiversityLayer
 *     sac={sacGeojson}
 *     spa={spaGeojson}
 *     nha={nhaGeojson}
 *     visible={showBiodiversity}
 *     highlightedAssetIds={['002299', 'asset-dunsany-rewilding']}
 *     onHover={(info) => setTooltip(info)}
 *   />
 * </MapBase>
 */
export function BiodiversityLayer({
  sac,
  spa,
  nha,
  visible = true,
  highlightedAssetIds,
  onHover,
}: BiodiversityLayerProps) {
  const layers: Layer[] = [];
  const ids = new Set(highlightedAssetIds ?? []);
  // Bundle into update triggers so deck.gl re-runs the accessors when the
  // highlight set changes.
  const triggerKey = highlightedAssetIds?.join('|') ?? '';

  const handleHover = onHover
    ? (info: PickingInfo) => {
        if (info && info.object) {
          onHover(info);
        } else {
          onHover(null);
        }
      }
    : undefined;

  const buildLayer = (
    id: string,
    data: GeoJSON.FeatureCollection,
    color: [number, number, number]
  ) =>
    new GeoJsonLayer({
      id,
      data: data as GeoJSON.FeatureCollection,
      visible,
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 215, 0, 100],
      stroked: true,
      filled: true,
      extruded: false,
      getFillColor: (feature: GeoJSON.Feature) => {
        const alpha = isHighlighted(feature, ids)
          ? HIGHLIGHT_FILL_OPACITY
          : FILL_OPACITY;
        return [...color, alpha] as [number, number, number, number];
      },
      getLineColor: [...color, 255] as [number, number, number, number],
      getLineWidth: (feature: GeoJSON.Feature) =>
        isHighlighted(feature, ids) ? HIGHLIGHT_OUTLINE_WIDTH : OUTLINE_WIDTH,
      lineWidthUnits: 'pixels',
      lineWidthMinPixels: OUTLINE_WIDTH,
      onHover: handleHover,
      updateTriggers: {
        getFillColor: [triggerKey],
        getLineWidth: [triggerKey],
      },
    } as ConstructorParameters<typeof GeoJsonLayer>[0]);

  if (sac) {
    layers.push(buildLayer('biodiversity-sac-layer', sac, SAC_COLOR));
  }
  if (spa) {
    layers.push(buildLayer('biodiversity-spa-layer', spa, SPA_COLOR));
  }
  if (nha) {
    layers.push(buildLayer('biodiversity-nha-layer', nha, NHA_COLOR));
  }

  if (layers.length === 0) return null;

  return <DeckGLOverlay layers={layers} />;
}
