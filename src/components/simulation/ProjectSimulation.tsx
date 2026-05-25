'use client';

/**
 * ProjectSimulation — Wave C1 + Wave E1 choreography
 *
 * Top-level simulation overlay. Mounts a full-viewport interactive view over
 * the project page: map, timeline scrubber, caption strip, and ledger card.
 *
 * GeoJSON is fetched client-side from /public/geodata/ so the static export
 * can serve it without bundling 10 MB+ into the JS chunk.
 *
 * Wave E1 — choreography wiring:
 *   - When `currentMilestoneId` changes, fly the camera to the milestone's
 *     `cameraTarget` (default 2500ms; honours `useReducedMotion` via MapBase).
 *   - When the milestone defines `focusWaypointId`, propagate it to the
 *     shared simulation context so the waypoint pulses crimson.
 *   - When the milestone defines `focusAssetIds`, pass them down to
 *     `BiodiversityLayer` so the matching polygons widen their outline.
 *   - Hover state for all pickable layers feeds a single `MapTooltip`.
 *   - Clicking a waypoint that is named by some milestone's `focusWaypointId`
 *     also seeks the scrubber to that milestone.
 *
 * Props:
 *   project  — the Project being simulated
 *   onClose  — called when the user dismisses the overlay
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import type { GeoJSON } from 'geojson';
import type { PickingInfo } from 'deck.gl';
import type { Project, ContextLayerKey } from '@/types/projects';
import type { MapBaseHandle } from '@/components/simulation/basemap/MapBase';
import { SimulationProvider, useSimulation } from './SimulationProvider';
import { MilestoneScrubber } from './controls/MilestoneScrubber';
import { CaptionTrack } from './CaptionTrack';
import { LedgerCard } from './ledger/LedgerCard';
import { FocusTrap } from './a11y/FocusTrap';
import { LiveRegion } from './a11y/LiveRegion';
import { MapTooltip } from './MapTooltip';

// Dynamic import — deck.gl / MapLibre must NOT be SSR'd
const SimulationMap = dynamic(
  () => import('@/components/simulation/SimulationMap').then((m) => m.SimulationMap),
  { ssr: false },
);

// ---------------------------------------------------------------------------
// GeoJSON fetch helpers
// ---------------------------------------------------------------------------

async function fetchGeoJson(url: string): Promise<GeoJSON.FeatureCollection | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as GeoJSON.FeatureCollection;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Context layer URL map
// ---------------------------------------------------------------------------

const CONTEXT_LAYER_URLS: Record<ContextLayerKey, string> = {
  'rail-network': '/geodata/transport/rail-network.geojson',
  'motorways':    '/geodata/transport/motorways.geojson',
  'cities':       '/geodata/places/cities.geojson',
  'counties':     '/geodata/places/counties.geojson',
};

// ---------------------------------------------------------------------------
// Tooltip helper — derive a sensible title + subtitle from any deck.gl object
// ---------------------------------------------------------------------------

type TooltipState = {
  x: number;
  y: number;
  title: string;
  subtitle?: string;
};

interface FeatureLike {
  id?: string;
  name?: string;
  kind?: string;
  note?: string;
  served?: boolean;
  properties?: Record<string, unknown>;
}

function pickingInfoToTooltip(info: PickingInfo): TooltipState | null {
  const obj = info.object as FeatureLike | undefined;
  if (!obj) return null;

  // GeoJSON polygons / lines arrive with their `properties` bag.
  const props = (obj.properties ?? {}) as Record<string, unknown>;
  const propStr = (key: string): string | undefined => {
    const v = props[key];
    return typeof v === 'string' ? v : undefined;
  };

  // Try the most specific identifier first; include county/ref for context layers.
  const title =
    obj.name ??
    propStr('name') ??
    propStr('county') ??
    propStr('title') ??
    propStr('ref') ??
    propStr('designationRef') ??
    'Unnamed feature';

  // Subtitle prefers a human-readable note, falling back to designation /
  // kind so the tooltip is always informative.
  const subtitleParts: string[] = [];
  if (obj.kind) subtitleParts.push(obj.kind);
  if (obj.note) subtitleParts.push(obj.note);
  const designation = propStr('designation');
  const designationRef = propStr('designationRef');
  const operator = propStr('operator');
  const population = props['population'];
  if (operator) subtitleParts.push(operator);
  if (typeof population === 'number') subtitleParts.push(`Pop. ${population.toLocaleString()}`);
  if (designation && designationRef) {
    subtitleParts.push(`${designation} ${designationRef}`);
  } else if (designation) {
    subtitleParts.push(designation);
  } else if (designationRef) {
    subtitleParts.push(designationRef);
  }
  if (obj.served === false) subtitleParts.push('bypassed by this alignment');

  return {
    x: info.x,
    y: info.y,
    title,
    subtitle: subtitleParts.length > 0 ? subtitleParts.join(' · ') : undefined,
  };
}

// ---------------------------------------------------------------------------
// Inner component — reads simulation context
// ---------------------------------------------------------------------------

interface SimulationInnerProps {
  project: Project;
  onClose: () => void;
  alignmentGeoJson: GeoJSON.FeatureCollection | null;
  historicGeoJson: GeoJSON.FeatureCollection | null;
  sacGeoJson: GeoJSON.FeatureCollection | null;
  spaGeoJson: GeoJSON.FeatureCollection | null;
  nhaGeoJson: GeoJSON.FeatureCollection | null;
  // Context layers — only present when project.contextLayers opts them in
  railGeoJson: GeoJSON.FeatureCollection | null;
  motorwaysGeoJson: GeoJSON.FeatureCollection | null;
  citiesGeoJson: GeoJSON.FeatureCollection | null;
  countiesGeoJson: GeoJSON.FeatureCollection | null;
}

function SimulationInner({
  project,
  onClose,
  alignmentGeoJson,
  historicGeoJson,
  sacGeoJson,
  spaGeoJson,
  nhaGeoJson,
  railGeoJson,
  motorwaysGeoJson,
  citiesGeoJson,
  countiesGeoJson,
}: SimulationInnerProps) {
  const {
    milestones,
    currentIndex,
    currentMilestone,
    seekTo,
    isPlaying,
    play,
    pause,
    captionText,
    activeWaypointId,
    setActiveWaypointId,
  } = useSimulation();

  const [showBiodiversity, setShowBiodiversity] = useState(true);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [highlightedAssetIds, setHighlightedAssetIds] = useState<string[]>([]);

  // Context layer visibility — all start visible; milestones can override
  const [showContextRail, setShowContextRail] = useState(true);
  const [showContextMotorways, setShowContextMotorways] = useState(true);
  const [showContextCities, setShowContextCities] = useState(true);
  const [showContextCounties, setShowContextCounties] = useState(true);

  // Which context layers the project has opted into (stable derived set)
  const optedLayers = useMemo(
    () => new Set(project.contextLayers ?? []),
    [project.contextLayers]
  );

  // Imperative handle on the underlying MapBase so we can flyTo on each
  // milestone change.
  const mapRef = useRef<MapBaseHandle>(null);

  // -------------------------------------------------------------------------
  // Choreography — react to the active milestone changing.
  //
  // Camera, focused waypoint, and highlighted assets are all derived from the
  // current milestone's optional E1 fields. When a field is absent the
  // corresponding state is cleared (highlighted assets) or left as-is
  // (camera + waypoint) so the previous emphasis doesn't linger inappropriately.
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!currentMilestone) return;

    // 1. Camera fly-to.
    if (currentMilestone.cameraTarget && mapRef.current) {
      const { lat, lon, zoom, pitch, bearing } = currentMilestone.cameraTarget;
      mapRef.current.flyTo({
        center: [lon, lat],
        zoom,
        pitch: pitch ?? 0,
        bearing: bearing ?? 0,
        duration: 2500,
        essential: true,
      });
    }

    // 2. Focused waypoint.
    if (currentMilestone.focusWaypointId) {
      setActiveWaypointId(currentMilestone.focusWaypointId);
    }

    // 3. Highlighted biodiversity assets — clear when the milestone doesn't
    // name any so we don't strand a polygon highlight on an unrelated slide.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightedAssetIds(currentMilestone.focusAssetIds ?? []);

    // 4. Milestone-driven context layer visibility overrides.
    if (currentMilestone.overlayActions && currentMilestone.overlayActions.length > 0) {
      for (const action of currentMilestone.overlayActions) {
        const visible = action.action === 'show';
        if (action.layer === 'rail-network')  setShowContextRail(visible);
        if (action.layer === 'motorways')     setShowContextMotorways(visible);
        if (action.layer === 'cities')        setShowContextCities(visible);
        if (action.layer === 'counties')      setShowContextCounties(visible);
      }
    }
  }, [currentMilestone, setActiveWaypointId]);

  // -------------------------------------------------------------------------
  // Initial mount — if the first milestone has a camera target, fly there
  // once the map is ready. Otherwise MapBase falls back to fitBounds the
  // project extent (which it does automatically via `initialViewState`).
  //
  // We poll `mapRef.current` a couple of times because deck.gl / react-map-gl
  // doesn't fire onLoad through our current MapBase plumbing for this dynamic
  // import path, and the imperative handle is established after the first
  // paint. A short retry loop is simpler and more reliable than threading an
  // onLoad prop through the dynamic boundary.
  // -------------------------------------------------------------------------
  const initialFlyDoneRef = useRef(false);
  useEffect(() => {
    if (initialFlyDoneRef.current) return;
    const first = milestones[0];
    if (!first?.cameraTarget) {
      // No camera target — nothing to do.
      initialFlyDoneRef.current = true;
      return;
    }
    let attempts = 0;
    const tryFly = () => {
      attempts += 1;
      if (mapRef.current) {
        const { lat, lon, zoom, pitch, bearing } = first.cameraTarget!;
        mapRef.current.flyTo({
          center: [lon, lat],
          zoom,
          pitch: pitch ?? 0,
          bearing: bearing ?? 0,
          duration: 0, // first frame — snap, don't animate
          essential: true,
        });
        initialFlyDoneRef.current = true;
      } else if (attempts < 20) {
        window.setTimeout(tryFly, 150);
      }
    };
    tryFly();
  }, [milestones]);

  // -------------------------------------------------------------------------
  // Pre-compute which waypoint ids are "milestone homes" so a click on one
  // also seeks the scrubber.
  // -------------------------------------------------------------------------
  const waypointToMilestoneIndex = useMemo<Map<string, number>>(() => {
    const m = new Map<string, number>();
    milestones.forEach((milestone, idx) => {
      if (milestone.focusWaypointId && !m.has(milestone.focusWaypointId)) {
        m.set(milestone.focusWaypointId, idx);
      }
    });
    return m;
  }, [milestones]);

  // -------------------------------------------------------------------------
  // Waypoint click — set active + (if it homes a milestone) seek the scrubber.
  // -------------------------------------------------------------------------
  const handleWaypointClick = useCallback(
    (id: string) => {
      setActiveWaypointId(id);
      const targetIndex = waypointToMilestoneIndex.get(id);
      if (targetIndex !== undefined && targetIndex !== currentIndex) {
        seekTo(targetIndex);
      }
    },
    [setActiveWaypointId, waypointToMilestoneIndex, currentIndex, seekTo],
  );

  // -------------------------------------------------------------------------
  // Hover — translate deck.gl PickingInfo into a tooltip payload.
  // -------------------------------------------------------------------------
  const handleFeatureHover = useCallback((info: PickingInfo | null) => {
    if (!info) {
      setTooltip(null);
      return;
    }
    const next = pickingInfoToTooltip(info);
    setTooltip(next);
  }, []);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // A visually-hidden heading anchors the dialog's accessible name (preferred
  // over aria-label so the announcement is identical to what a sighted user
  // would read if the heading were shown).
  const dialogTitleId = 'project-simulation-dialog-title';

  // Loading announcement — true while core alignment GeoJSON is still null.
  const isLoadingGeo = !alignmentGeoJson || !historicGeoJson || !sacGeoJson || !spaGeoJson || !nhaGeoJson;
  const loadingMessage = isLoadingGeo ? 'Map data loading.' : 'Map ready.';

  // Whether any context layer is opted-in AND has data ready
  const hasContextData = !!(railGeoJson || motorwaysGeoJson || citiesGeoJson || countiesGeoJson);

  return (
    <FocusTrap active>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100,
          background: 'var(--codex-parchment, #e8dcc4)',
        }}
      >
        {/* Visually-hidden heading: provides the dialog's accessible name and
            a stable focus target. */}
        <h2
          id={dialogTitleId}
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: 'hidden',
            clip: 'rect(0,0,0,0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          Interactive simulation: {project.name}
        </h2>

        {/* Polite announcement of map-data loading state. */}
        <LiveRegion message={loadingMessage} />

        {/* ---------------------------------------------------------------- */}
        {/* Close button                                                      */}
        {/* ---------------------------------------------------------------- */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close simulation"
          // Tailwind focus-visible utilities supply a high-contrast outline
          // when the user reaches the button by keyboard.
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
          style={{
            position: 'absolute',
            top: '1rem',
            left: '1rem',
            zIndex: 110,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            // Minimum 44×44 touch target (WCAG 2.5.5 AAA).
            minWidth: 44,
            minHeight: 44,
            padding: '0.5rem 0.9rem',
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: '0.72rem',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--codex-ink, #1c1612)',
            background: 'var(--codex-parchment, #e8dcc4)',
            border: '1px solid var(--codex-gold, #a67c2a)',
            borderRadius: '4px',
            cursor: 'pointer',
            boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
          }}
        >
          <span aria-hidden="true">✕</span>
          Exit
        </button>

        {/* ---------------------------------------------------------------- */}
        {/* Top-right toolbar: ACCESS proxy + biodiversity toggle            */}
        {/* ---------------------------------------------------------------- */}
        <div
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            zIndex: 110,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          {/* ACCESS widget proxy — clicks the real trigger in the navbar.
              The a11y-menu panel is position:fixed z-index:9999 so it renders
              above this overlay after the click.
              We stopPropagation + stopImmediatePropagation on the native event
              so the click doesn't bubble to the a11y-menu's document-level
              outside-click handler (which would otherwise close the menu
              immediately after the trigger.click() opens it). */}
          <button
            type="button"
            aria-label="Accessibility and personalisation"
            onClick={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              const trigger = document.querySelector('.a11y-trigger') as HTMLElement | null;
              trigger?.click();
            }}
            className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              minWidth: 44,
              minHeight: 44,
              padding: '0.5rem 0.9rem',
              fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
              fontSize: '0.72rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--codex-ink, #1c1612)',
              background: 'var(--codex-parchment, #e8dcc4)',
              border: '1px solid var(--codex-border, #8c7a5e)',
              borderRadius: '4px',
              cursor: 'pointer',
              boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="4" r="2"/><path d="M12 6v6m0 0l-4 10m4-10l4 10M8 10h8"/>
            </svg>
            Access
          </button>

          {/* Biodiversity toggle */}
          <button
            type="button"
            onClick={() => setShowBiodiversity((v) => !v)}
            aria-pressed={showBiodiversity}
            aria-label={
              showBiodiversity
                ? 'Hide protected areas overlay'
                : 'Show protected areas overlay'
            }
            className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              minWidth: 44,
              minHeight: 44,
              padding: '0.5rem 0.9rem',
              fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
              fontSize: '0.72rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--codex-ink, #1c1612)',
              background: 'var(--codex-parchment, #e8dcc4)',
              border: `1px solid ${showBiodiversity ? 'var(--codex-gold, #a67c2a)' : 'var(--codex-border, #8c7a5e)'}`,
              borderRadius: '4px',
              cursor: 'pointer',
              boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
            }}
          >
            {showBiodiversity ? 'Hide' : 'Show'} protected areas
          </button>

          {/* Context layer toggles — shown only for layers the project opts into */}
          {optedLayers.has('rail-network') && railGeoJson && (
            <button
              type="button"
              onClick={() => setShowContextRail((v) => !v)}
              aria-pressed={showContextRail}
              aria-label={showContextRail ? 'Hide rail network overlay' : 'Show rail network overlay'}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                minWidth: 44, minHeight: 44, padding: '0.5rem 0.75rem',
                fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
                fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase',
                color: 'var(--codex-ink, #1c1612)', background: 'var(--codex-parchment, #e8dcc4)',
                border: `1px solid ${showContextRail ? '#3c5a8c' : 'var(--codex-border, #8c7a5e)'}`,
                borderRadius: '4px', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
              }}
            >
              <span style={{ display: 'inline-block', width: 10, height: 4, background: '#3c5a8c', borderRadius: 1 }} aria-hidden="true" />
              Rail
            </button>
          )}

          {optedLayers.has('motorways') && motorwaysGeoJson && (
            <button
              type="button"
              onClick={() => setShowContextMotorways((v) => !v)}
              aria-pressed={showContextMotorways}
              aria-label={showContextMotorways ? 'Hide motorways overlay' : 'Show motorways overlay'}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                minWidth: 44, minHeight: 44, padding: '0.5rem 0.75rem',
                fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
                fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase',
                color: 'var(--codex-ink, #1c1612)', background: 'var(--codex-parchment, #e8dcc4)',
                border: `1px solid ${showContextMotorways ? '#505050' : 'var(--codex-border, #8c7a5e)'}`,
                borderRadius: '4px', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
              }}
            >
              <span style={{ display: 'inline-block', width: 10, height: 4, background: '#505050', borderRadius: 1 }} aria-hidden="true" />
              Roads
            </button>
          )}

          {optedLayers.has('cities') && citiesGeoJson && (
            <button
              type="button"
              onClick={() => setShowContextCities((v) => !v)}
              aria-pressed={showContextCities}
              aria-label={showContextCities ? 'Hide cities overlay' : 'Show cities overlay'}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                minWidth: 44, minHeight: 44, padding: '0.5rem 0.75rem',
                fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
                fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase',
                color: 'var(--codex-ink, #1c1612)', background: 'var(--codex-parchment, #e8dcc4)',
                border: `1px solid ${showContextCities ? 'var(--codex-border, #8c7a5e)' : 'var(--codex-border, #8c7a5e)'}`,
                borderRadius: '4px', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
              }}
            >
              <span style={{ display: 'inline-block', width: 6, height: 6, background: '#1e1e1e', borderRadius: '50%' }} aria-hidden="true" />
              Cities
            </button>
          )}

          {optedLayers.has('counties') && countiesGeoJson && (
            <button
              type="button"
              onClick={() => setShowContextCounties((v) => !v)}
              aria-pressed={showContextCounties}
              aria-label={showContextCounties ? 'Hide county boundaries overlay' : 'Show county boundaries overlay'}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                minWidth: 44, minHeight: 44, padding: '0.5rem 0.75rem',
                fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
                fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase',
                color: 'var(--codex-ink, #1c1612)', background: 'var(--codex-parchment, #e8dcc4)',
                border: `1px solid ${showContextCounties ? '#8c8c8c' : 'var(--codex-border, #8c7a5e)'}`,
                borderRadius: '4px', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
              }}
            >
              Counties
            </button>
          )}
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Full-viewport map + tooltip                                       */}
        {/* ---------------------------------------------------------------- */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        >
          <SimulationMap
            mapRef={mapRef}
            alignmentGeojson={alignmentGeoJson}
            historicGeojson={historicGeoJson}
            waypoints={project.alignments[0]?.waypoints ?? []}
            activeWaypointId={activeWaypointId}
            showBiodiversity={showBiodiversity}
            sacGeojson={sacGeoJson}
            spaGeojson={spaGeoJson}
            nhaGeojson={nhaGeoJson}
            onWaypointClick={handleWaypointClick}
            alignmentPulseTrigger={currentIndex}
            highlightedAssetIds={highlightedAssetIds}
            onFeatureHover={handleFeatureHover}
            railGeojson={railGeoJson}
            motorwaysGeojson={motorwaysGeoJson}
            citiesGeojson={citiesGeoJson}
            countiesGeojson={countiesGeoJson}
            showContextRail={showContextRail}
            showContextMotorways={showContextMotorways}
            showContextCities={showContextCities}
            showContextCounties={showContextCounties}
            className="w-full h-full"
          />
          {/* Tooltip lives inside the map's positioned wrapper so (x, y) are
              relative to the canvas origin. */}
          <MapTooltip
            visible={!!tooltip}
            x={tooltip?.x ?? 0}
            y={tooltip?.y ?? 0}
            title={tooltip?.title ?? ''}
            subtitle={tooltip?.subtitle}
          />
          {/* OSM attribution — required by ODbL when context layers are visible */}
          {hasContextData && (
            <div
              style={{
                position: 'absolute',
                bottom: '8rem',
                left: '0.5rem',
                zIndex: 50,
                fontSize: '0.58rem',
                color: 'var(--codex-ink-muted, #4a4238)',
                opacity: 0.75,
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            >
              © OpenStreetMap contributors (ODbL)
            </div>
          )}
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Ledger panel (top-right, positioned by LedgerCard itself)         */}
        {/* ---------------------------------------------------------------- */}
        <LedgerCard
          project={project}
          activeMilestoneId={currentMilestone?.id}
        />

        {/* ---------------------------------------------------------------- */}
        {/* Timeline scrubber (bottom strip, positioned by MilestoneScrubber) */}
        {/* ---------------------------------------------------------------- */}
        <MilestoneScrubber
          milestones={milestones}
          currentIndex={currentIndex}
          onSeek={seekTo}
          isPlaying={isPlaying}
          onPlay={play}
          onPause={pause}
        />

        {/* ---------------------------------------------------------------- */}
        {/* Caption strip (very bottom, positioned by CaptionTrack)           */}
        {/* ---------------------------------------------------------------- */}
        <CaptionTrack captionText={captionText} />
      </div>
    </FocusTrap>
  );
}

