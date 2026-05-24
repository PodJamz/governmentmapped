'use client';

/**
 * ProjectSimulation — Wave C1
 *
 * Top-level simulation overlay. Mounts a full-viewport interactive view over
 * the project page: map, timeline scrubber, caption strip, and ledger card.
 *
 * GeoJSON is fetched client-side from /public/geodata/ so the static export
 * can serve it without bundling 10 MB+ into the JS chunk.
 *
 * Props:
 *   project  — the Project being simulated
 *   onClose  — called when the user dismisses the overlay
 */

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import type { GeoJSON } from 'geojson';
import type { Project } from '@/types/projects';
import { SimulationProvider, useSimulation } from './SimulationProvider';
import { MilestoneScrubber } from './controls/MilestoneScrubber';
import { CaptionTrack } from './CaptionTrack';
import { LedgerCard } from './ledger/LedgerCard';
import { FocusTrap } from './a11y/FocusTrap';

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
}

function SimulationInner({
  project,
  onClose,
  alignmentGeoJson,
  historicGeoJson,
  sacGeoJson,
  spaGeoJson,
  nhaGeoJson,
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

  return (
    <FocusTrap active>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Interactive simulation: ${project.name}`}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100,
          background: 'var(--codex-parchment, #e8dcc4)',
        }}
      >
        {/* ---------------------------------------------------------------- */}
        {/* Close button                                                      */}
        {/* ---------------------------------------------------------------- */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close simulation"
          style={{
            position: 'absolute',
            top: '1rem',
            left: '1rem',
            zIndex: 110,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.45rem 0.9rem',
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: '0.7rem',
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
        {/* Biodiversity toggle                                               */}
        {/* ---------------------------------------------------------------- */}
        <button
          type="button"
          onClick={() => setShowBiodiversity((v) => !v)}
          aria-pressed={showBiodiversity}
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            zIndex: 110,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.45rem 0.9rem',
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: '0.7rem',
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

        {/* ---------------------------------------------------------------- */}
        {/* Full-viewport map                                                 */}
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
            alignmentGeojson={alignmentGeoJson}
            historicGeojson={historicGeoJson}
            waypoints={project.alignments[0]?.waypoints ?? []}
            activeWaypointId={activeWaypointId}
            showBiodiversity={showBiodiversity}
            sacGeojson={sacGeoJson}
            spaGeojson={spaGeoJson}
            nhaGeojson={nhaGeoJson}
            onWaypointClick={setActiveWaypointId}
            className="w-full h-full"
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

export default function ProjectSimulation({ project, onClose }: ProjectSimulationProps) {
  const [alignmentGeoJson, setAlignmentGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [historicGeoJson, setHistoricGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [sacGeoJson, setSacGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [spaGeoJson, setSpaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [nhaGeoJson, setNhaGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);

  useEffect(() => {
    fetchGeoJson('/geodata/rail/navan-rail-epr-2026.geojson').then(setAlignmentGeoJson);
    fetchGeoJson('/geodata/rail/dublin-navan-1958.geojson').then(setHistoricGeoJson);
    fetchGeoJson('/geodata/ireland-sac.geojson').then(setSacGeoJson);
    fetchGeoJson('/geodata/ireland-spa.geojson').then(setSpaGeoJson);
    fetchGeoJson('/geodata/ireland-nha.geojson').then(setNhaGeoJson);
  }, []);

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
      />
    </SimulationProvider>
  );
}
