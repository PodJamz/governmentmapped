"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type {
  AccountabilityScore,
  DeliveryScore,
  DiligenceScore,
  FiscalStewardshipScore,
  MandateFulfilmentScore,
  ScoreDimension,
} from "@/types/accountability";
import {
  DIMENSION_LABELS,
  diligenceScores,
  fiscalStewardshipScores,
  getBill,
  getBudgetVote,
  getCommitment,
  getDivision,
  getOfficeholder,
  governmentScore,
  humanise,
  mandateFulfilmentScores,
  scoreEntityLabel,
  scoreHeadlineRate,
  scoresByType,
} from "@/lib/accountability-data";
import {
  bodyHref,
  commitmentHref,
  divisionHref,
  methodologyHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import type { AccountabilityFilters } from "./FilterControls";
import { StatusBadge } from "./StatusBadge";

/** Stable route for the entity a score describes, or null for the government score. */
function scoreEntityHref(score: AccountabilityScore): string | null {
  switch (score.entityType) {
    case "party":
      return partyHref(score.entityId);
    case "officeholder":
      return officeholderHref(score.entityId);
    case "body":
      return bodyHref(score.entityId);
    default:
      return null;
  }
}

/** Format a [0,1] rate as a percentage string. */
function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/** Format a euro figure compactly. */
function euro(v: number): string {
  if (v >= 1e9) return `€${(v / 1e9).toFixed(2)}bn`;
  if (v >= 1e6) return `€${(v / 1e6).toFixed(1)}m`;
  return `€${v.toLocaleString()}`;
}

/** Per-dimension accent colour so dimensions are always visually distinct.
   Used for borders / gauge tints (3:1 large-element contrast is enough). */
const DIMENSION_ACCENT: Record<ScoreDimension, string> = {
  delivery: "#3f7d4f",
  diligence: "#3a6ea5",
  "mandate-fulfilment": "#8a5a9e",
  "fiscal-stewardship": "#b07a2c",
};

/** Brighter per-dimension colour for small label text on the dark ink cards
   (the base accents fail AA at small sizes against near-black). */
const DIMENSION_ACCENT_TEXT: Record<ScoreDimension, string> = {
  delivery: "#7fc08e",
  diligence: "#7fb0d8",
  "mandate-fulfilment": "#c79bd6",
  "fiscal-stewardship": "#d9ab63",
};

/** A circular rate gauge tinted from red (0) to green (1). */
function Gauge({
  rate,
  size = 64,
  label,
  dimmed,
}: {
  rate: number;
  size?: number;
  label: string;
  dimmed?: boolean;
}) {
  const hue = Math.round(rate * 120);
  const colour = dimmed ? "var(--codex-ink-muted)" : `hsl(${hue} 55% 42%)`;
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--codex-border)" strokeWidth={6} />
      {!dimmed && (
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
      )}
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-[family-name:var(--font-cormorant)] font-semibold"
        fill="var(--codex-ink)"
        fontSize={size * (dimmed ? 0.16 : 0.26)}
      >
        {dimmed ? "n/a" : pct(rate)}
      </text>
    </svg>
  );
}

/** A coverage indicator. Coverage 0 is shown honestly as "not yet verifiable". */
function CoverageNote({ score }: { score: AccountabilityScore }) {
  if (score.coverage === 0) {
    return (
      <span className="rounded-sm border border-amber-500/50 bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
        Coverage 0% — not yet verifiable
      </span>
    );
  }
  return (
    <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[11px] text-[var(--codex-ink)]">
      Coverage {pct(score.coverage)}
    </span>
  );
}

// --- per-dimension breakdown rows ------------------------------------------

