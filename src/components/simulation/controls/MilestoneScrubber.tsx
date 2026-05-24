'use client';

/**
 * MilestoneScrubber — B2 time-control component.
 *
 * A fixed bottom strip (just above the A4 CaptionTrack at z-index 40) that
 * lets users step through a project's milestone history. Features:
 *
 * - Labeled range slider (0 → milestones.length - 1)
 * - Prev / Next arrow buttons
 * - Play / Pause toggle
 * - Current milestone label (date + title, Cinzel small-caps)
 * - ARIA live region for screen-reader announcements
 * - Keyboard shortcuts registered via useKeyboardShortcuts (A3)
 * - Reduced-motion: disables range-thumb transition when prefers-reduced-motion
 *
 * Focus guard: keyboard shortcuts only fire when focus is on the body or
 * within the scrubber itself, so they don't hijack arrow navigation inside
 * other interactive elements (maps, modals, etc.).
 */

import React, { useCallback, useEffect, useId, useRef } from 'react';
import type { ProjectMilestone } from '@/types/projects';
import { useKeyboardShortcuts } from '@/hooks/simulation/useKeyboardShortcuts';
import { useReducedMotion } from '@/hooks/simulation/useReducedMotion';
import { LiveRegion } from '@/components/simulation/a11y/LiveRegion';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface MilestoneScrubberProps {
  milestones: ProjectMilestone[];
  currentIndex: number;
  onSeek: (index: number) => void;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  className?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Clamp a number between min and max (inclusive). */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MilestoneScrubber({
  milestones,
  currentIndex,
  onSeek,
  isPlaying,
  onPlay,
  onPause,
  className,
}: MilestoneScrubberProps) {
  const reducedMotion = useReducedMotion();
  const { registerShortcut, unregisterShortcut } = useKeyboardShortcuts();
  const scrubberRef = useRef<HTMLDivElement>(null);
  const labelId = useId();

  const lastIndex = Math.max(0, milestones.length - 1);
  const currentMilestone = milestones[currentIndex] ?? null;

  // ---------------------------------------------------------------------------
  // Focus guard: only fire shortcuts when focus is on body or within this
  // component. useKeyboardShortcuts registers a global handler that already
  // skips text inputs — this guard adds a finer check so arrow keys don't
  // interfere when the user focuses a map or modal.
  // ---------------------------------------------------------------------------

  const isFocusAllowed = useCallback((): boolean => {
    const active = document.activeElement;
    if (!active || active === document.body) return true;
    if (scrubberRef.current && scrubberRef.current.contains(active)) return true;
    return false;
  }, []);

  // ---------------------------------------------------------------------------
  // Seek helpers (stable references, safe for useEffect deps)
  // ---------------------------------------------------------------------------

  const seekPrev = useCallback(() => {
    if (!isFocusAllowed()) return;
    onSeek(clamp(currentIndex - 1, 0, lastIndex));
  }, [isFocusAllowed, onSeek, currentIndex, lastIndex]);

  const seekNext = useCallback(() => {
    if (!isFocusAllowed()) return;
    onSeek(clamp(currentIndex + 1, 0, lastIndex));
  }, [isFocusAllowed, onSeek, currentIndex, lastIndex]);

  const seekFirst = useCallback(() => {
    if (!isFocusAllowed()) return;
    onSeek(0);
  }, [isFocusAllowed, onSeek]);

  const seekLast = useCallback(() => {
    if (!isFocusAllowed()) return;
    onSeek(lastIndex);
  }, [isFocusAllowed, onSeek, lastIndex]);

  const togglePlay = useCallback(() => {
    if (!isFocusAllowed()) return;
    if (isPlaying) {
      onPause();
    } else {
      onPlay();
    }
  }, [isFocusAllowed, isPlaying, onPlay, onPause]);

  // ---------------------------------------------------------------------------
  // Keyboard shortcut registration
  // ---------------------------------------------------------------------------

  useEffect(() => {
    registerShortcut({ key: 'ArrowLeft',  handler: seekPrev,  description: 'Previous milestone' });
    registerShortcut({ key: 'ArrowRight', handler: seekNext,  description: 'Next milestone' });
    registerShortcut({ key: ' ',          handler: togglePlay, description: 'Play / pause' });
    registerShortcut({ key: 'Home',       handler: seekFirst, description: 'First milestone' });
    registerShortcut({ key: 'End',        handler: seekLast,  description: 'Last milestone' });

    return () => {
      unregisterShortcut('ArrowLeft');
      unregisterShortcut('ArrowRight');
      unregisterShortcut(' ');
      unregisterShortcut('Home');
      unregisterShortcut('End');
    };
    // Re-register whenever the handlers change (which happens when currentIndex
    // or isPlaying change, because those are captured in the callbacks).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekPrev, seekNext, seekFirst, seekLast, togglePlay, registerShortcut, unregisterShortcut]);

  // ---------------------------------------------------------------------------
  // Derived display values
  // ---------------------------------------------------------------------------

  const milestoneLabel = currentMilestone
    ? `${currentMilestone.date} — ${currentMilestone.title}`
    : '';

  const liveMessage = currentMilestone
    ? `Milestone ${currentIndex + 1} of ${milestones.length}: ${currentMilestone.date}, ${currentMilestone.title}`
    : '';

  // ---------------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------------

  // Buttons sized to comfortably exceed the WCAG 2.5.5 AA minimum target size
  // (24×24) and the WCAG 2.5.8 minimum (24×24). 40×40 also keeps us close to the
  // 44×44 AAA enhanced touch target without overflowing the scrubber strip.
  const btnStyle: React.CSSProperties = {
    width: 40,
    height: 40,
    border: '1px solid var(--codex-border)',
    borderRadius: 3,
    background: 'var(--codex-parchment)',
    color: 'var(--codex-ink)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
    fontSize: '0.85rem',
    flexShrink: 0,
    padding: 0,
  };

  // Disabled visual treatment for prev/next at timeline ends.
  const disabledBtnStyle: React.CSSProperties = {
    ...btnStyle,
    cursor: 'not-allowed',
    opacity: 0.45,
  };

  const rangeStyle: React.CSSProperties = {
    accentColor: 'var(--codex-gold)',
    width: '100%',
    cursor: 'pointer',
    // Suppress the thumb transition when reduced motion is requested.
    transition: reducedMotion ? 'none' : undefined,
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (milestones.length === 0) return null;

  return (
    <>
      {/* ARIA live region — always mounted, announces milestone changes */}
      <LiveRegion message={liveMessage} />

      <div
        ref={scrubberRef}
        role="region"
        aria-label="Milestone timeline scrubber"
        className={className}
        style={{
          position: 'fixed',
          bottom: '3.5rem',
          left: 0,
          right: 0,
          zIndex: 39,
          backgroundColor: 'var(--codex-parchment-mid, #dccfaf)',
          borderTop: '1px solid var(--codex-border)',
          padding: '0.4rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
        }}
      >
        {/* ----------------------------------------------------------------
            Top row: play button, prev/next buttons, range slider
        ----------------------------------------------------------------- */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          {/* Play / Pause — aria-pressed reflects play state for AT users.
              aria-label flips so the announced action matches the next press. */}
          <button
            type="button"
            aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
            aria-pressed={isPlaying}
            onClick={isPlaying ? onPause : onPlay}
            className={!isPlaying ? 'codex-glow-pulse' : undefined}
            style={btnStyle}
          >
            <span aria-hidden="true">{isPlaying ? '⏸' : '▶'}</span>
          </button>

          {/* Prev */}
          <button
            type="button"
            aria-label="Previous milestone"
            onClick={() => onSeek(clamp(currentIndex - 1, 0, lastIndex))}
            disabled={currentIndex <= 0}
            style={currentIndex <= 0 ? disabledBtnStyle : btnStyle}
          >
            <span aria-hidden="true">◀</span>
          </button>

          {/* Range slider — aria-valuetext announces the human-readable
              "<index> of <total>: <date>, <title>" so AT users hear the
              full milestone context, not just the numeric index. */}
          <input
            id={labelId}
            type="range"
            min={0}
            max={lastIndex}
            step={1}
            value={currentIndex}
            aria-label="Milestone timeline"
            aria-valuemin={0}
            aria-valuemax={lastIndex}
            aria-valuenow={currentIndex}
            aria-valuetext={
              currentMilestone
                ? `Milestone ${currentIndex + 1} of ${milestones.length}: ${currentMilestone.date}, ${currentMilestone.title}`
                : ''
            }
            onChange={(e) => onSeek(Number(e.target.value))}
            style={rangeStyle}
          />

          {/* Next */}
          <button
            type="button"
            aria-label="Next milestone"
            onClick={() => onSeek(clamp(currentIndex + 1, 0, lastIndex))}
            disabled={currentIndex >= lastIndex}
            style={currentIndex >= lastIndex ? disabledBtnStyle : btnStyle}
          >
            <span aria-hidden="true">▶</span>
          </button>
        </div>

        {/* ----------------------------------------------------------------
            Bottom row: milestone label
        ----------------------------------------------------------------- */}
        <div
          style={{
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: '0.68rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--codex-ink-muted, #4a4238)',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            maxWidth: '40vw',
            fontVariant: 'small-caps',
          }}
          title={milestoneLabel}
        >
          {milestoneLabel}
        </div>
      </div>
    </>
  );
}
