import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  commitmentsForOfficeholder,
  deliveryScoreForOfficeholder,
  diligenceScoreForOfficeholder,
  divisionVotesForOfficeholder,
  getAlias,
  getOfficeholder,
  getParty,
  levelLabel,
  officeholders,
} from "@/lib/accountability-data";
import { partyHref } from "@/lib/accountability-routes";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import {
  BodyLink,
  CommitmentCards,
  DivisionCards,
} from "@/components/accountability/entity/LinkCards";
import { ScoreBlock } from "@/components/accountability/entity/ScoreBlock";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { PartyBadge } from "@/components/accountability/PartyBadge";
import { EdgesPanel } from "@/components/accountability/EdgesPanel";
import { FeaturedInSystems } from "@/components/accountability/FeaturedInSystems";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return officeholders.map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const o = getOfficeholder(id);
  return { title: o ? `${o.fullName} — Officeholder` : "Officeholder" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

export default async function OfficeholderPage({ params }: { params: Params }) {
  const { id } = await params;
  const o = getOfficeholder(id);
  if (!o) notFound();

  const party = getParty(o.partyId);
  const commitments = commitmentsForOfficeholder(o.id);
  const delivery = deliveryScoreForOfficeholder(o.id);
  const diligence = diligenceScoreForOfficeholder(o.id);
  const divisionVotes = divisionVotesForOfficeholder(o.id);
  const alias = getAlias(o.id);
  const currentTerm = o.terms.find((t) => t.to === null);
  const summary = getEntitySummary("officeholder", o.id);

  return (
    <EntityPage
      kicker="Officeholder"
      title={o.fullName}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Officeholders", href: "/accountability/" },
        { label: o.fullName },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: o.fullName,
          jobTitle: currentTerm?.role,
          memberOf: party ? { "@type": "Organization", name: party.name } : undefined,
          sameAs: [
            ...(alias?.externalIds.map((e) => e.sourceUrl) ?? []),
            ...o.sources.map((s) => s.url),
          ],
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "officeholder", id: o.id }} directImpact={summary.directImpact} />
        )}

        <Section label="Profile" framed>
          <div className="flex flex-wrap items-center gap-2">
            <PartyBadge party={party} />
            <span className="rounded-sm border border-[var(--codex-border)] px-2 py-0.5 text-[11px] text-[var(--codex-ink-muted)]">
              {levelLabel(o.level)}
            </span>
            {o.constituency && (
              <span className="rounded-sm border border-[var(--codex-border)] px-2 py-0.5 text-[11px] text-[var(--codex-ink-muted)]">
                {o.constituency}
              </span>
            )}
          </div>
          <dl className="mt-3 grid gap-1.5">
            <FactRow label="Party">
              {party ? (
                <Link href={partyHref(party.id)} className={link}>
                  {party.name}
                </Link>
              ) : (
                "Independent"
              )}
            </FactRow>
            {currentTerm && <FactRow label="Current role">{currentTerm.role}</FactRow>}
          </dl>
        </Section>

        <Section label="Term history" framed>
          <ul className="space-y-2 text-sm">
            {o.terms.map((t, i) => (
              <li key={`${t.role}-${t.from}-${i}`} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-[family-name:var(--font-cormorant)] font-semibold text-[var(--codex-ink)]">
                  {t.role}
                </span>
                <span className="text-[var(--codex-ink-muted)]">at</span>
                <BodyLink bodyId={t.bodyId} />
                <span className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] text-[var(--codex-ink-muted)]">
                  {t.from} → {t.to ?? "present"}
                </span>
              </li>
            ))}
          </ul>
          <SourceCitations sources={o.sources} />
        </Section>

        {alias && alias.externalIds.length > 0 && (
          <Section label="External identifiers" framed>
            <ul className="space-y-1 text-[13px]">
              {alias.externalIds.map((e) => (
                <li key={e.externalId}>
                  <a
                    href={e.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={link}
                  >
                    {e.source}: {e.externalId}
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <section className="space-y-3">
          <p className="codex-label">Accountability scores</p>
          {delivery ? (
            <ScoreBlock score={delivery} />
          ) : (
            <p className="text-[13px] text-[var(--codex-ink-muted)]">
              No Delivery score — no commitments are attributed to this officeholder.
            </p>
          )}
          {diligence ? (
            <ScoreBlock score={diligence} />
          ) : (
            <p className="text-[13px] text-[var(--codex-ink-muted)]">
              No Diligence score — this officeholder&rsquo;s terms cover no recorded division.
            </p>
          )}
        </section>

        <Section label={`Responsible for ${commitments.length} commitment${commitments.length === 1 ? "" : "s"}`} framed={false}>
          <CommitmentCards
            commitments={commitments}
            empty="No commitments are attributed to this officeholder."
          />
        </Section>

        <Section label={`Voting record (${divisionVotes.length} recorded division${divisionVotes.length === 1 ? "" : "s"})`} framed={false}>
          <DivisionCards
            divisions={divisionVotes.map((d) => d.division)}
            votes={new Map(divisionVotes.map((d) => [d.division.id, d.vote]))}
            empty="No recorded member votes for this officeholder."
          />
        </Section>

        <EdgesPanel nodeRef={{ kind: "officeholder", id: o.id }} />
        <FeaturedInSystems nodeRef={{ kind: "officeholder", id: o.id }} />
      </div>
    </EntityPage>
  );
}
