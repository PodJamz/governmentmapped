"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

/* -------------------------------------------------------------------------- */
/* Shared design tokens                                                       */
/* -------------------------------------------------------------------------- */

type Dim = "delivery" | "diligence" | "mandate-fulfilment" | "fiscal-stewardship";

const DIM_ACCENT: Record<Dim, string> = {
  delivery: "#3f7d4f",
  diligence: "#3a6ea5",
  "mandate-fulfilment": "#8a5a9e",
  "fiscal-stewardship": "#b07a2c",
};

const DIM_ACCENT_TEXT: Record<Dim, string> = {
  delivery: "#7fc08e",
  diligence: "#7fb0d8",
  "mandate-fulfilment": "#c79bd6",
  "fiscal-stewardship": "#d9ab63",
};

const DIM_LABEL: Record<Dim, string> = {
  delivery: "Delivery",
  diligence: "Diligence",
  "mandate-fulfilment": "Mandate fulfilment",
  "fiscal-stewardship": "Fiscal stewardship",
};

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/* -------------------------------------------------------------------------- */
/* Reusable gauge                                                             */
/* -------------------------------------------------------------------------- */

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
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--codex-border)"
        strokeWidth={6}
      />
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

/* -------------------------------------------------------------------------- */
/* Stats passed in from the server page                                       */
/* -------------------------------------------------------------------------- */

export type MethodologyStats = {
  asOf: string;
  methodologyVersion: string;
  delivery: {
    governmentRate: number;
    governmentOnTrackRate: number;
    governmentCommitmentCount: number;
    coverage: number;
    entityCount: number;
  };
  diligence: {
    averageRate: number;
    averageCoverage: number;
    entityCount: number;
  };
  mandate: {
    averageRate: number;
    averageCoverage: number;
    entityCount: number;
  };
  fiscal: {
    averageRate: number;
    averageCoverage: number;
    entityCount: number;
  };
};

/* -------------------------------------------------------------------------- */
/* Top of page — four dimension overview cards                                */
/* -------------------------------------------------------------------------- */

