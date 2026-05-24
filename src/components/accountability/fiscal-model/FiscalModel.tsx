"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Claim, ClaimsDataset, Party, PolicyArea } from "@/types/accountability";
import { claimHref, partyHref } from "@/lib/accountability-routes";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function euro(v: number): string {
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1e9) return `${sign}€${(a / 1e9).toFixed(2)}bn`;
  if (a >= 1e6) return `${sign}€${(a / 1e6).toFixed(0)}m`;
  if (a >= 1e3) return `${sign}€${(a / 1e3).toFixed(0)}k`;
  return `${sign}€${a.toLocaleString()}`;
}

function pct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

function humanise(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Net annual exchequer cost (€) of a claim: positive = costs the state. */
function netAnnualEuros(c: Claim): number {
  const v = c.amountEurosPerYear ?? 0;
  switch (c.nature) {
    case "spend-annual":
    case "transfer":
    case "revenue-cut":
      return v;
    case "revenue-raise":
      return -v;
    case "spend-once":
    case "spend-cumulative":
    case "unit-target":
      return 0;
  }
}

/* -------------------------------------------------------------------------- */
/* Props                                                                      */
/* -------------------------------------------------------------------------- */

export type FiscalModelProps = {
  dataset: ClaimsDataset;
  parties: Party[];
};

/* -------------------------------------------------------------------------- */
/* Main component                                                             */
/* -------------------------------------------------------------------------- */

export function FiscalModel({ dataset, parties }: FiscalModelProps) {
  // Party + PfG selection. PfG is keyed under `__pfg__`.
  const PFG_KEY = "__pfg__";
  const allKeys = useMemo(
    () => [...parties.map((p) => p.id), PFG_KEY],
    [parties],
  );

  const [selected, setSelected] = useState<Set<string>>(new Set(allKeys));

  const partyMeta = useMemo(() => {
    const m = new Map<string, { label: string; colour: string }>();
    for (const p of parties) m.set(p.id, { label: p.abbreviation, colour: p.colour });
    m.set(PFG_KEY, { label: "PfG", colour: "#a67c2a" });
    return m;
  }, [parties]);

  const [excludeUncosted, setExcludeUncosted] = useState(false);
  const [confidenceFilter, setConfidenceFilter] = useState<"all" | "stated">("all");

  const claims = dataset.claims;

  const selectedClaims = useMemo(() => {
    return claims.filter((c) => {
      const key = c.partyId ?? PFG_KEY;
      if (!selected.has(key)) return false;
      if (excludeUncosted && c.confidence === "unstated") return false;
      if (confidenceFilter === "stated" && c.confidence !== "stated") return false;
      return true;
    });
  }, [claims, selected, excludeUncosted, confidenceFilter]);

  // Aggregate net annual cost per party.
  const totalsByOwner = useMemo(() => {
    const sums = new Map<string, number>();
    for (const c of selectedClaims) {
      const key = c.partyId ?? PFG_KEY;
      sums.set(key, (sums.get(key) ?? 0) + netAnnualEuros(c));
    }
    return sums;
  }, [selectedClaims]);

  const totalNetAnnual = useMemo(
    () => Array.from(totalsByOwner.values()).reduce((a, b) => a + b, 0),
    [totalsByOwner],
  );

  // Spend vs revenue breakdown.
  const buckets = useMemo(() => {
    let spend = 0;
    let revenueCut = 0;
    let revenueRaise = 0;
    let oneOff = 0;
    for (const c of selectedClaims) {
      const v = c.amountEurosPerYear ?? 0;
      const total = c.amountEuros ?? 0;
      switch (c.nature) {
        case "spend-annual":
        case "transfer":
          spend += v;
          break;
        case "revenue-cut":
          revenueCut += v;
          break;
        case "revenue-raise":
          revenueRaise += v;
          break;
        case "spend-once":
        case "spend-cumulative":
          oneOff += total;
          break;
        default:
          break;
      }
    }
    return { spend, revenueCut, revenueRaise, oneOff };
  }, [selectedClaims]);

  // By policy area.
  const totalsByPolicy = useMemo(() => {
    const sums = new Map<string, number>();
    for (const c of selectedClaims) {
      const k = (c.policyArea ?? "unclassified") as string;
      sums.set(k, (sums.get(k) ?? 0) + netAnnualEuros(c));
    }
    return [...sums.entries()].sort((a, b) => b[1] - a[1]);
  }, [selectedClaims]);

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  const baselineExpenditure = dataset.baselines.totalGrossExpenditure;
  const baselineRevenue = dataset.baselines.totalTaxRevenue;

  return (
    <div className="space-y-6">
      <PartyToggles
        parties={parties}
        partyMeta={partyMeta}
        selected={selected}
        setSelected={setSelected}
        allKeys={allKeys}
        toggle={toggle}
        excludeUncosted={excludeUncosted}
        setExcludeUncosted={setExcludeUncosted}
        confidenceFilter={confidenceFilter}
        setConfidenceFilter={setConfidenceFilter}
      />

      <HeadlineTotals
        totalNetAnnual={totalNetAnnual}
        buckets={buckets}
        baselineExpenditure={baselineExpenditure}
        baselineRevenue={baselineRevenue}
        baselineYear={dataset.baselines.fiscalYear}
      />

      <PerOwnerBars
        parties={parties}
        partyMeta={partyMeta}
        totalsByOwner={totalsByOwner}
        selected={selected}
      />

      <PolicyAreaBars totalsByPolicy={totalsByPolicy} />

      <ClaimsList
        claims={selectedClaims}
        partyMeta={partyMeta}
      />

      <p className="codex-footnote">
        Baseline: 2025 gross voted expenditure {euro(baselineExpenditure)}, tax revenue{" "}
        {euro(baselineRevenue)}. Method version{" "}
        <code className="font-[family-name:var(--font-jetbrains-mono)] text-[0.85em]">
          {dataset.version}
        </code>{" "}
        · as of {dataset.asOf}. See the{" "}
        <Link
          href="/accountability/methodology/"
          className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
        >
          accountability methodology
        </Link>{" "}
        for how the broader ledger works; this fiscal-claim layer is a sibling.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Subcomponents                                                              */
/* -------------------------------------------------------------------------- */

function PartyToggles({
  parties,
  partyMeta,
  selected,
  setSelected,
  allKeys,
  toggle,
  excludeUncosted,
  setExcludeUncosted,
  confidenceFilter,
  setConfidenceFilter,
}: {
  parties: Party[];
  partyMeta: Map<string, { label: string; colour: string }>;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  allKeys: string[];
  toggle: (k: string) => void;
  excludeUncosted: boolean;
  setExcludeUncosted: (v: boolean) => void;
  confidenceFilter: "all" | "stated";
  setConfidenceFilter: (v: "all" | "stated") => void;
}) {
  return (
    <section className="codex-frame rounded-none p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="codex-label">Step 1 · Pick a coalition</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
            Toggle parties on or off to model their combined claims
          </h2>
        </div>
        <div className="flex gap-2 text-[12px]">
          <button
            type="button"
            onClick={() => setSelected(new Set(allKeys))}
            className="codex-label rounded-sm border border-[var(--codex-border)] px-2 py-1 text-[var(--codex-ink-muted)] hover:border-[var(--codex-gold)] hover:text-[var(--codex-ink)]"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="codex-label rounded-sm border border-[var(--codex-border)] px-2 py-1 text-[var(--codex-ink-muted)] hover:border-[var(--codex-gold)] hover:text-[var(--codex-ink)]"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {parties.map((p) => {
          const active = selected.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p.id)}
              aria-pressed={active}
              className={
                "rounded-sm border px-3 py-1.5 text-[12px] font-semibold transition-colors " +
                (active
                  ? "text-[var(--codex-ink)]"
                  : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
              }
              style={
                active
                  ? {
                      borderColor: p.colour,
                      backgroundColor: p.colour + "22",
                    }
                  : undefined
              }
            >
              {p.abbreviation} · {p.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => toggle("__pfg__")}
          aria-pressed={selected.has("__pfg__")}
          className={
            "rounded-sm border px-3 py-1.5 text-[12px] font-semibold transition-colors " +
            (selected.has("__pfg__")
              ? "text-[var(--codex-ink)]"
              : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
          }
          style={
            selected.has("__pfg__")
              ? {
                  borderColor: "#a67c2a",
                  backgroundColor: "#a67c2a22",
                }
              : undefined
          }
        >
          PfG · Programme for Government
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--codex-border)] pt-3 text-[12px] text-[var(--codex-ink-muted)]">
        <span className="codex-label">Filters</span>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={excludeUncosted}
            onChange={(e) => setExcludeUncosted(e.target.checked)}
            className="accent-[var(--codex-gold)]"
          />
          Hide claims with no figure
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={confidenceFilter === "stated"}
            onChange={(e) =>
              setConfidenceFilter(e.target.checked ? "stated" : "all")
            }
            className="accent-[var(--codex-gold)]"
          />
          Stated figures only (hide our estimates)
        </label>
      </div>
    </section>
  );
}

function HeadlineTotals({
  totalNetAnnual,
  buckets,
  baselineExpenditure,
  baselineRevenue,
  baselineYear,
}: {
  totalNetAnnual: number;
  buckets: { spend: number; revenueCut: number; revenueRaise: number; oneOff: number };
  baselineExpenditure: number;
  baselineRevenue: number;
  baselineYear: number;
}) {
  const expShare = totalNetAnnual / baselineExpenditure;
  const overspend = totalNetAnnual > baselineExpenditure * 0.05;

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label">Step 2 · The annual arithmetic</p>
      <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
        Net annual cost vs the existing budget
      </h2>

      <div className="mt-3 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="codex-label">Net new annual cost (spend − new revenue)</p>
          <p
            className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold"
            style={{ color: overspend ? "#df8a93" : "var(--codex-ink)" }}
          >
            {euro(totalNetAnnual)}
          </p>
          <p className="codex-footnote">
            = {pct(expShare)} of the {baselineYear} gross voted budget (
            {euro(baselineExpenditure)}).
          </p>

          <div className="mt-3">
            <BudgetBar
              netCost={totalNetAnnual}
              baseline={baselineExpenditure}
            />
          </div>
        </div>

        <div className="grid content-start gap-2 text-[13px]">
          <BucketRow label="Recurring spend + transfers" value={buckets.spend} colour="#3f7d4f" />
          <BucketRow label="Revenue cuts (tax reductions)" value={buckets.revenueCut} colour="#b07a2c" />
          <BucketRow label="Revenue raises (new taxes)" value={-buckets.revenueRaise} colour="#3a6ea5" />
          <BucketRow label="One-off / cumulative spend" value={buckets.oneOff} colour="#8a5a9e" subtle />
        </div>
      </div>
    </section>
  );
}

function BucketRow({
  label,
  value,
  colour,
  subtle,
}: {
  label: string;
  value: number;
  colour: string;
  subtle?: boolean;
}) {
  return (
    <div className={"flex items-center justify-between gap-2 " + (subtle ? "opacity-70" : "")}>
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ background: colour }}
        />
        <span className="text-[var(--codex-ink)]">{label}</span>
      </span>
      <span className="font-[family-name:var(--font-jetbrains-mono)] text-[var(--codex-ink)]">
        {euro(value)}
      </span>
    </div>
  );
}

function BudgetBar({
  netCost,
  baseline,
}: {
  netCost: number;
  baseline: number;
}) {
  // Show the new annual cost as a strip alongside the baseline.
  const W = 600;
  const H = 60;
  const PL = 10;
  const PR = 10;
  const innerW = W - PL - PR;
  const baselineW = innerW * 0.85; // baseline always at 85% of strip
  const netW = baseline > 0 ? Math.min(netCost / baseline, 1.5) * baselineW : 0;
  const overshoot = netW > baselineW;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={`Net annual cost ${euro(netCost)} alongside the ${euro(baseline)} baseline budget`}
    >
      {/* Baseline bar */}
      <rect
        x={PL}
        y={20}
        width={baselineW}
        height={14}
        fill="var(--codex-parchment-mid)"
        stroke="var(--codex-border)"
      />
      <text x={PL} y={14} fontSize={9} fill="var(--codex-ink-muted)">
        2025 gross voted budget ≈ {euro(baseline)}
      </text>
      {/* Net cost bar */}
      <rect
        x={PL}
        y={38}
        width={Math.max(netW, 2)}
        height={14}
        fill={overshoot ? "#df8a93" : "#3f7d4f"}
        stroke="var(--codex-border)"
      />
      <text x={PL} y={H - 1} fontSize={9} fill="var(--codex-ink-muted)">
        Combined claims = {euro(netCost)}
        {overshoot ? "  — exceeds baseline" : ""}
      </text>
    </svg>
  );
}

