import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EntityPage } from "@/components/accountability/entity/EntityPage";
import { MiniMarkdown } from "@/lib/mini-markdown";

export const metadata: Metadata = {
  title: "Scoring methodology — Accountability ledger",
  description:
    "How the four accountability scoring dimensions (Delivery, Diligence, Mandate-fulfilment, Fiscal-stewardship) are computed.",
};

/** Read the methodology markdown at build time (static export, build-only IO). */
function methodologySource(): string {
  return readFileSync(
    join(process.cwd(), "data", "accountability", "scoring-methodology.md"),
    "utf8",
  );
}

export default function MethodologyPage() {
  const source = methodologySource();
  return (
    <EntityPage
      kicker="Reference"
      title="Accountability scoring methodology"
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Methodology" },
      ]}
    >
      <article className="codex-frame rounded-none p-4 md:p-6">
        <p className="codex-footnote mb-4">
          Every accountability score on this site is computed by the deterministic rules below —
          no learned model. The source of this document is{" "}
          <code className="font-[family-name:var(--font-jetbrains-mono)] text-[0.85em]">
            data/accountability/scoring-methodology.md
          </code>
          .
        </p>
        <MiniMarkdown source={source} />
      </article>
    </EntityPage>
  );
}
