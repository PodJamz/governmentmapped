import type { Metadata } from "next";
import { EntityPage } from "@/components/accountability/entity/EntityPage";
import { FiscalModel } from "@/components/accountability/fiscal-model/FiscalModel";
import { claimsDataset, parties } from "@/lib/accountability-data";

export const metadata: Metadata = {
  title: "Fiscal model — Accountability ledger",
  description:
    "Toggle parties and the Programme for Government on or off to see the combined annual cost of their stated and estimated fiscal claims against the existing 2025 budget envelope.",
};

export default function FiscalModelPage() {
  return (
    <EntityPage
      kicker="Fiscal model"
      title="Coalition fiscal model"
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Fiscal model" },
      ]}
    >
      <p className="codex-footnote mb-6">
        Every quantified figure each party put in front of voters at GE2024 — and the
        headline figures in the Programme for Government 2025 — turned into one
        line in a structured dataset. Toggle owners on and off below to model the
        combined annual cost, broken down by party, policy area and confidence.
        Stated figures are kept distinct from our unit-cost estimates so you can
        see exactly which numbers are theirs and which are ours.
      </p>
      <FiscalModel dataset={claimsDataset} parties={parties} />
    </EntityPage>
  );
}
