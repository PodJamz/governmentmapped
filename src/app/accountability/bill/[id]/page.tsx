import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bills, divisionsForBill, getBill, humanise } from "@/lib/accountability-data";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import { DivisionCards } from "@/components/accountability/entity/LinkCards";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return bills.map((b) => ({ id: b.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const b = getBill(id);
  return { title: b ? `${b.title} — Bill` : "Bill" };
}

export default async function BillPage({ params }: { params: Params }) {
  const { id } = await params;
  const b = getBill(id);
  if (!b) notFound();

  const divisions = divisionsForBill(b.id);
  const summary = getEntitySummary("bill", b.id);

  return (
    <EntityPage
      kicker="Bill"
      title={b.title}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Bills", href: "/accountability/" },
        { label: b.title },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Legislation",
          name: b.title,
          legislationIdentifier: b.billNumber,
          legislationType: humanise(b.sponsorType),
          identifier: b.id,
          citation: b.sources.map((s) => s.url),
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "bill", id: b.id }} directImpact={summary.directImpact} />
        )}

        <Section label="Details" framed>
          <dl className="grid gap-1.5">
            <FactRow label="Bill number">{b.billNumber}</FactRow>
            <FactRow label="Sponsor type">{humanise(b.sponsorType)}</FactRow>
            {b.sponsor && <FactRow label="Sponsor">{b.sponsor}</FactRow>}
            <FactRow label="Status">{b.status}</FactRow>
          </dl>
        </Section>

        <Section label={`Divisions on this bill (${divisions.length})`} framed={false}>
          <DivisionCards divisions={divisions} empty="No recorded divisions for this bill." />
        </Section>

        <Section label="Sources" framed>
          {b.sources.length > 0 ? (
            <SourceCitations sources={b.sources} />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No sources recorded.</p>
          )}
        </Section>
      </div>
    </EntityPage>
  );
}