function PerOwnerBars({
  parties,
  partyMeta,
  totalsByOwner,
  selected,
}: {
  parties: Party[];
  partyMeta: Map<string, { label: string; colour: string }>;
  totalsByOwner: Map<string, number>;
  selected: Set<string>;
}) {
  const owners: Array<{ key: string; label: string; colour: string }> = [
    ...parties.map((p) => ({
      key: p.id,
      label: p.name,
      colour: p.colour,
    })),
    { key: "__pfg__", label: "Programme for Government", colour: "#a67c2a" },
  ];

  const visible = owners.filter((o) => selected.has(o.key) && (totalsByOwner.get(o.key) ?? 0) !== 0);
  const max = visible.length
    ? Math.max(...visible.map((o) => totalsByOwner.get(o.key) ?? 0))
    : 1;

  if (visible.length === 0) {
    return (
      <section className="codex-frame rounded-none p-4">
        <p className="codex-label">Step 3 · Per-owner annual cost</p>
        <p className="codex-footnote mt-2">
          No owners with non-zero net annual cost in the current selection.
        </p>
      </section>
    );
  }

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label">Step 3 · Per-owner annual cost</p>
      <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
        How each selected party stacks up
      </h2>
      <div className="mt-3 grid gap-1.5 text-[13px]">
        {visible
          .sort((a, b) => (totalsByOwner.get(b.key) ?? 0) - (totalsByOwner.get(a.key) ?? 0))
          .map((o) => {
            const v = totalsByOwner.get(o.key) ?? 0;
            return (
              <div
                key={o.key}
                className="grid grid-cols-[160px_1fr_90px] items-center gap-2"
              >
                <Link
                  href={o.key === "__pfg__" ? "/accountability/" : partyHref(o.key)}
                  className="truncate text-[var(--codex-ink)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
                >
                  {o.label}
                </Link>
                <div className="h-5 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)]">
                  <div
                    className="h-full rounded-sm"
                    style={{
                      width: `${Math.max(2, (v / max) * 100)}%`,
                      background: o.colour,
                    }}
                  />
                </div>
                <span className="text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                  {euro(v)}
                </span>
              </div>
            );
          })}
      </div>
    </section>
  );
}

