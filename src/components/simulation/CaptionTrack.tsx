"use client";

/**
 * CaptionTrack — A4 narration primitive.
 *
 * Always-visible caption strip pinned to the bottom of the viewport. Captions
 * are never hidden or optional — they serve as the single source of truth for
 * both deaf users (primary caption surface) and sighted users (ambient
 * narration confirmation).
 *
 * Styling: codex parchment background, Cinzel display font, gold top border.
 * Animation: soft fade between caption changes, bypassed when the user has
 * `prefers-reduced-motion: reduce` set (via the A3 useReducedMotion hook).
 *
 * Wave C1 (SimulationProvider) will wrap callers and feed `captionText` from
 * its context. Until then callers pass it directly from useNarration.
 */

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/simulation/useReducedMotion";
import { LiveRegion } from "@/components/simulation/a11y/LiveRegion";

interface CaptionTrackProps {
  /** Current caption text. Empty string renders an invisible (but mounted) strip. */
  captionText: string;
  /** Additional classes for the outer wrapper. */
  className?: string;
}

const FADE_MS = 180;

export function CaptionTrack({ captionText, className }: CaptionTrackProps) {
  const reducedMotion = useReducedMotion();

  const [displayedText, setDisplayedText] = useState(captionText);
  const [visible, setVisible] = useState(true);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayedText(captionText);
      setVisible(true);
      return;
    }

    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    setVisible(false);
    fadeTimerRef.current = setTimeout(() => {
      setDisplayedText(captionText);
      setVisible(true);
    }, FADE_MS);

    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, [captionText, reducedMotion]);

  return (
    <>
      <LiveRegion message={captionText} />
      <div
        role="region"
        aria-label="Narration captions"
        className={className}
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 40,
          backgroundColor: "var(--codex-parchment, #e8dcc4)",
          borderTop: "2px solid var(--codex-gold, #a67c2a)",
          padding: "0.55rem 1.25rem 0.65rem",
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
            fontSize: "0.78rem",
            letterSpacing: "0.06em",
            lineHeight: "1.55",
            color: "var(--codex-ink, #1c1612)",
            margin: 0,
            minHeight: "1.2em",
            opacity: reducedMotion ? 1 : visible ? 1 : 0,
            transition: reducedMotion ? "none" : `opacity ${FADE_MS}ms ease`,
            textAlign: "center",
          }}
        >
          {displayedText}
        </p>
      </div>
    </>
  );
}
