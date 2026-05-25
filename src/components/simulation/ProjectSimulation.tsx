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
import type { Project } from '@/types/projects';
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

// Ireland-wide extent for projects that have no geographic alignment data
// (defence policy, education provision, etc.).
const IRELAND_EXTENT: [[number, number], [number, number]] = [
  [-10.6, 51.4],
  [-5.4, 55.5],
];

// ---------------------------------------------------------------------------
// GeoJSON fetch helpers
// ---------------------------------------------------------------------------

// When deployed under 8gi.org/policy/ireland via Vercel rewrite, relative
// /geodata/* URLs would resolve to 8gi.org/geodata/... (not this app).
// NEXT_PUBLIC_ASSET_HOST (set in Vercel to the govmapped deployment URL)
// makes public-folder fetches absolute so they always hit the right origin.
const ASSET_HOST = process.env.NEXT_PUBLIC_ASSET_HOST ?? '';

async function fetchGeoJson(path: string): Promise<GeoJSON.FeatureCollection | null> {
  const url = path.startsWith('http') ? path : `${ASSET_HOST}${path}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as GeoJSON.FeatureCollection;
  } catch {
    return null;
  }
}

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

  // Try the most specific identifier first.
  const title =
    obj.name ??
    propStr('name') ??
    propStr('title') ??
    propStr('designationRef') ??
    'Unnamed feature';

  // Subtitle prefers a human-readable note, falling back to designation /
  // kind so the tooltip is always informative.
  const subtitleParts: string[] = [];
  if (obj.kind) subtitleParts.push(obj.kind);
  if (obj.note) subtitleParts.push(obj.note);
  const designation = propStr('designation');
  const designationRef = propStr('designationRef');
  if (designation && designationRef) {
    subtitleParts.push(`${designation} ${designationRef}`);
  } else if (designation) {
    subtitleParts.push(designation);
  } else if (designationRef) {
    subtitleParts.push(designationRef);
  }
  if (obj.served === false) subtitleParts.push('bypassed by this alignment');

  // Schools layer — enrich with special class count
  const specialClassCount = props['specialClassCount'];
  const isSpecialSchool = props['specialSchoolFlag'];
  if (typeof specialClassCount === 'number') {
    if (isSpecialSchool) {
      subtitleParts.push('Designated special school');
    } else if (specialClassCount > 0) {
      subtitleParts.push(`${specialClassCount} sanctioned special class${specialClassCount !== 1 ? 'es' : ''} (NCSE 2024/25)`);
    } else {
      subtitleParts.push('No sanctioned special classes');
    }
    const county = propStr('county');
    if (county) subtitleParts.push(county);
  }

  // County choropleth layer — enrich with county stats
  const countyStats = props['_countyStats'] as Record<string, unknown> | null | undefined;
  if (countyStats) {
    const classes = countyStats['sanctionedClasses2024_25'];
    const growth = countyStats['yoyGrowthPct'];
    if (typeof classes === 'number') {
      subtitleParts.push(`${classes} sanctioned classes 2024/25`);
    }
    if (typeof growth === 'number') {
      subtitleParts.push(`+${growth.toFixed(1)}% year-on-year`);
    }
  }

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
  /** Whether this project opted into an alignment layer. */
  alignmentGeoJsonExpected: boolean;
  /** Whether this project opted into a historic alignment layer. */
  historicGeoJsonExpected: boolean;
  /** Whether this project opted into the NPWS biodiversity layers. */
  biodiversityExpected: boolean;
  /** Primary school points GeoJSON. */
  primarySchoolsGeoJson: GeoJSON.FeatureCollection | null;
  /** Post-primary school points GeoJSON. */
  postPrimarySchoolsGeoJson: GeoJSON.FeatureCollection | null;
  /** County statistics GeoJSON (NCSE data). */
  countyStatsGeoJson: GeoJSON.FeatureCollection | null;
  /** County polygon GeoJSON (26 RoI counties). */
  countiesGeoJson: GeoJSON.FeatureCollection | null;
  /** Whether this project opted into the schools layer. */
  schoolsExpected: boolean;
  /** Whether this project opted into the county choropleth. */
  countyChoroplethExpected: boolean;
  // Context overlay data
  railGeoJson: GeoJSON.FeatureCollection | null;
  motorwaysGeoJson: GeoJSON.FeatureCollection | null;
  citiesGeoJson: GeoJSON.FeatureCollection | null;
  contextCountiesGeoJson: GeoJSON.FeatureCollection | null;
  /** Which context layers the project opted into. */
  contextLayerKeys: import('@/types/projects').ContextLayerKey[];
}

function SimulationInner({
  project,
  onClose,
  alignmentGeoJson,
  historicGeoJson,
  sacGeoJson,
  spaGeoJson,
  nhaGeoJson,
  alignmentGeoJsonExpected,
  historicGeoJsonExpected,
  biodiversityExpected,
  primarySchoolsGeoJson,
  postPrimarySchoolsGeoJson,
  countyStatsGeoJson,
  countiesGeoJson,
  schoolsExpected,
  countyChoroplethExpected,
  railGeoJson,
  motorwaysGeoJson,
  citiesGeoJson,
  contextCountiesGeoJson,
  contextLayerKeys,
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
  const [showSchools, setShowSchools] = useState(true);
  const [showCountyChoropleth, setShowCountyChoropleth] = useState(true);
  const [showRail, setShowRail] = useState(true);
  const [showMotorways, setShowMotorways] = useState(true);
  const [showCities, setShowCities] = useState(true);
  const [showContextCounties, setShowContextCounties] = useState(true);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [highlightedAssetIds, setHighlightedAssetIds] = useState<string[]>([]);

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
    // Intentional setState in effect: we're synchronising local UI state with
    // a prop-derived value computed from the *current milestone object*, not
    // from any state we own. Disabling the rule locally with rationale.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightedAssetIds(currentMilestone.focusAssetIds ?? []);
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

  // Loading announcement — true while any geodata layer the project opted into
  // is still null. Projects with no alignment / biodiversity layers are never
  // in the loading state.
  const expectsAlignment = Boolean(alignmentGeoJsonExpected);
  const expectsHistoric = Boolean(historicGeoJsonExpected);
  const expectsBiodiversity = Boolean(biodiversityExpected);
  const isLoadingGeo =
    (expectsAlignment && !alignmentGeoJson) ||
    (expectsHistoric && !historicGeoJson) ||
    (expectsBiodiversity && (!sacGeoJson || !spaGeoJson || !nhaGeoJson)) ||
    (schoolsExpected && !primarySchoolsGeoJson) ||
    (countyChoroplethExpected && !countyStatsGeoJson);
  const loadingMessage = isLoadingGeo
    ? 'Map data loading.'
    : 'Map ready.';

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

          {/* Biodiversity toggle — only render when the project opted in */}
          {biodiversityExpected && (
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
          )}

          {/* Schools toggle — only render when the project opted in */}
          {schoolsExpected && (
          <button
            type="button"
            onClick={() => setShowSchools((v) => !v)}
            aria-pressed={showSchools}
            aria-label={showSchools ? 'Hide schools overlay' : 'Show schools overlay'}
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
              border: `1px solid ${showSchools ? 'var(--codex-gold, #a67c2a)' : 'var(--codex-border, #8c7a5e)'}`,
              borderRadius: '4px',
              cursor: 'pointer',
              boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
            }}
          >
            {showSchools ? 'Hide' : 'Show'} schools
          </button>
          )}

          {/* County choropleth toggle */}
          {countyChoroplethExpected && (
          <button
            type="button"
            onClick={() => setShowCountyChoropleth((v) => !v)}
            aria-pressed={showCountyChoropleth}
            aria-label={showCountyChoropleth ? 'Hide county data overlay' : 'Show county data overlay'}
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
              border: `1px solid ${showCountyChoropleth ? 'var(--codex-gold, #a67c2a)' : 'var(--codex-border, #8c7a5e)'}`,
              borderRadius: '4px',
              cursor: 'pointer',
              boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
            }}
          >
            {showCountyChoropleth ? 'Hide' : 'Show'} county data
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
            showBiodiversity={biodiversityExpected && showBiodiversity}
            sacGeojson={sacGeoJson}
            spaGeojson={spaGeoJson}
            nhaGeojson={nhaGeoJson}
            onWaypointClick={handleWaypointClick}
            alignmentPulseTrigger={currentIndex}
            highlightedAssetIds={highlightedAssetIds}
            onFeatureHover={handleFeatureHover}
            className="w-full h-full"
            extent={alignmentGeoJsonExpected ? undefined : IRELAND_EXTENT}
            primarySchoolsGeojson={primarySchoolsGeoJson}
            postPrimarySchoolsGeojson={postPrimarySchoolsGeoJson}
            showSchools={schoolsExpected && showSchools}
            countiesGeojson={countiesGeoJson ?? contextCountiesGeoJson}
            countyStatsGeojson={countyStatsGeoJson}
            showCountyChoropleth={countyChoroplethExpected && showCountyChoropleth}
            railGeojson={railGeoJson}
            motorwaysGeojson={motorwaysGeoJson}
            citiesGeojson={citiesGeoJson}
            showRail={contextLayerKeys.includes('rail-network') && showRail}
            showMotorways={contextLayerKeys.includes('motorways') && showMotorways}
            showCities={contextLayerKeys.includes('cities') && showCities}
            showContextCounties={contextLayerKeys.includes('counties') && showContextCounties}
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

/**
 * Per-project geodata configuration. Each project opts in to the layers it
 * needs — projects without rail / biodiversity data simply omit them. Until
 * this was project-keyed, every simulation (defence, special education, etc.)
 * was fetching the Navan rail alignment by default and bleeding it into the
 * map.
 */
const PROJECT_GEODATA: Record<
  string,
  {
    alignmentUrl?: string;
    historicUrl?: string;
    /** Show NPWS SAC/SPA/NHA polygons. Defaults to false. */
    biodiversity?: boolean;
    /** Primary school points GeoJSON URL. */
    primarySchoolsUrl?: string;
    /** Post-primary school points GeoJSON URL. */
    postPrimarySchoolsUrl?: string;
    /** County statistics GeoJSON URL (NCSE data, null geometry). */
    countyStatsUrl?: string;
    /** National context overlay keys to fetch (rail-network, motorways, cities, counties). */
    contextLayers?: import('@/types/projects').ContextLayerKey[];
  }
> = {
  'navan-rail': {
    alignmentUrl: '/geodata/rail/navan-rail-epr-2026.geojson',
    historicUrl: '/geodata/rail/dublin-navan-1958.geojson',
    biodiversity: true,
    contextLayers: ['rail-network', 'cities', 'counties'],
  },
  'special-education-classes': {
    primarySchoolsUrl: '/geodata/education/schools-primary.geojson',
    postPrimarySchoolsUrl: '/geodata/education/schools-postprimary.geojson',
    countyStatsUrl: '/geodata/education/waiting-list-by-county.json',
  },
};

export default function ProjectSimulation({ project, onClose }: ProjectSimulationProps) {
  const geoConfig = PROJECT_GEODATA[project.id] ?? {};

  const [alignmentGeoJson, setAlignmentGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [historicGeoJson, setHistoricGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [sacGeoJson, setSacGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [spaGeoJson, setSpaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [nhaGeoJson, setNhaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [primarySchoolsGeoJson, setPrimarySchoolsGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [postPrimarySchoolsGeoJson, setPostPrimarySchoolsGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [countyStatsGeoJson, setCountyStatsGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [countiesGeoJson, setCountiesGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  // Context overlay layers
  const [railGeoJson, setRailGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [motorwaysGeoJson, setMotorwaysGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [citiesGeoJson, setCitiesGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [contextCountiesGeoJson, setContextCountiesGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);

  const ctxLayers = geoConfig.contextLayers ?? [];

  useEffect(() => {
    if (geoConfig.alignmentUrl) {
      fetchGeoJson(geoConfig.alignmentUrl).then(setAlignmentGeoJson);
    }
    if (geoConfig.historicUrl) {
      fetchGeoJson(geoConfig.historicUrl).then(setHistoricGeoJson);
    }
    if (geoConfig.biodiversity) {
      fetchGeoJson('/geodata/ireland-sac.geojson').then(setSacGeoJson);
      fetchGeoJson('/geodata/ireland-spa.geojson').then(setSpaGeoJson);
      fetchGeoJson('/geodata/ireland-nha.geojson').then(setNhaGeoJson);
    }
    if (geoConfig.primarySchoolsUrl) {
      fetchGeoJson(geoConfig.primarySchoolsUrl).then(setPrimarySchoolsGeoJson);
    }
    if (geoConfig.postPrimarySchoolsUrl) {
      fetchGeoJson(geoConfig.postPrimarySchoolsUrl).then(setPostPrimarySchoolsGeoJson);
    }
    if (geoConfig.countyStatsUrl) {
      fetchGeoJson(geoConfig.countyStatsUrl).then(setCountyStatsGeoJson);
      // Also load county polygons for choropleth join
      fetchGeoJson('/geodata/places/counties.geojson').then(setCountiesGeoJson);
    }
    // Context overlay layers — only fetch what the project opted into
    if (ctxLayers.includes('rail-network')) {
      fetchGeoJson('/geodata/transport/rail-network.geojson').then(setRailGeoJson);
    }
    if (ctxLayers.includes('motorways')) {
      fetchGeoJson('/geodata/transport/motorways.geojson').then(setMotorwaysGeoJson);
    }
    if (ctxLayers.includes('cities')) {
      fetchGeoJson('/geodata/places/cities.geojson').then(setCitiesGeoJson);
    }
    if (ctxLayers.includes('counties')) {
      fetchGeoJson('/geodata/places/counties.geojson').then(setContextCountiesGeoJson);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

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
        alignmentGeoJsonExpected={Boolean(geoConfig.alignmentUrl)}
        historicGeoJsonExpected={Boolean(geoConfig.historicUrl)}
        biodiversityExpected={Boolean(geoConfig.biodiversity)}
        primarySchoolsGeoJson={primarySchoolsGeoJson}
        postPrimarySchoolsGeoJson={postPrimarySchoolsGeoJson}
        countyStatsGeoJson={countyStatsGeoJson}
        countiesGeoJson={countiesGeoJson}
        schoolsExpected={Boolean(geoConfig.primarySchoolsUrl)}
        countyChoroplethExpected={Boolean(geoConfig.countyStatsUrl)}
        railGeoJson={railGeoJson}
        motorwaysGeoJson={motorwaysGeoJson}
        citiesGeoJson={citiesGeoJson}
        contextCountiesGeoJson={contextCountiesGeoJson}
        contextLayerKeys={ctxLayers}
      />
    </SimulationProvider>
  );
}
