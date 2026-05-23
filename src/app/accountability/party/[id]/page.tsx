import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  commitmentsForParty,
  deliveryScoreForParty,
  getOfficeholder,
  getParty,
  officeholdersForParty,
  parties,
} from "@/lib/accountability-data";
import { officeholderHref } from "@/lib/accountability-routes";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import { CommitmentCards, OfficeholderCards } from "@/components/accountability/entity/LinkCards";
import { ScoreBlock } from "@/components/accountability/entity/ScoreBlock";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { EdgesPanel } from "@/components/accountability/EdgesPanel";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return parties.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const p = getParty(id);
  return { title: p ? `${p.name} — Party` : "Party" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

export default async function PartyPage({ params }: { params: Params }) {
  const { id } = await params;
  const p = getParty(id);
  if (!p) notFound();

  const members = officeholdersForParty(p.id);
  const commitments = commitmentsForParty(p.id);
  const score = deliveryScoreForParty(p.id);
  const leader = getOfficeholder(p.currentLeaderId);
  const summary = getEntitySummary("party", p.id);

  return (
    <EntityPage
      kicker="Political party"
      title={p.name}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Parties", href: "/accountability/" },
        { label: p.name },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: p.name,
          alternateName: p.abbreviation,
          identifier: p.id,
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "party", id: p.id }} directImpact={summary.directImpact} />
        )}

        <Section label="Profile" framed>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block size-4 rounded-full border"
              style={{ backgroundColor: p.colour, borderColor: p.colour }}
            />
            <span className="font-[family-name:var(--font-cinzel)] text-sm font-semibold">
              {p.abbreviation}
            </span>
          </div>
          <dl className="mt-3 grid gap-1.5">
            <FactRow label="Abbreviation">{p.abbreviation}</FactRow>
            {leader && (
              <FactRow label="Current leader">
                <Link href={officeholderHref(leader.id)} className={link}>
                  {leader.fullName}
                </Link>
              </FactRow>
            )}
            <FactRow label="Members">{members.length}</FactRow>
          </dl>
        </Section>

        {score ? (
          <section className="space-y-3">
            <p className="codex-label">Party delivery score</p>
            <ScoreBlock score={score} />
          </section>
        ) : (
          <p className="text-[13px] text-[var(--codex-ink-muted)]">
            No Delivery score — no manifesto commitments are attributed to this party.
          </p>
        )}

        <Section
          label={`Manifesto commitments (${commitments.length})`}
          framed={false}
        >
          <CommitmentCards commitments={commitments} empty="No commitments attributed to this party." />
        </Section>

        <Section label={`Members (${members.length})`} framed={false}>
          <OfficeholderCards officeholders={members} empty="No officeholders recorded for this party." />
        </Section>

        <EdgesPanel nodeRef={{ kind: "party", id: p.id }} />
      </div>
    </EntityPage>
  );
}
