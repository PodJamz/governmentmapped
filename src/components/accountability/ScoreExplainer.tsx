"use client";

import { useState } from "react";
import Link from "next/link";
import type { AccountabilityScore } from "@/types/accountability";
import { methodologyHref } from "@/lib/accountability-routes";

/** Per-dimension plain-language formula, kept in sync with scoring-methodology.md. */
const FORMULAS: Record<AccountabilityScore["dimension"], { formula: string; lines: string[] }> = {
  delivery: {
    formula: "deliveryRate = Σ(value · weight) / Σ(weight)  over counted commitments",
    lines: [
      "Each commitment's status maps to a delivery value: delivered 1.0, partially-delivered 0.5, in-progress 0.3, stalled 0.1, broken 0.0, abandoned 0.0.",
      "A promised commitment that is not yet due is excluded from the rate (counted: false) and counts toward onTrackRate instead.",
      "Each commitment is weighted by significance: flagship 3, standard 1, minor 0.5 (default standard).",
      "deliveryRate is the weight-weighted mean of the delivery values of all counted (due) commitments.",
      "coverage = commitments backed by ≥1 high/medium-confidence evidence source ÷ all commitments.",
    ],
  },
  "mandate-fulfilment": {
    formula: "fulfilmentRate = Σ(value · weight) / Σ(weight)  over counted mandate-linked commitments",
    lines: [
      "Reuses the Delivery status→value mapping and significance weights exactly.",
      "Applies only to commitments linked to one of the body's statutory mandates.",
      "promised commitments are excluded from the rate (counted: false).",
      "coverage = mandate-linked commitments backed by ≥1 high/medium-confidence source ÷ all of them.",
    ],
  },
  diligence: {
    formula: "participationRate = divisions voted in (ta/nil/staon) ÷ divisions held during the term",
    lines: [
      "A division counts only if its date falls within one of the officeholder's terms.",
      "A vote of ta, nil or staon is participation (value 1); absent (no member-vote row) is value 0.",
      "Every in-term division is counted; the score decomposes one row per division.",
      "coverage = term divisions with a member-vote row of any kind ÷ all term divisions.",
    ],
  },
  "fiscal-stewardship": {
    formula: "stewardshipRate = Σ(value · allocation) / Σ(allocation)  over votes with a published outturn",
    lines: [
      "For a vote with an outturn: variance = |allocation − outturn| / allocation; value = max(0, 1 − variance / 0.20).",
      "Spent exactly to allocation scores 1.0; 20% or more off scores 0.0; linear in between.",
      "A vote with no published outturn is excluded (counted: false), contributes value 0, and lowers coverage.",
      "coverage = allocation share of the body's budget backed by a published outturn.",
    ],
  },
};

const DIMENSION_NAME: Record<AccountabilityScore["dimension"], string> = {
  delivery: "Delivery",
  diligence: "Diligence",
  "mandate-fulfilment": "Mandate fulfilment",
  "fiscal-stewardship": "Fiscal stewardship",
};

/**
 * An expandable "How is this calculated?" panel. Makes any score percentage
 * verifiable: shows the exact formula, the status→value and significance→weight
 * mappings, what coverage / on-track mean, and links to the full methodology.
 */
export function ScoreExplainer({ dimension }: { dimension: AccountabilityScore["dimension"] }) {
  const [open, setOpen] = useState(false);
  const f = FORMULAS[dimension];

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="codex-label text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
      >
        {open ? "− Hide" : "+ How is this calculated?"}
      </button>
      {open && (
        <div className="mt-2 space-y-2 border-t border-[var(--codex-border)] pt-2 text-[13px] text-[var(--codex-ink)]">
          <p className="codex-label">{DIMENSION_NAME[dimension]} formula</p>
          <pre className="overflow-x-auto rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2 py-1.5 font-[family-name:var(--font-jetbrains-mono)] text-[11px]">
            {f.formula}
          </pre>
          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-relaxed text-[var(--codex-ink-muted)]">
            {f.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="text-[12px]">
            Scores are deterministic and rules-based — never a learned model. Full method:{" "}
            <Link
              href={methodologyHref}
              className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
            >
              scoring methodology
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