// ---------------------------------------------------------------------------
// Public component
// ---------------------------------------------------------------------------

export interface ProjectSimulationProps {
  project: Project;
  onClose: () => void;
}

export default function ProjectSimulation({ project, onClose }: ProjectSimulationProps) {
  const [alignmentGeoJson, setAlignmentGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [historicGeoJson, setHistoricGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [sacGeoJson, setSacGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [spaGeoJson, setSpaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [nhaGeoJson, setNhaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);

  // Context layers — lazily fetched only when the project opts in via contextLayers
  const [railGeoJson, setRailGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [motorwaysGeoJson, setMotorwaysGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [citiesGeoJson, setCitiesGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [countiesGeoJson, setCountiesGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);

  useEffect(() => {
    fetchGeoJson('/geodata/rail/navan-rail-epr-2026.geojson').then(setAlignmentGeoJson);
    fetchGeoJson('/geodata/rail/dublin-navan-1958.geojson').then(setHistoricGeoJson);
    fetchGeoJson('/geodata/ireland-sac.geojson').then(setSacGeoJson);
    fetchGeoJson('/geodata/ireland-spa.geojson').then(setSpaGeoJson);
    fetchGeoJson('/geodata/ireland-nha.geojson').then(setNhaGeoJson);

    const wants = new Set(project.contextLayers ?? []);
    if (wants.has('rail-network')) fetchGeoJson(CONTEXT_LAYER_URLS['rail-network']).then(setRailGeoJson);
    if (wants.has('motorways'))    fetchGeoJson(CONTEXT_LAYER_URLS['motorways']).then(setMotorwaysGeoJson);
    if (wants.has('cities'))       fetchGeoJson(CONTEXT_LAYER_URLS['cities']).then(setCitiesGeoJson);
    if (wants.has('counties'))     fetchGeoJson(CONTEXT_LAYER_URLS['counties']).then(setCountiesGeoJson);
  }, [project.id, project.contextLayers]);

  // Stable onClose to avoid re-renders inside SimulationInner
  const stableOnClose = useCallback(onClose, [onClose]);

  return (
    <SimulationProvider project={project}>
      <SimulationInner
        project={project}
        onClose={stableOnClose}
        alignmentGeoJson={alignmentGeoJson}
        historicGeoJson={historicGeoJson}
        sacGeoJson={sacGeoJson}
        spaGeoJson={spaGeoJson}
        nhaGeoJson={nhaGeoJson}
        railGeoJson={railGeoJson}
        motorwaysGeoJson={motorwaysGeoJson}
        citiesGeoJson={citiesGeoJson}
        countiesGeoJson={countiesGeoJson}
      />
    </SimulationProvider>
  );
}
