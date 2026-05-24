import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  commitmentsForMandate,
  getBodyName,
  getMandate,
  mandates,
} from "@/lib/accountability-data";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import { BodyLink, CommitmentCards } from "@/components/accountability/entity/LinkCards";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { EdgesPanel } from "@/components/accountability/EdgesPanel";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return mandates.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const m = getMandate(id);
  return { title: m ? `${m.title} — Mandate` : "Mandate" };
}

export default async function MandatePage({ params }: { params: Params }) {
  const { id } = await params;
  const m = getMandate(id);
  if (!m) notFound();

  const commitments = commitmentsForMandate(m.id);
  const summary = getEntitySummary("mandate", m.id);

  return (
    <EntityPage
      kicker="Statutory mandate"
      title={m.title}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: getBodyName(m.bodyId) ?? "Body", href: `/accountability/body/${m.bodyId}/` },
        { label: m.title },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: m.title,
          description: m.description,
          identifier: m.id,
          citation: m.sources.map((s) => s.url),
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "mandate", id: m.id }} directImpact={summary.directImpact} />
        )}

        <Section label="Duty" framed>
          <p className="leading-relaxed text-[var(--codex-ink)]">{m.description}</p>
          <dl className="mt-3 grid gap-1.5">
            <FactRow label="Owning body">
              <BodyLink bodyId={m.bodyId} />
            </FactRow>
          </dl>
        </Section>

        {m.legislativeReferences && m.legislativeReferences.length > 0 && (
          <Section label="Legislative references" framed>
            <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--codex-ink)]">
              {m.legislativeReferences.map((ref) => (
                <li key={ref}>{ref}</li>
              ))}
            </ul>
          </Section>
        )}

        <Section label={`Linked commitments (${commitments.length})`} framed={false}>
          <CommitmentCards commitments={commitments} empty="No commitments are linked to this mandate." />
        </Section>

        <Section label="Sources" framed>
          {m.sources.length > 0 ? (
            <SourceCitations sources={m.sources} />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No sources recorded.</p>
          )}
        </Section>

        <EdgesPanel nodeRef={{ kind: "mandate", id: m.id }} />
      </div>
    </EntityPage>
  );
}