function DimensionCard({
  dim,
  measures,
  scoresWho,
  rate,
  rateLabel,
  dimmed,
  bullets,
}: {
  dim: Dim;
  measures: string;
  scoresWho: string;
  rate: number;
  rateLabel: string;
  dimmed?: boolean;
  bullets: string[];
}) {
  const accent = DIM_ACCENT[dim];
  return (
    <article
      className="codex-frame rounded-none p-4"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <div className="flex items-start gap-3">
        <Gauge
          rate={rate}
          size={72}
          dimmed={dimmed}
          label={`${DIM_LABEL[dim]} ${rateLabel} ${dimmed ? "not yet verifiable" : pct(rate)}`}
        />
        <div className="min-w-0 flex-1">
          <p
            className="codex-label"
            style={{ color: DIM_ACCENT_TEXT[dim] }}
          >
            {DIM_LABEL[dim]}
          </p>
          <h3 className="mt-0.5 font-[family-name:var(--font-cormorant)] text-lg font-semibold leading-snug text-[var(--codex-ink)]">
            {measures}
          </h3>
          <p className="mt-1 text-[12px] text-[var(--codex-ink-muted)]">
            Scored on: <span className="text-[var(--codex-ink)]">{scoresWho}</span>
          </p>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-[12.5px] text-[var(--codex-ink)]">
        {bullets.map((b, i) => (
          <li key={i} className="flex gap-2">
            <span
              aria-hidden
              className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full"
              style={{ background: accent }}
            />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <p className="codex-footnote mt-3">
        Right now:{" "}
        <span
          className="font-semibold"
          style={{ color: DIM_ACCENT_TEXT[dim] }}
        >
          {dimmed ? "n/a" : pct(rate)}
        </span>{" "}
        {rateLabel}
      </p>
    </article>
  );
}

function DimensionsOverview({ stats }: { stats: MethodologyStats }) {
  return (
    <section>
      <header className="mb-3">
        <p className="codex-label">The four dimensions</p>
        <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
          Four separate scores — never blended into one number
        </h2>
        <p className="codex-footnote mt-1">
          A government can be diligent but undelivering, or fund things well without
          fulfilling its mandates. Squashing four very different signals into one
          &ldquo;score out of 10&rdquo; hides exactly the information that matters.
        </p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        <DimensionCard
          dim="delivery"
          measures="Are promises being kept?"
          scoresWho="Government · party · body · officeholder"
          rate={stats.delivery.governmentRate}
          rateLabel="of government commitments delivered (weighted)"
          bullets={[
            `Government has ${stats.delivery.governmentCommitmentCount} live Programme-for-Government commitments.`,
            `Coverage: ${pct(stats.delivery.coverage)} of those are backed by evidence.`,
            "Each commitment is weighted by significance (flagship × 3, standard × 1, minor × 0.5).",
          ]}
        />
        <DimensionCard
          dim="diligence"
          measures="Do officeholders show up to vote?"
          scoresWho="Every officeholder with in-term divisions"
          rate={stats.diligence.averageRate}
          rateLabel="average participation across all officeholders"
          bullets={[
            `${stats.diligence.entityCount} officeholders scored.`,
            "A vote is “participated in” if a ta / nil / staon vote was recorded.",
            "Officeholders are never penalised for divisions outside their term.",
          ]}
        />
        <DimensionCard
          dim="mandate-fulfilment"
          measures="Are bodies fulfilling their statutory mandates?"
          scoresWho="Every body with mandate-linked commitments"
          rate={stats.mandate.averageRate}
          rateLabel="average fulfilment across scored bodies"
          bullets={[
            `${stats.mandate.entityCount} bodies scored.`,
            "Only counts commitments tied (via mandateId) to a statutory mandate.",
            "Uses the same status × significance weighting as Delivery.",
          ]}
        />
        <DimensionCard
          dim="fiscal-stewardship"
          measures="Does spend track allocation?"
          scoresWho="Every body with at least one budget vote"
          rate={stats.fiscal.averageRate}
          rateLabel="actual-vs-allocated stewardship"
          dimmed={stats.fiscal.averageCoverage === 0}
          bullets={[
            `${stats.fiscal.entityCount} bodies have budget votes.`,
            "Linear penalty: 0% off allocation → 1.0, 20% or more off → 0.0.",
            "Outturn is rarely published yet, so coverage is 0 today — an honest “not yet verifiable”, not a zero verdict.",
          ]}
        />
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Delivery section — status scale, significance weights, calculator          */
/* -------------------------------------------------------------------------- */

const STATUS_ROWS: Array<{
  status: string;
  value: number;
  description: string;
  excluded?: boolean;
}> = [
  { status: "delivered", value: 1.0, description: "Promise kept in full." },
  {
    status: "partially-delivered",
    value: 0.5,
    description: "Some but not all of the promise has shipped.",
  },
  {
    status: "in-progress",
    value: 0.3,
    description: "Active work demonstrably under way.",
  },
  { status: "stalled", value: 0.1, description: "Started, then went quiet." },
  { status: "broken", value: 0.0, description: "Reversed or contradicted." },
  { status: "abandoned", value: 0.0, description: "Dropped from the plan." },
  {
    status: "promised",
    value: 0,
    excluded: true,
    description:
      "Made but not yet due → excluded from the delivery rate. Counts toward onTrackRate instead.",
  },
];

function StatusValueScale() {
  return (
    <div className="grid gap-2">
      {STATUS_ROWS.map((row) => {
        const widthPct = row.excluded ? 0 : row.value * 100;
        const hue = Math.round(row.value * 120);
        return (
          <div
            key={row.status}
            className="grid grid-cols-[140px_1fr_56px] items-center gap-3 text-[13px]"
          >
            <code className="font-[family-name:var(--font-jetbrains-mono)] text-[12.5px] text-[var(--codex-ink)]">
              {row.status}
            </code>
            <div className="relative h-6 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)]">
              {row.excluded ? (
                <div className="absolute inset-0 flex items-center justify-center text-[11px] italic text-[var(--codex-ink-muted)]">
                  excluded — see on-track rate
                </div>
              ) : (
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${widthPct}%`,
                    background: `hsl(${hue} 55% 42%)`,
                  }}
                />
              )}
            </div>
            <span className="text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink-muted)]">
              {row.excluded ? "—" : row.value.toFixed(1)}
            </span>
          </div>
        );
      })}
      <ul className="mt-1 grid gap-1 text-[12px] text-[var(--codex-ink-muted)]">
        {STATUS_ROWS.map((row) => (
          <li key={`${row.status}-desc`} className="flex gap-2">
            <code className="w-[140px] shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-[11.5px] text-[var(--codex-ink)]">
              {row.status}
            </code>
            <span>{row.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SIGNIFICANCE = [
  { sig: "flagship", weight: 3, hint: "Pillar of the manifesto / PfG." },
  { sig: "standard", weight: 1, hint: "Default — most commitments." },
  { sig: "minor", weight: 0.5, hint: "Tweak / minor adjustment." },
] as const;

function SignificanceWeights() {
  const maxWeight = 3;
  return (
    <div className="grid gap-2">
      {SIGNIFICANCE.map((row) => (
        <div
          key={row.sig}
          className="grid grid-cols-[100px_1fr_60px] items-center gap-3 text-[13px]"
        >
          <code className="font-[family-name:var(--font-jetbrains-mono)] text-[12.5px] text-[var(--codex-ink)]">
            {row.sig}
          </code>
          <div className="h-6 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)]">
            <div
              className="h-full rounded-sm"
              style={{
                width: `${(row.weight / maxWeight) * 100}%`,
                background: DIM_ACCENT.delivery,
              }}
            />
          </div>
          <span className="text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink-muted)]">
            × {row.weight}
          </span>
        </div>
      ))}
      <p className="codex-footnote mt-1">
        Flagship promises move the dial three times as much as a standard one. Missing
        a minor tweak hurts much less than missing a flagship.
      </p>
    </div>
  );
}

type CalcRow = {
  id: number;
  label: string;
  status: (typeof STATUS_ROWS)[number]["status"];
  significance: (typeof SIGNIFICANCE)[number]["sig"];
};

function statusValue(s: CalcRow["status"]): number {
  return STATUS_ROWS.find((r) => r.status === s)!.value;
}

function statusExcluded(s: CalcRow["status"]): boolean {
  return STATUS_ROWS.find((r) => r.status === s)!.excluded ?? false;
}

function sigWeight(s: CalcRow["significance"]): number {
  return SIGNIFICANCE.find((r) => r.sig === s)!.weight;
}

function DeliveryCalculator() {
  const [rows, setRows] = useState<CalcRow[]>([
    { id: 1, label: "Build 33,000 homes a year", status: "in-progress", significance: "flagship" },
    { id: 2, label: "Cut hospital waiting lists by 25%", status: "partially-delivered", significance: "flagship" },
    { id: 3, label: "Expand free GP care", status: "delivered", significance: "standard" },
    { id: 4, label: "Reform the Junior Cert", status: "stalled", significance: "minor" },
    { id: 5, label: "Net-zero electricity by 2035", status: "promised", significance: "flagship" },
  ]);

  const result = useMemo(() => {
    let weightedSum = 0;
    let weightSum = 0;
    let promisedTotal = 0;
    let promisedOnTrack = 0;
    for (const r of rows) {
      const w = sigWeight(r.significance);
      if (statusExcluded(r.status)) {
        promisedTotal += 1;
        promisedOnTrack += 1; // calculator assumes on-track
        continue;
      }
      const v = statusValue(r.status);
      weightedSum += v * w;
      weightSum += w;
    }
    return {
      deliveryRate: weightSum > 0 ? weightedSum / weightSum : 0,
      onTrackRate: promisedTotal > 0 ? promisedOnTrack / promisedTotal : 1,
      counted: rows.filter((r) => !statusExcluded(r.status)).length,
      promisedTotal,
      weightSum,
      weightedSum,
    };
  }, [rows]);

  const addRow = () => {
    const nextId = (rows[rows.length - 1]?.id ?? 0) + 1;
    setRows([
      ...rows,
      {
        id: nextId,
        label: `Commitment ${nextId}`,
        status: "in-progress",
        significance: "standard",
      },
    ]);
  };

  const removeRow = (id: number) => {
    setRows(rows.filter((r) => r.id !== id));
  };

  const updateRow = (id: number, patch: Partial<CalcRow>) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  return (
    <div className="codex-frame rounded-none p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="codex-label">Try it</p>
          <h4 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
            Interactive delivery calculator
          </h4>
        </div>
        <p className="codex-footnote max-w-md">
          Adjust the statuses below to see how the delivery rate moves. The maths is
          weighted: value × significance, divided by the total significance weight.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[13px]">
          <thead>
            <tr className="text-left text-[var(--codex-ink-muted)]">
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 font-normal">
                Commitment
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 font-normal">
                Status
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 font-normal">
                Significance
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-normal">
                Value
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-normal">
                Weight
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-normal">
                Contribution
              </th>
              <th className="border-b border-[var(--codex-border)] py-1.5"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const excluded = statusExcluded(r.status);
              const v = statusValue(r.status);
              const w = sigWeight(r.significance);
              const contribution = excluded ? 0 : v * w;
              return (
                <tr key={r.id} className={excluded ? "opacity-60" : ""}>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3">
                    <input
                      value={r.label}
                      onChange={(e) => updateRow(r.id, { label: e.target.value })}
                      className="w-full max-w-[260px] rounded-sm border border-[var(--codex-border)] bg-transparent px-2 py-1 text-[13px] text-[var(--codex-ink)] focus:border-[var(--codex-gold)] focus:outline-none"
                      aria-label={`Commitment ${r.id} label`}
                    />
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3">
                    <select
                      value={r.status}
                      onChange={(e) =>
                        updateRow(r.id, { status: e.target.value as CalcRow["status"] })
                      }
                      className="rounded-sm border border-[var(--codex-border)] bg-transparent px-2 py-1 font-[family-name:var(--font-jetbrains-mono)] text-[12.5px] text-[var(--codex-ink)] focus:border-[var(--codex-gold)] focus:outline-none"
                      aria-label={`Commitment ${r.id} status`}
                    >
                      {STATUS_ROWS.map((s) => (
                        <option key={s.status} value={s.status}>
                          {s.status}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3">
                    <select
                      value={r.significance}
                      onChange={(e) =>
                        updateRow(r.id, {
                          significance: e.target.value as CalcRow["significance"],
                        })
                      }
                      className="rounded-sm border border-[var(--codex-border)] bg-transparent px-2 py-1 font-[family-name:var(--font-jetbrains-mono)] text-[12.5px] text-[var(--codex-ink)] focus:border-[var(--codex-gold)] focus:outline-none"
                      aria-label={`Commitment ${r.id} significance`}
                    >
                      {SIGNIFICANCE.map((s) => (
                        <option key={s.sig} value={s.sig}>
                          {s.sig}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                    {excluded ? "—" : v.toFixed(1)}
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                    {excluded ? "—" : `× ${w}`}
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 pr-3 text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                    {excluded ? (
                      <span className="italic text-[var(--codex-ink-muted)]">
                        excluded
                      </span>
                    ) : (
                      contribution.toFixed(2)
                    )}
                  </td>
                  <td className="border-b border-[var(--codex-border)] py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(r.id)}
                      aria-label={`Remove commitment ${r.label}`}
                      className="rounded-sm border border-[var(--codex-border)] px-2 py-0.5 text-[11px] text-[var(--codex-ink-muted)] hover:border-[var(--codex-gold)] hover:text-[var(--codex-ink)]"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={addRow}
          className="codex-label rounded-sm border border-[var(--codex-border)] px-2.5 py-1.5 text-[var(--codex-ink-muted)] hover:border-[var(--codex-gold)] hover:text-[var(--codex-ink)]"
        >
          + Add commitment
        </button>
        <p className="codex-footnote">
          {result.counted} counted commitment{result.counted === 1 ? "" : "s"} ·{" "}
          {result.promisedTotal} promised (excluded)
        </p>
      </div>

      <div className="mt-3 grid gap-3 border-t border-[var(--codex-border)] pt-3 md:grid-cols-[auto_1fr]">
        <Gauge
          rate={result.deliveryRate}
          size={88}
          label={`delivery rate ${pct(result.deliveryRate)}`}
        />
        <div className="min-w-0">
          <p className="codex-label">Calculated delivery rate</p>
          <p className="mt-1 font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
            deliveryRate = {result.weightedSum.toFixed(2)} ÷ {result.weightSum.toFixed(2)}{" "}
            = <span className="font-semibold">{result.deliveryRate.toFixed(3)}</span>
          </p>
          <p className="codex-footnote mt-2">
            Counted commitments are all non-promised entries. Promised ones (still in
            their grace period) drop into the separate on-track rate:{" "}
            <span className="font-semibold text-[var(--codex-ink)]">
              {pct(result.onTrackRate)}
            </span>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Diligence visual                                                           */
/* -------------------------------------------------------------------------- */

function DiligenceVisual() {
  // A small worked example: 6 divisions over a term window, with mixed presence.
  const divisions = [
    { i: 1, x: 8, vote: "ta" as const, label: "Voted Tá" },
    { i: 2, x: 22, vote: "absent" as const, label: "Absent" },
    { i: 3, x: 38, vote: "staon" as const, label: "Voted Staonadh" },
    { i: 4, x: 52, vote: "nil" as const, label: "Voted Níl" },
    { i: 5, x: 66, vote: "ta" as const, label: "Voted Tá" },
    { i: 6, x: 82, vote: "absent" as const, label: "Absent" },
  ];
  const participated = divisions.filter((d) => d.vote !== "absent").length;
  const rate = participated / divisions.length;

  return (
    <div className="codex-frame rounded-none p-4">
      <p className="codex-label">Worked example</p>
      <h4 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
        Six divisions in one term
      </h4>

      <svg
        viewBox="0 0 100 30"
        className="mt-3 h-24 w-full"
        role="img"
        aria-label="Six divisions on a term timeline showing four participations and two absences"
      >
        <line
          x1={2}
          x2={98}
          y1={15}
          y2={15}
          stroke="var(--codex-border)"
          strokeWidth={0.4}
        />
        <text
          x={2}
          y={26}
          fontSize={2.5}
          fill="var(--codex-ink-muted)"
        >
          Term start
        </text>
        <text
          x={98}
          y={26}
          fontSize={2.5}
          textAnchor="end"
          fill="var(--codex-ink-muted)"
        >
          Today
        </text>
        {divisions.map((d) => {
          const colour =
            d.vote === "absent" ? "#a23a3a" : DIM_ACCENT.diligence;
          return (
            <g key={d.i}>
              <circle
                cx={d.x}
                cy={15}
                r={2.4}
                fill={colour}
                stroke="var(--codex-ink)"
                strokeWidth={0.25}
              >
                <title>
                  Division {d.i}: {d.label}
                </title>
              </circle>
              <text
                x={d.x}
                y={9}
                fontSize={2.2}
                textAnchor="middle"
                fill="var(--codex-ink-muted)"
              >
                {d.vote === "absent" ? "absent" : d.vote}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-[12px] text-[var(--codex-ink-muted)]">
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ background: DIM_ACCENT.diligence }}
          />
          ta / nil / staon = participation (value 1)
        </span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ background: "#a23a3a" }}
          />
          no vote row = absent (value 0)
        </span>
      </div>

      <p className="mt-3 font-[family-name:var(--font-jetbrains-mono)] text-[12.5px] text-[var(--codex-ink)]">
        participationRate = {participated} ÷ {divisions.length} ={" "}
        <span className="font-semibold">{rate.toFixed(2)}</span> ({pct(rate)})
      </p>

      <p className="codex-footnote mt-2">
        Divisions held <em>before</em> they took office or <em>after</em> they left
        never count. Out-of-term votes are simply not in the denominator.
      </p>

      <p className="codex-footnote mt-1">
        Every officeholder page on the{" "}
        <Link
          href="/accountability/"
          className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
        >
          accountability ledger
        </Link>{" "}
        lists their full division-by-division record with each individual vote linked.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mandate-fulfilment join diagram                                            */
/* -------------------------------------------------------------------------- */

function MandateJoinDiagram() {
  return (
    <div className="codex-frame rounded-none p-4">
      <p className="codex-label">How the join works</p>
      <h4 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
        Commitment → mandate → body
      </h4>

      <svg
        viewBox="0 0 100 36"
        className="mt-3 h-36 w-full"
        role="img"
        aria-label="Commitments link via mandateId to mandates, mandates link via bodyId to bodies"
      >
        {/* Commitments column */}
        <g>
          {[6, 14, 22].map((y, i) => (
            <g key={`c${i}`}>
              <rect
                x={2}
                y={y}
                width={22}
                height={5}
                rx={0.6}
                fill="var(--codex-parchment-mid)"
                stroke={DIM_ACCENT.delivery}
                strokeWidth={0.3}
              />
              <text
                x={13}
                y={y + 3.4}
                fontSize={2.4}
                textAnchor="middle"
                fill="var(--codex-ink)"
              >
                commitment {i + 1}
              </text>
            </g>
          ))}
          <text
            x={13}
            y={4}
            fontSize={2.6}
            textAnchor="middle"
            fill="var(--codex-ink-muted)"
          >
            Commitments
          </text>
        </g>
        {/* Mandates column */}
        <g>
          {[10, 22].map((y, i) => (
            <g key={`m${i}`}>
              <rect
                x={40}
                y={y}
                width={20}
                height={5}
                rx={0.6}
                fill="var(--codex-parchment-mid)"
                stroke={DIM_ACCENT["mandate-fulfilment"]}
                strokeWidth={0.3}
              />
              <text
                x={50}
                y={y + 3.4}
                fontSize={2.4}
                textAnchor="middle"
                fill="var(--codex-ink)"
              >
                mandate {i + 1}
              </text>
            </g>
          ))}
          <text
            x={50}
            y={4}
            fontSize={2.6}
            textAnchor="middle"
            fill="var(--codex-ink-muted)"
          >
            Mandates
          </text>
        </g>
        {/* Body column */}
        <g>
          <rect
            x={76}
            y={15}
            width={22}
            height={6}
            rx={0.6}
            fill="var(--codex-parchment-mid)"
            stroke="var(--codex-gold)"
            strokeWidth={0.3}
          />
          <text
            x={87}
            y={18.8}
            fontSize={2.6}
            textAnchor="middle"
            fill="var(--codex-ink)"
          >
            Body
          </text>
          <text
            x={87}
            y={4}
            fontSize={2.6}
            textAnchor="middle"
            fill="var(--codex-ink-muted)"
          >
            Body
          </text>
        </g>
        {/* Lines: commitment -> mandate */}
        <g
          stroke={DIM_ACCENT["mandate-fulfilment"]}
          strokeWidth={0.35}
          fill="none"
          opacity={0.75}
        >
          <path d={`M 24 8.5 C 32 8.5, 32 12.5, 40 12.5`} />
          <path d={`M 24 16.5 C 32 16.5, 32 12.5, 40 12.5`} />
          <path d={`M 24 24.5 C 32 24.5, 32 24.5, 40 24.5`} />
        </g>
        {/* Labels for join */}
        <text
          x={32}
          y={32}
          fontSize={2}
          textAnchor="middle"
          fill="var(--codex-ink-muted)"
        >
          via mandateId
        </text>
        {/* Lines: mandate -> body */}
        <g
          stroke="var(--codex-gold)"
          strokeWidth={0.35}
          fill="none"
          opacity={0.75}
        >
          <path d={`M 60 12.5 C 68 12.5, 68 18, 76 18`} />
          <path d={`M 60 24.5 C 68 24.5, 68 18, 76 18`} />
        </g>
        <text
          x={68}
          y={32}
          fontSize={2}
          textAnchor="middle"
          fill="var(--codex-ink-muted)"
        >
          via bodyId
        </text>
      </svg>

      <p className="codex-footnote mt-2">
        Only commitments whose <code className="font-[family-name:var(--font-jetbrains-mono)] text-[0.85em]">mandateId</code>{" "}
        resolves to a real mandate are included. The score belongs to the{" "}
        <em>mandate&apos;s</em> body — which can differ from the commitment&apos;s
        directly-responsible body.
      </p>
      <p className="codex-footnote mt-1">
        Browse any body page on the{" "}
        <Link
          href="/accountability/"
          className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
        >
          accountability ledger
        </Link>{" "}
        to walk this join with real records.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Fiscal variance curve                                                      */
/* -------------------------------------------------------------------------- */

function VarianceCurve() {
  const [variancePct, setVariancePct] = useState(7); // 0–30%
  const [allocationM, setAllocationM] = useState(500); // €m
  const [overspend, setOverspend] = useState(true);

  const variance = variancePct / 100;
  const value = Math.max(0, 1 - variance / 0.2);
  const outturn = overspend
    ? allocationM * (1 + variance)
    : allocationM * (1 - variance);

  // SVG geometry
  const W = 320;
  const H = 140;
  const PL = 36;
  const PR = 10;
  const PT = 8;
  const PB = 28;
  const innerW = W - PL - PR;
  const innerH = H - PT - PB;

  const xFor = (v: number) => PL + (Math.min(v, 0.3) / 0.3) * innerW;
  const yFor = (val: number) => PT + (1 - val) * innerH;

  // Curve path: value = max(0, 1 - variance/0.2) — piecewise linear
  const pathD = `M ${xFor(0)} ${yFor(1)} L ${xFor(0.2)} ${yFor(0)} L ${xFor(0.3)} ${yFor(0)}`;

  return (
    <div className="codex-frame rounded-none p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="codex-label">Try it</p>
          <h4 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
            Variance → stewardship value
          </h4>
        </div>
        <p className="codex-footnote max-w-md">
          Drag the slider to see how a single vote scores against its allocation. The
          curve is linear from 1.0 (perfect) down to 0.0 at 20% off, in either
          direction.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[auto_1fr]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full max-w-[360px]"
          role="img"
          aria-label="Variance to stewardship value curve"
        >
          {/* Axes */}
          <line
            x1={PL}
            y1={PT + innerH}
            x2={PL + innerW}
            y2={PT + innerH}
            stroke="var(--codex-border)"
          />
          <line
            x1={PL}
            y1={PT}
            x2={PL}
            y2={PT + innerH}
            stroke="var(--codex-border)"
          />
          {/* Gridlines + y labels */}
          {[0, 0.5, 1].map((v) => (
            <g key={`y${v}`}>
              <line
                x1={PL}
                x2={PL + innerW}
                y1={yFor(v)}
                y2={yFor(v)}
                stroke="var(--codex-border)"
                strokeDasharray="2 3"
                opacity={0.5}
              />
              <text
                x={PL - 6}
                y={yFor(v) + 3}
                fontSize={9}
                textAnchor="end"
                fill="var(--codex-ink-muted)"
              >
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          {/* x labels */}
          {[0, 0.1, 0.2, 0.3].map((v) => (
            <g key={`x${v}`}>
              <line
                x1={xFor(v)}
                x2={xFor(v)}
                y1={PT + innerH}
                y2={PT + innerH + 3}
                stroke="var(--codex-border)"
              />
              <text
                x={xFor(v)}
                y={PT + innerH + 13}
                fontSize={9}
                textAnchor="middle"
                fill="var(--codex-ink-muted)"
              >
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          <text
            x={PL + innerW / 2}
            y={H - 4}
            fontSize={10}
            textAnchor="middle"
            fill="var(--codex-ink-muted)"
          >
            variance from allocation
          </text>
          <text
            x={10}
            y={PT + innerH / 2}
            fontSize={10}
            textAnchor="middle"
            transform={`rotate(-90 10 ${PT + innerH / 2})`}
            fill="var(--codex-ink-muted)"
          >
            stewardship value
          </text>
          {/* Curve */}
          <path
            d={pathD}
            fill="none"
            stroke={DIM_ACCENT["fiscal-stewardship"]}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {/* Cursor */}
          <line
            x1={xFor(variance)}
            x2={xFor(variance)}
            y1={PT}
            y2={PT + innerH}
            stroke={DIM_ACCENT["fiscal-stewardship"]}
            strokeDasharray="3 3"
            opacity={0.6}
          />
          <circle
            cx={xFor(variance)}
            cy={yFor(value)}
            r={5}
            fill={DIM_ACCENT["fiscal-stewardship"]}
            stroke="var(--codex-ink)"
            strokeWidth={0.6}
          />
        </svg>

        <div className="min-w-0 space-y-3">
          <div>
            <label
              className="codex-label flex items-center justify-between"
              htmlFor="vc-variance"
            >
              <span>Variance</span>
              <span className="font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                {variancePct}%
              </span>
            </label>
            <input
              id="vc-variance"
              type="range"
              min={0}
              max={30}
              step={0.5}
              value={variancePct}
              onChange={(e) => setVariancePct(Number(e.target.value))}
              className="mt-1 w-full accent-[var(--codex-gold)]"
            />
          </div>
          <div>
            <label
              className="codex-label flex items-center justify-between"
              htmlFor="vc-allocation"
            >
              <span>Allocation</span>
              <span className="font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                €{allocationM.toLocaleString()}m
              </span>
            </label>
            <input
              id="vc-allocation"
              type="range"
              min={50}
              max={5000}
              step={50}
              value={allocationM}
              onChange={(e) => setAllocationM(Number(e.target.value))}
              className="mt-1 w-full accent-[var(--codex-gold)]"
            />
          </div>
          <div className="flex items-center gap-2 text-[12.5px] text-[var(--codex-ink-muted)]">
            <span className="codex-label">Direction</span>
            <button
              type="button"
              onClick={() => setOverspend(true)}
              aria-pressed={overspend}
              className={
                "rounded-sm border px-2 py-0.5 text-[11px] " +
                (overspend
                  ? "border-[var(--codex-gold)] bg-[var(--codex-gold)]/15 text-[var(--codex-ink)]"
                  : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
              }
            >
              Overspend
            </button>
            <button
              type="button"
              onClick={() => setOverspend(false)}
              aria-pressed={!overspend}
              className={
                "rounded-sm border px-2 py-0.5 text-[11px] " +
                (!overspend
                  ? "border-[var(--codex-gold)] bg-[var(--codex-gold)]/15 text-[var(--codex-ink)]"
                  : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
              }
            >
              Underspend
            </button>
          </div>
          <div className="border-t border-[var(--codex-border)] pt-2">
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
              outturn = €{Math.round(outturn).toLocaleString()}m
            </p>
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
              value = max(0, 1 − {variance.toFixed(2)} ÷ 0.20) ={" "}
              <span className="font-semibold">{value.toFixed(2)}</span>
            </p>
            <p className="codex-footnote mt-1">
              The 20% tolerance band is the single tunable parameter of this dimension.
              Either side of perfect — overspending <em>or</em> underspending — loses
              points equally.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Coverage explainer                                                         */
/* -------------------------------------------------------------------------- */

function CoverageExplainer() {
  // Two illustrative entities: same rate, different coverage.
  const examples = [
    {
      label: "Body A — high coverage",
      rate: 0.78,
      coverage: 0.92,
      sentence: "78% delivery, 92% of commitments evidence-backed. Trustworthy.",
    },
    {
      label: "Body B — low coverage",
      rate: 0.78,
      coverage: 0.15,
      sentence:
        "78% delivery, but only 15% evidence-backed. The rate isn't wrong — it's just standing on very thin data.",
    },
  ];

  return (
    <div className="codex-frame rounded-none p-4">
      <p className="codex-label">Why coverage is reported alongside every rate</p>
      <h4 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold text-[var(--codex-ink)]">
        Same headline number, very different confidence
      </h4>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {examples.map((e) => (
          <div
            key={e.label}
            className="rounded-sm border border-[var(--codex-border)] p-3"
          >
            <p className="codex-label">{e.label}</p>
            <div className="mt-2 flex items-center gap-3">
              <Gauge rate={e.rate} size={64} label={`${e.label} rate`} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-[var(--codex-ink-muted)]">
                  Rate (delivery)
                </p>
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-[15px] font-semibold text-[var(--codex-ink)]">
                  {pct(e.rate)}
                </p>
              </div>
            </div>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--codex-ink-muted)]">
                <span>Coverage</span>
                <span className="font-[family-name:var(--font-jetbrains-mono)] text-[var(--codex-ink)]">
                  {pct(e.coverage)}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)]">
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${e.coverage * 100}%`,
                    background:
                      e.coverage < 0.3
                        ? "#a23a3a"
                        : e.coverage < 0.7
                          ? "#b07a2c"
                          : "#3f7d4f",
                  }}
                />
              </div>
            </div>
            <p className="codex-footnote mt-2">{e.sentence}</p>
          </div>
        ))}
      </div>

      <p className="codex-footnote mt-3">
        Coverage is never folded into the rate — it sits beside it so a confident-looking
        number on thin data is always visible. A score with 0% coverage is rendered as{" "}
        <span className="rounded-sm border border-amber-500/50 bg-amber-500/20 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-amber-200">
          not yet verifiable
        </span>{" "}
        rather than as a zero verdict.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Top-level export                                                           */
/* -------------------------------------------------------------------------- */

export function MethodologyExplainer({ stats }: { stats: MethodologyStats }) {
  return (
    <div className="space-y-8">
      <DimensionsOverview stats={stats} />

      <section className="space-y-4">
        <header>
          <p className="codex-label" style={{ color: DIM_ACCENT_TEXT.delivery }}>
            Delivery dimension
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            How a delivery rate is built up from individual promises
          </h2>
          <p className="codex-footnote mt-1">
            Three ingredients: a status for each commitment, a significance weight, and a
            time-awareness rule that keeps promises-not-yet-due out of the failure column.
          </p>
        </header>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="codex-frame rounded-none p-4">
            <p className="codex-label">Step 1 · Status maps to a value 0–1</p>
            <div className="mt-3">
              <StatusValueScale />
            </div>
          </div>
          <div className="codex-frame rounded-none p-4">
            <p className="codex-label">Step 2 · Significance sets the weight</p>
            <div className="mt-3">
              <SignificanceWeights />
            </div>
          </div>
        </div>
        <DeliveryCalculator />
      </section>

      <section className="space-y-4">
        <header>
          <p className="codex-label" style={{ color: DIM_ACCENT_TEXT.diligence }}>
            Diligence dimension
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            Did this officeholder turn up to vote?
          </h2>
          <p className="codex-footnote mt-1">
            Every recorded division during an officeholder&apos;s term either has a vote
            row (they participated) or doesn&apos;t (they were absent). Term scoping
            means nobody is punished for votes before they took office or after they left.
          </p>
        </header>
        <DiligenceVisual />
      </section>

      <section className="space-y-4">
        <header>
          <p
            className="codex-label"
            style={{ color: DIM_ACCENT_TEXT["mandate-fulfilment"] }}
          >
            Mandate-fulfilment dimension
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            Is each body delivering on its statutory mandates?
          </h2>
          <p className="codex-footnote mt-1">
            Uses the same status × significance maths as Delivery, but only on
            commitments tied to a body&apos;s statutory mandates — a much narrower lens.
          </p>
        </header>
        <MandateJoinDiagram />
      </section>

      <section className="space-y-4">
        <header>
          <p
            className="codex-label"
            style={{ color: DIM_ACCENT_TEXT["fiscal-stewardship"] }}
          >
            Fiscal-stewardship dimension
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            Does spend track the budget it was allocated?
          </h2>
          <p className="codex-footnote mt-1">
            Once a fiscal year closes, every budget vote can be compared to its outturn.
            The further the spend strays from allocation — either way — the lower the
            stewardship value.
          </p>
        </header>
        <VarianceCurve />
      </section>

      <section className="space-y-4">
        <header>
          <p className="codex-label">Coverage</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            Every rate ships with its data completeness
          </h2>
          <p className="codex-footnote mt-1">
            A high rate built on thin data is a much weaker signal than the same rate
            built on complete data. The site never blends those together.
          </p>
        </header>
        <CoverageExplainer />
      </section>

      <p className="codex-footnote">
        Snapshot as of <span className="text-[var(--codex-ink)]">{stats.asOf}</span> ·
        methodology version{" "}
        <code className="font-[family-name:var(--font-jetbrains-mono)] text-[0.85em] text-[var(--codex-ink)]">
          {stats.methodologyVersion}
        </code>
      </p>
    </div>
  );
}