function DeliveryBreakdown({ score }: { score: DeliveryScore | MandateFulfilmentScore }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {score.breakdown.map((row) => {
        const commitment = getCommitment(row.commitmentId);
        return (
          <li key={row.commitmentId}>
            <Link
              href={commitmentHref(row.commitmentId)}
              className={
                "block rounded-sm border border-[var(--codex-border)] px-2 py-1.5 transition-colors hover:border-[var(--codex-gold)] " +
                (row.counted ? "" : "opacity-55")
              }
            >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2">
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
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function DiligenceBreakdown({ score }: { score: DiligenceScore }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {score.breakdown.map((row) => {
        const division = getDivision(row.divisionId);
        const bill = getBill(division?.billId);
        return (
          <li key={row.divisionId}>
            <Link
              href={divisionHref(row.divisionId)}
              className="block rounded-sm border border-[var(--codex-border)] px-2 py-1.5 transition-colors hover:border-[var(--codex-gold)]"
            >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2">
                {division ? `${division.subject} ${division.date}` : row.divisionId}
              </span>
              <span
                className={
                  "rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide " +
                  (row.value === 1
                    ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
                    : "border-red-500/50 bg-red-600/25 text-red-200")
                }
              >
                {row.vote === "absent" ? "absent" : `voted ${row.vote}`}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[var(--codex-ink-muted)]">
              {division && <span>{humanise(division.chamber)}</span>}
              {bill && <span className="truncate">{bill.title}</span>}
              <span>participation {row.value}</span>
              {row.note && <span className="italic">{row.note}</span>}
            </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function FiscalBreakdown({ score }: { score: FiscalStewardshipScore }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {score.breakdown.map((row) => {
        const vote = getBudgetVote(row.voteId);
        return (
          <li
            key={row.voteId}
            className={
              "rounded-sm border border-[var(--codex-border)] px-2 py-1.5 " +
              (row.counted ? "" : "opacity-70")
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--codex-ink)]">
                {vote ? `Vote ${vote.voteNumber} — ${vote.title} (${vote.fiscalYear})` : row.voteId}
              </span>
              <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[11px]">
                {euro(row.allocation)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[var(--codex-ink-muted)]">
              <span>outturn {row.outturn === null ? "not published" : euro(row.outturn)}</span>
              <span>
                variance {row.variance === null ? "n/a" : pct(row.variance)}
              </span>
              <span>{row.counted ? "counted" : "unverifiable"}</span>
              {row.note && <span className="italic">{row.note}</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// --- generic decomposable score card ---------------------------------------

type ScoreCardProps = {
  score: AccountabilityScore;
  /** Render with a larger gauge / heading. */
  prominent?: boolean;
};

/** Dimension-specific metric chips shown on the card header. */
function MetricChips({ score }: { score: AccountabilityScore }) {
  const chips: string[] = [];
  if (score.dimension === "delivery") {
    chips.push(`On track ${pct(score.onTrackRate)}`, `${score.commitmentCount} commitments`);
  } else if (score.dimension === "diligence") {
    chips.push(`${score.votedCount}/${score.divisionCount} divisions voted`);
  } else if (score.dimension === "mandate-fulfilment") {
    chips.push(`${score.mandateCount} mandates`, `${score.commitmentCount} commitments`);
  } else {
    chips.push(`${score.voteCount} budget votes`, `${score.outturnVoteCount} with outturn`);
  }
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--codex-ink-muted)]">
      {chips.map((c) => (
        <span key={c}>{c}</span>
      ))}
      <CoverageNote score={score} />
    </div>
  );
}

/**
 * A single decomposable score card for any dimension. Clicking it reveals the
 * dimension-correct `breakdown`: commitments for delivery / mandate-fulfilment,
 * divisions for diligence, budget votes for fiscal-stewardship.
 */
export function ScoreCard({ score, prominent }: ScoreCardProps) {
  const [open, setOpen] = useState(false);
  const accent = DIMENSION_ACCENT[score.dimension];
  // Fiscal-stewardship with no coverage has no meaningful rate — show it dimmed.
  const dimmed = score.dimension === "fiscal-stewardship" && score.coverage === 0;
  const rate = scoreHeadlineRate(score);

  const entityHref = scoreEntityHref(score);

  return (
    <article
      className="codex-frame rounded-none p-3"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <div className="flex w-full items-center gap-3">
        <Gauge
          rate={rate}
          size={prominent ? 84 : 64}
          dimmed={dimmed}
          label={`${DIMENSION_LABELS[score.dimension]} rate ${dimmed ? "not yet verifiable" : pct(rate)}`}
        />
        <div className="min-w-0 flex-1">
          <h3
            className={
              "font-[family-name:var(--font-cormorant)] font-semibold leading-snug " +
              (prominent ? "text-xl" : "text-base")
            }
          >
            {entityHref ? (
              <Link
                href={entityHref}
                className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
              >
                {scoreEntityLabel(score)}
              </Link>
            ) : (
              <span className="text-[var(--codex-ink)]">{scoreEntityLabel(score)}</span>
            )}
          </h3>
          <p className="codex-label mt-0.5" style={{ color: DIMENSION_ACCENT_TEXT[score.dimension] }}>
            {humanise(score.entityType)} · {DIMENSION_LABELS[score.dimension]}
          </p>
          <MetricChips score={score} />
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Hide breakdown" : "Show breakdown"}
          className="codex-label shrink-0 rounded-sm border border-[var(--codex-border)] px-2 py-1 hover:border-[var(--codex-gold)]"
        >
          {open ? "−" : "+"}
        </button>
      </div>

      {open && (
        <div className="mt-3 border-t border-[var(--codex-border)] pt-3">
          <p className="codex-footnote mb-2">
            {DIMENSION_LABELS[score.dimension]} decomposes into {score.breakdown.length} row
            {score.breakdown.length === 1 ? "" : "s"}. Method {score.methodologyVersion}, as of{" "}
            {score.asOf}.{" "}
            <Link
              href={methodologyHref}
              className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
            >
              How is this calculated?
            </Link>
          </p>
          {(score.dimension === "delivery" || score.dimension === "mandate-fulfilment") && (
            <DeliveryBreakdown score={score} />
          )}
          {score.dimension === "diligence" && <DiligenceBreakdown score={score} />}
          {score.dimension === "fiscal-stewardship" && <FiscalBreakdown score={score} />}
        </div>
      )}
    </article>
  );
}

// --- the four-dimension scores surface -------------------------------------

const DIMENSIONS: ScoreDimension[] = [
  "delivery",
  "diligence",
  "mandate-fulfilment",
  "fiscal-stewardship",
];

/** True when a party-id key list matches the given party id (null = independent). */
function partyMatches(filters: AccountabilityFilters, partyId: string | null): boolean {
  if (filters.partyIds.length === 0) return true;
  return filters.partyIds.includes(partyId ?? "independent");
}

type Props = {
  /** Shared filter state. The party filter narrows party / officeholder scores. */
  filters: AccountabilityFilters;
};

/**
 * The scores surface. All four dimensions are presented separately — never
 * blended — selectable via dimension tabs. Each score card is independently
 * decomposable and shows its coverage honestly.
 */
export function ScorePanel({ filters }: Props) {
  const [dim, setDim] = useState<ScoreDimension>("delivery");

  const partyFilterActive = filters.partyIds.length > 0;

  const delivery = useMemo(() => {
    const gov = governmentScore();
    let parties = scoresByType("party");
    let officeholders = scoresByType("officeholder");
    const bodies = scoresByType("body");
    if (partyFilterActive) {
      parties = parties.filter((s) => partyMatches(filters, s.entityId));
      officeholders = officeholders.filter((s) =>
        partyMatches(filters, getOfficeholder(s.entityId)?.partyId ?? null),
      );
    }
    return {
      gov,
      parties: [...parties].sort((a, b) => b.deliveryRate - a.deliveryRate),
      bodies: [...bodies].sort((a, b) => b.deliveryRate - a.deliveryRate),
      officeholders: [...officeholders].sort((a, b) => b.deliveryRate - a.deliveryRate),
    };
  }, [filters, partyFilterActive]);

  const diligence = useMemo(() => {
    let list = diligenceScores;
    if (partyFilterActive) {
      list = list.filter((s) => partyMatches(filters, getOfficeholder(s.entityId)?.partyId ?? null));
    }
    return [...list].sort((a, b) => b.participationRate - a.participationRate);
  }, [filters, partyFilterActive]);

  const mandate = useMemo(
    () => [...mandateFulfilmentScores].sort((a, b) => b.fulfilmentRate - a.fulfilmentRate),
    [],
  );
  const fiscal = useMemo(
    () => [...fiscalStewardshipScores].sort((a, b) => b.coverage - a.coverage),
    [],
  );

  const counts: Record<ScoreDimension, number> = {
    delivery:
      (delivery.gov ? 1 : 0) +
      delivery.parties.length +
      delivery.bodies.length +
      delivery.officeholders.length,
    diligence: diligence.length,
    "mandate-fulfilment": mandate.length,
    "fiscal-stewardship": fiscal.length,
  };

  return (
    <div className="space-y-5">
      <nav
        className="flex flex-wrap gap-1.5"
        aria-label="Score dimensions"
      >
        {DIMENSIONS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDim(d)}
            aria-pressed={dim === d}
            className={
              "rounded-sm border px-2.5 py-1.5 font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors " +
              (dim === d
                ? "text-[var(--codex-ink)]"
                : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
            }
            style={
              dim === d
                ? {
                    borderColor: DIMENSION_ACCENT[d],
                    backgroundColor: DIMENSION_ACCENT[d] + "22",
                  }
                : undefined
            }
          >
            {DIMENSION_LABELS[d]} ({counts[d]})
          </button>
        ))}
      </nav>

      <p className="codex-footnote">
        The four dimensions are scored and reported independently — they are never combined
        into one number. Click any card to trace a rate back to the records that produced it.
      </p>

      {dim === "delivery" && (
        <div className="space-y-5">
          {delivery.gov && (
            <section>
              <p className="codex-label mb-2">Government delivery</p>
              <ScoreCard score={delivery.gov} prominent />
            </section>
          )}
          <ScoreSection
            label={`By party (${delivery.parties.length})`}
            scores={delivery.parties}
            empty="No party delivery scores match the active party filter."
            keyPrefix="party"
          />
          <ScoreSection
            label={`By officeholder (${delivery.officeholders.length})`}
            scores={delivery.officeholders}
            empty="No officeholder delivery scores match the active party filter."
            keyPrefix="oh"
          />
          <ScoreSection
            label={`By department / body (${delivery.bodies.length})`}
            scores={delivery.bodies}
            empty="No body delivery scores."
            keyPrefix="body"
          />
        </div>
      )}

      {dim === "diligence" && (
        <ScoreSection
          label={`Officeholder participation (${diligence.length})`}
          scores={diligence}
          empty="No diligence scores match the active party filter."
          keyPrefix="dil"
          single
        />
      )}

      {dim === "mandate-fulfilment" && (
        <ScoreSection
          label={`Body mandate fulfilment (${mandate.length})`}
          scores={mandate}
          empty="No mandate-fulfilment scores."
          keyPrefix="mf"
        />
      )}

      {dim === "fiscal-stewardship" && (
        <div className="space-y-3">
          <p className="codex-footnote">
            No fiscal outturn has been published yet, so every fiscal-stewardship score
            currently has 0% coverage — an honest &ldquo;not yet verifiable&rdquo; signal, not a
            zero-performance verdict. The allocation breakdown is still fully traceable.
          </p>
          <ScoreSection
            label={`Body fiscal stewardship (${fiscal.length})`}
            scores={fiscal}
            empty="No fiscal-stewardship scores."
            keyPrefix="fs"
          />
        </div>
      )}

      <p className="codex-footnote">
        Scores are deterministic and rules-based. See the{" "}
        <Link
          href={methodologyHref}
          className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
        >
          scoring methodology
        </Link>
        .
      </p>
    </div>
  );
}

function ScoreSection({
  label,
  scores,
  empty,
  keyPrefix,
  single,
}: {
  label: string;
  scores: AccountabilityScore[];
  empty: string;
  keyPrefix: string;
  /** Render a single column instead of the two-column grid. */
  single?: boolean;
}) {
  return (
    <section>
      <p className="codex-label mb-2">{label}</p>
      {scores.length === 0 ? (
        <p className="text-sm text-[var(--codex-ink-muted)]">{empty}</p>
      ) : (
        <div className={single ? "grid gap-3" : "grid gap-3 lg:grid-cols-2"}>
          {scores.map((s) => (
            <ScoreCard key={`${keyPrefix}-${s.entityId}`} score={s} />
          ))}
        </div>
      )}
    </section>
  );
}
