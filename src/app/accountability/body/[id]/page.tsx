import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  budgetVotesForBody,
  commitmentsForBody,
  deliveryScoreForBody,
  fiscalStewardshipScoreForBody,
  getBodyName,
  LINKED_BODY_IDS,
  mandateFulfilmentScoreForBody,
  mandatesForBody,
} from "@/lib/accountability-data";
import { EntityPage, Section } from "@/components/accountability/entity/EntityPage";
import { CommitmentCards, MandateCards } from "@/components/accountability/entity/LinkCards";
import { ScoreBlock } from "@/components/accountability/entity/ScoreBlock";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { EdgesPanel } from "@/components/accountability/EdgesPanel";
import { FeaturedInSystems } from "@/components/accountability/FeaturedInSystems";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return LINKED_BODY_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  return { title: `${getBodyName(id) ?? id} — Public body` };
}

function euro(v: number): string {
  if (v >= 1e9) return `€${(v / 1e9).toFixed(2)}bn`;
  if (v >= 1e6) return `€${(v / 1e6).toFixed(1)}m`;
  return `€${v.toLocaleString()}`;
}

export default async function BodyPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!LINKED_BODY_IDS.includes(id)) notFound();
  const name = getBodyName(id) ?? id;

  const delivery = deliveryScoreForBody(id);
  const mandateFulfilment = mandateFulfilmentScoreForBody(id);
  const fiscal = fiscalStewardshipScoreForBody(id);
  const bodyMandates = mandatesForBody(id);
  const commitments = commitmentsForBody(id);
  const votes = budgetVotesForBody(id);
  const summary = getEntitySummary("body", id);

  return (
    <EntityPage
      kicker="Public body"
      title={name}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Bodies", href: "/accountability/" },
        { label: name },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "GovernmentOrganization",
          name,
          identifier: id,
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "body", id }} directImpact={summary.directImpact} />
        )}

        <section className="space-y-3">
          <p className="codex-label">Accountability scores</p>
          {delivery && <ScoreBlock score={delivery} />}
          {mandateFulfilment && <ScoreBlock score={mandateFulfilment} />}
          {fiscal && <ScoreBlock score={fiscal} />}
          {!delivery && !mandateFulfilment && !fiscal && (
            <p className="text-sm text-[var(--codex-ink-muted)]">
              No accountability scores are computed for this body.
            </p>
          )}
        </section>

        <Section label={`Statutory mandates (${bodyMandates.length})`} framed={false}>
          <MandateCards mandates={bodyMandates} empty="No mandates recorded for this body." />
        </Section>

        <Section label={`Responsible for ${commitments.length} commitment${commitments.length === 1 ? "" : "s"}`} framed={false}>
          <CommitmentCards commitments={commitments} empty="No commitments attributed to this body." />
        </Section>

        <EdgesPanel nodeRef={{ kind: "body", id }} />
        <FeaturedInSystems nodeRef={{ kind: "body", id }} />

        {votes.length > 0 && (
          <Section label={`Budget votes (${votes.length})`} framed>
            <ul className="space-y-1.5 text-sm">
              {votes.map((v) => (
                <li
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[var(--codex-border)] px-2 py-1.5"
                >
                  <span className="text-[var(--codex-ink)]">
                    Vote {v.voteNumber} — {v.title} ({v.fiscalYear})
                  </span>
                  <span className="text-[12px] text-[var(--codex-ink-muted)]">
                    allocation {euro(v.grossAllocation)} · outturn{" "}
                    {v.outturn === undefined ? "not published" : euro(v.outturn)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </EntityPage>
  );
}
