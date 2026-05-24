'use client';

/**
 * MapTooltip — Wave E1
 *
 * Lightweight, absolutely-positioned tooltip rendered above the map canvas to
 * surface the name + key fact of whatever feature the cursor is hovering
 * (alignment line, waypoint, biodiversity polygon).
 *
 * Style: codex parchment background, gold border, Cinzel title, Cormorant
 * subtitle. `pointer-events: none` so it never intercepts map events.
 *
 * Hidden entirely when `visible` is false (returns null), avoiding stray DOM
 * nodes when no hover is active.
 */

import React from 'react';

export interface MapTooltipProps {
  /** Whether the tooltip is currently visible. */
  visible: boolean;
  /** Pixel x coordinate within the map canvas (deck.gl `info.x`). */
  x: number;
  /** Pixel y coordinate within the map canvas (deck.gl `info.y`). */
  y: number;
  /** Primary line — typically the feature name. */
  title: string;
  /** Optional secondary line — e.g. designation reference or kind. */
  subtitle?: string;
}

/**
 * Renders a tooltip card at (x, y) relative to its positioned parent.
 *
 * @example
 * <MapTooltip
 *   visible={!!tooltip}
 *   x={tooltip?.x ?? 0}
 *   y={tooltip?.y ?? 0}
 *   title={tooltip?.title ?? ''}
 *   subtitle={tooltip?.subtitle}
 * />
 */
export function MapTooltip({ visible, x, y, title, subtitle }: MapTooltipProps) {
  if (!visible) return null;

  return (
    <div
      role="tooltip"
      aria-hidden="true"
      style={{
        position: 'absolute',
        // Offset slightly so the cursor doesn't sit on top of the tooltip
        left: x + 12,
        top: y + 12,
        zIndex: 50,
        pointerEvents: 'none',
        minWidth: '8rem',
        maxWidth: '18rem',
        padding: '0.4rem 0.6rem',
        background: 'var(--codex-parchment, #e8dcc4)',
        border: '1px solid var(--codex-gold, #a67c2a)',
        borderRadius: '3px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
        color: 'var(--codex-ink, #1c1612)',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-cinzel, "Cinzel", serif)',
          fontSize: '0.72rem',
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          lineHeight: 1.2,
        }}
      >
        {title}
      </div>
      {subtitle ? (
        <div
          style={{
            marginTop: '0.15rem',
            fontFamily: 'var(--font-cormorant, "Cormorant Garamond", serif)',
            fontSize: '0.85rem',
            fontStyle: 'italic',
            lineHeight: 1.25,
            color: 'var(--codex-ink-muted, #4a3e30)',
          }}
        >
          {subtitle}
        </div>
      ) : null}
    </div>
  );
}

export default MapTooltip;
