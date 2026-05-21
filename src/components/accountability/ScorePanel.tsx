"use client";

import { useState } from "react";
import type { AccountabilityScore } from "@/types/accountability";
import {
  getCommitment,
  governmentScore,
  humanise,
  scoreEntityLabel,
  scoresByType,
} from "@/lib/accountability-data";
import { StatusBadge } from "./StatusBadge";

/** Format a [0,1] rate as a percentage string. */
function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/** A circular delivery-rate gauge tinted from red (0) to green (1). */
function Gauge({ rate, size = 72 }: { rate: number; size?: number }) {
  const hue = Math.round(rate * 120); // 0 red -> 120 green
  const colour = `hsl(${hue} 55% 42%)`;
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Delivery rate ${pct(rate)}`}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--codex-border)"
        strokeWidth={6}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={colour}
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={`${circ * rate} ${circ}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-[family-name:var(--font-cormorant)] font-semibold"
        fill="var(--codex-ink)"
        fontSize={size * 0.26}
      >
        {pct(rate)}
      </text>
    </svg>
  );
}

type ScoreCardProps = {
  score: AccountabilityScore;
  /** Render with a larger gauge / heading (used for the government score). */
  prominent?: boolean;
};

/**
 * A single decomposable score card. Clicking it reveals the per-commitment
 * `breakdown` that produced the delivery rate. Covers the decomposable-score
 * requirement of issue #15.
 */
export function ScoreCard({ score, prominent }: ScoreCardProps) {
  const [open, setOpen] = useState(false);
  const counted = score.breakdown.filter((b) => b.counted);

  return (
    <article className="codex-frame rounded-none p-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 text-left"
      >
        <Gauge rate={score.deliveryRate} size={prominent ? 88 : 64} />
        <div className="min-w-0 flex-1">
          <h3
            className={
              "font-[family-name:var(--font-cormorant)] font-semibold leading-snug text-[var(--codex-ink)] " +
              (prominent ? "text-xl" : "text-base")
            }
          >
            {scoreEntityLabel(score)}
          </h3>
          <p className="codex-label mt-0.5">{humanise(score.entityType)} · delivery</p>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--codex-ink-muted)]">
            <span>On track {pct(score.onTrackRate)}</span>
            <span>Coverage {pct(score.coverage)}</span>
            <span>{score.commitmentCount} commitments</span>
          </div>
        </div>
        <span className="codex-label shrink-0">{open ? "−" : "+"}</span>
      </button>

      {open && (
        <div className="mt-3 border-t border-[var(--codex-border)] pt-3">
          <p className="codex-footnote mb-2">
            Delivery rate decomposes into {counted.length} counted commitment
            {counted.length === 1 ? "" : "s"} (of {score.breakdown.length}). Method{" "}
            {score.methodologyVersion}, as of {score.asOf}.
          </p>
          <ul className="space-y-1.5 text-sm">
            {score.breakdown.map((row) => {
              const commitment = getCommitment(row.commitmentId);
              return (
                <li
                  key={row.commitmentId}
                  className={
                    "rounded-sm border border-[var(--codex-border)] px-2 py-1.5 " +
                    (row.counted ? "" : "opacity-55")
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--codex-ink)]">
                      {commitment?.title ?? row.commitmentId}
                    </span>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[var(--codex-ink-muted)]">
                    <span>value {row.value.toFixed(2)}</span>
                    <span>weight {row.weight}</span>
                    <span>{row.counted ? "counted" : "excluded"}</span>
                    {row.note && <span className="italic">{row.note}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

/**
 * The scores surface: the headline government delivery score plus the per-body
 * and per-party breakdown, each independently decomposable. Covers issue #15.
 */
export function ScorePanel() {
  const gov = governmentScore();
  const bodyScores = scoresByType("body").sort((a, b) => b.deliveryRate - a.deliveryRate);
  const partyScores = scoresByType("party").sort((a, b) => b.deliveryRate - a.deliveryRate);

  return (
    <div className="space-y-5">
      {gov && (
        <section>
          <p className="codex-label mb-2">Government delivery</p>
          <ScoreCard score={gov} prominent />
        </section>
      )}

      <section>
        <p className="codex-label mb-2">By party ({partyScores.length})</p>
        <div className="grid gap-3 lg:grid-cols-2">
          {partyScores.map((s) => (
            <ScoreCard key={`party-${s.entityId}`} score={s} />
          ))}
        </div>
      </section>

      <section>
        <p className="codex-label mb-2">By department / body ({bodyScores.length})</p>
        <div className="grid gap-3 lg:grid-cols-2">
          {bodyScores.map((s) => (
            <ScoreCard key={`body-${s.entityId}`} score={s} />
          ))}
        </div>
      </section>

      <p className="codex-footnote">
        Scores are deterministic and rules-based. Click any card to trace a number back to the
        commitments that produced it. See data/accountability/scoring-methodology.md.
      </p>
    </div>
  );
}
