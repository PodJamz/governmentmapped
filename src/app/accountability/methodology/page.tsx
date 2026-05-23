import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EntityPage } from "@/components/accountability/entity/EntityPage";
import {
  MethodologyExplainer,
  type MethodologyStats,
} from "@/components/accountability/methodology/MethodologyExplainer";
import { MiniMarkdown } from "@/lib/mini-markdown";
import {
  diligenceScores,
  fiscalStewardshipScores,
  governmentScore,
  mandateFulfilmentScores,
} from "@/lib/accountability-data";

export const metadata: Metadata = {
  title: "Scoring methodology — Accountability ledger",
  description:
    "How the four accountability scoring dimensions (Delivery, Diligence, Mandate-fulfilment, Fiscal-stewardship) are computed — with interactive visuals.",
};

/** Read the methodology markdown at build time (static export, build-only IO). */
function methodologySource(): string {
  return readFileSync(
    join(process.cwd(), "data", "accountability", "scoring-methodology.md"),
    "utf8",
  );
}

/** Build a small serialisable summary for the client-side explainer. */
function buildStats(): MethodologyStats {
  const gov = governmentScore();
  const avg = (xs: number[]): number =>
    xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;

  return {
    asOf: gov?.asOf ?? diligenceScores[0]?.asOf ?? "—",
    methodologyVersion: gov?.methodologyVersion ?? "accountability-2.0.0",
    delivery: {
      governmentRate: gov?.deliveryRate ?? 0,
      governmentOnTrackRate: gov?.onTrackRate ?? 0,
      governmentCommitmentCount: gov?.commitmentCount ?? 0,
      coverage: gov?.coverage ?? 0,
      entityCount: 0,
    },
    diligence: {
      averageRate: avg(diligenceScores.map((s) => s.participationRate)),
      averageCoverage: avg(diligenceScores.map((s) => s.coverage)),
      entityCount: diligenceScores.length,
    },
    mandate: {
      averageRate: avg(mandateFulfilmentScores.map((s) => s.fulfilmentRate)),
      averageCoverage: avg(mandateFulfilmentScores.map((s) => s.coverage)),
      entityCount: mandateFulfilmentScores.length,
    },
    fiscal: {
      averageRate: avg(fiscalStewardshipScores.map((s) => s.stewardshipRate)),
      averageCoverage: avg(fiscalStewardshipScores.map((s) => s.coverage)),
      entityCount: fiscalStewardshipScores.length,
    },
  };
}

export default function MethodologyPage() {
  const source = methodologySource();
  const stats = buildStats();
  return (
    <EntityPage
      kicker="Reference"
      title="Accountability scoring methodology"
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Methodology" },
      ]}
    >
      <p className="codex-footnote mb-6">
        Every accountability score on this site is computed by deterministic rules — no
        learned model. Below is a visual, interactive walk-through of those rules; the
        precise specification follows it.
      </p>

      <MethodologyExplainer stats={stats} />

      <details className="codex-frame mt-10 rounded-none p-4 md:p-6">
        <summary className="cursor-pointer select-none font-[family-name:var(--font-cinzel)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]">
          Full methodology reference (source markdown)
        </summary>
        <p className="codex-footnote mt-3 mb-4">
          The source of this document is{" "}
          <code className="font-[family-name:var(--font-jetbrains-mono)] text-[0.85em]">
            data/accountability/scoring-methodology.md
          </code>
          . The interactive section above renders the same rules visually.
        </p>
        <MiniMarkdown source={source} />
      </details>
    </EntityPage>
  );
}
