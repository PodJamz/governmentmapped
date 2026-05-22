import Link from "next/link";
import type {
  AccountabilityScore,
  BudgetContribution,
  DeliveryScore,
  DiligenceScore,
  DivisionContribution,
  FiscalStewardshipScore,
  MandateFulfilmentScore,
  ScoreContribution,
} from "@/types/accountability";
import {
  DIMENSION_LABELS,
  getBill,
  getBudgetVote,
  getCommitment,
  getDivision,
  humanise,
  scoreHeadlineRate,
} from "@/lib/accountability-data";
import { commitmentHref, divisionHref } from "@/lib/accountability-routes";
import { StatusBadge } from "../StatusBadge";
import { ScoreExplainer } from "../ScoreExplainer";

const DIMENSION_ACCENT: Record<AccountabilityScore["dimension"], string> = {
  delivery: "#3f7d4f",
  diligence: "#3a6ea5",
  "mandate-fulfilment": "#8a5a9e",
  "fiscal-stewardship": "#b07a2c",
};

/** Brighter variant for small label text on the dark ink cards (AA at small size). */
const DIMENSION_ACCENT_TEXT: Record<AccountabilityScore["dimension"], string> = {
  delivery: "#7fc08e",
  diligence: "#7fb0d8",
  "mandate-fulfilment": "#c79bd6",
  "fiscal-stewardship": "#d9ab63",
};

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function euro(v: number): string {
  if (v >= 1e9) return `€${(v / 1e9).toFixed(2)}bn`;
  if (v >= 1e6) return `€${(v / 1e6).toFixed(1)}m`;
  return `€${v.toLocaleString()}`;
}

/** A static circular rate gauge tinted red (0) → green (1). */
function Gauge({ rate, dimmed }: { rate: number; dimmed?: boolean }) {
  const size = 72;
  const hue = Math.round(rate * 120);
  const colour = dimmed ? "var(--codex-ink-muted)" : `hsl(${hue} 55% 42%)`;
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" aria-hidden="true">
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
        fontSize={dimmed ? size * 0.16 : size * 0.26}
      >
        {dimmed ? "n/a" : pct(rate)}
      </text>
    </svg>
  );
}

/** A clickable breakdown row shell. */
function Row({
  href,
  counted,
  title,
  badge,
  meta,
}: {
  href: string;
  counted: boolean;
  title: string;
  badge?: React.ReactNode;
  meta: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className={
          "block rounded-sm border border-[var(--codex-border)] px-2 py-1.5 transition-colors hover:border-[var(--codex-gold)] " +
          (counted ? "" : "opacity-60")
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 flex-1 text-[13px] text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2">
            {title}
          </span>
          {badge}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[var(--codex-ink-muted)]">
          {meta}
        </div>
      </Link>
    </li>
  );
}

function DeliveryBreakdown({ rows }: { rows: ScoreContribution[] }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const c = getCommitment(row.commitmentId);
        return (
          <Row
            key={row.commitmentId}
            href={commitmentHref(row.commitmentId)}
            counted={row.counted}
            title={c?.title ?? row.commitmentId}
            badge={<StatusBadge status={row.status} />}
            meta={
              <>
                <span>value {row.value.toFixed(2)}</span>
                <span>weight {row.weight}</span>
                <span>{row.counted ? "counted" : "excluded"}</span>
                {row.note && <span className="italic">{row.note}</span>}
              </>
            }
          />
        );
      })}
    </ul>
  );
}

function DiligenceBreakdown({ rows }: { rows: DivisionContribution[] }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const d = getDivision(row.divisionId);
        const bill = getBill(d?.billId);
        return (
          <Row
            key={row.divisionId}
            href={divisionHref(row.divisionId)}
            counted={row.counted}
            title={d ? `${d.subject} ${d.date}` : row.divisionId}
            badge={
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
            }
            meta={
              <>
                {d && <span>{humanise(d.chamber)}</span>}
                {bill && <span>{bill.title}</span>}
                <span>participation {row.value}</span>
                {row.note && <span className="italic">{row.note}</span>}
              </>
            }
          />
        );
      })}
    </ul>
  );
}

function FiscalBreakdown({ rows }: { rows: BudgetContribution[] }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const v = getBudgetVote(row.voteId);
        // Budget votes have no detail route of their own; link to the owning body.
        return (
          <li
            key={row.voteId}
            className={
              "rounded-sm border border-[var(--codex-border)] px-2 py-1.5 " +
              (row.counted ? "" : "opacity-70")
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 text-[13px] text-[var(--codex-ink)]">
                {v ? `Vote ${v.voteNumber} — ${v.title} (${v.fiscalYear})` : row.voteId}
              </span>
              <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[11px]">
                {euro(row.allocation)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-[var(--codex-ink-muted)]">
              <span>outturn {row.outturn === null ? "not published" : euro(row.outturn)}</span>
              <span>variance {row.variance === null ? "n/a" : pct(row.variance)}</span>
              <span>{row.counted ? "counted" : "unverifiable"}</span>
              {row.note && <span className="italic">{row.note}</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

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
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--codex-ink-muted)]">
      {chips.map((c) => (
        <span key={c}>{c}</span>
      ))}
      {score.coverage === 0 ? (
        <span className="rounded-sm border border-amber-500/50 bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
          Coverage 0% — not yet verifiable
        </span>
      ) : (
        <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[11px] text-[var(--codex-ink)]">
          Coverage {pct(score.coverage)}
        </span>
      )}
    </div>
  );
}

/**
 * A fully verifiable, fully linked score block for an entity page. Shows the
 * gauge, dimension metrics, an expandable formula explainer, and the score's
 * breakdown where every row links to the contributing commitment / division.
 */
export function ScoreBlock({ score }: { score: AccountabilityScore }) {
  const accent = DIMENSION_ACCENT[score.dimension];
  const dimmed = score.dimension === "fiscal-stewardship" && score.coverage === 0;
  const rate = scoreHeadlineRate(score);

  return (
    <article className="codex-frame rounded-none p-4" style={{ borderLeft: `3px solid ${accent}` }}>
      <div className="flex items-center gap-3">
        <Gauge rate={rate} dimmed={dimmed} />
        <div className="min-w-0 flex-1">
          <h3 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
            {DIMENSION_LABELS[score.dimension]}
          </h3>
          <p className="codex-label" style={{ color: DIMENSION_ACCENT_TEXT[score.dimension] }}>
            {humanise(score.entityType)} score · method {score.methodologyVersion} · as of {score.asOf}
          </p>
          <MetricChips score={score} />
        </div>
      </div>

      <ScoreExplainer dimension={score.dimension} />

      <div className="mt-3 border-t border-[var(--codex-border)] pt-3">
        <p className="codex-footnote mb-2">
          Decomposes into {score.breakdown.length} row{score.breakdown.length === 1 ? "" : "s"} —
          click any row to verify the underlying record.
        </p>
        {(score.dimension === "delivery" || score.dimension === "mandate-fulfilment") && (
          <DeliveryBreakdown rows={(score as DeliveryScore | MandateFulfilmentScore).breakdown} />
        )}
        {score.dimension === "diligence" && (
          <DiligenceBreakdown rows={(score as DiligenceScore).breakdown} />
        )}
        {score.dimension === "fiscal-stewardship" && (
          <FiscalBreakdown rows={(score as FiscalStewardshipScore).breakdown} />
        )}
      </div>
    </article>
  );
}