function PolicyAreaBars({
  totalsByPolicy,
}: {
  totalsByPolicy: Array<[string, number]>;
}) {
  const nonZero = totalsByPolicy.filter(([, v]) => v !== 0);
  if (nonZero.length === 0) {
    return (
      <section className="codex-frame rounded-none p-4">
        <p className="codex-label">Step 4 · By policy area</p>
        <p className="codex-footnote mt-2">No policy-area totals to show.</p>
      </section>
    );
  }
  const max = Math.max(...nonZero.map(([, v]) => v));
  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label">Step 4 · By policy area</p>
      <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
        Where the money goes (or stays)
      </h2>
      <div className="mt-3 grid gap-1.5 text-[13px]">
        {nonZero.slice(0, 14).map(([area, v]) => (
          <div
            key={area}
            className="grid grid-cols-[160px_1fr_90px] items-center gap-2"
          >
            <span className="truncate text-[var(--codex-ink)]">{humanise(area)}</span>
            <div className="h-5 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)]">
              <div
                className="h-full rounded-sm"
                style={{
                  width: `${Math.max(2, (v / max) * 100)}%`,
                  background: v >= 0 ? "#3f7d4f" : "#3a6ea5",
                }}
              />
            </div>
            <span className="text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
              {euro(v)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ClaimsList({
  claims,
  partyMeta,
}: {
  claims: Claim[];
  partyMeta: Map<string, { label: string; colour: string }>;
}) {
  const sorted = [...claims].sort(
    (a, b) => Math.abs(netAnnualEuros(b)) - Math.abs(netAnnualEuros(a)),
  );
  const PFG_KEY = "__pfg__";

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label">Step 5 · The underlying claims</p>
      <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
        Every claim feeding the totals above ({sorted.length})
      </h2>
      <p className="codex-footnote mt-1">
        Click any claim to see its source, derivation, and (where present) the
        commitment it underwrites.
      </p>

      <ul className="mt-3 divide-y divide-[var(--codex-border)] text-[13px]">
        {sorted.map((c) => {
          const ownerKey = c.partyId ?? PFG_KEY;
          const meta = partyMeta.get(ownerKey);
          const net = netAnnualEuros(c);
          return (
            <li key={c.id} className="grid grid-cols-[1fr_auto] gap-3 py-2">
              <div className="min-w-0">
                <Link
                  href={claimHref(c.id)}
                  className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
                >
                  {c.title}
                </Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--codex-ink-muted)]">
                  <span
                    className="rounded-sm border px-1.5 py-0.5 text-[10.5px] font-semibold"
                    style={
                      meta
                        ? {
                            borderColor: meta.colour,
                            color: "var(--codex-ink)",
                            backgroundColor: meta.colour + "22",
                          }
                        : undefined
                    }
                  >
                    {meta?.label ?? ownerKey}
                  </span>
                  {c.policyArea && <span>{humanise(c.policyArea)}</span>}
                  <span>{c.nature.replace(/-/g, " ")}</span>
                  <span
                    className={
                      c.confidence === "stated"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : c.confidence === "unstated"
                          ? "text-amber-700 dark:text-amber-300"
                          : ""
                    }
                  >
                    {c.confidence}
                  </span>
                </div>
              </div>
              <span className="self-center text-right font-[family-name:var(--font-jetbrains-mono)] text-[12px] text-[var(--codex-ink)]">
                {net === 0 ? "—" : euro(net) + "/yr"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
