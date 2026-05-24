import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  commitments,
  getCommitment,
  getMandate,
  getOfficeholder,
  getParty,
  humanise,
} from "@/lib/accountability-data";
import {
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import { BodyLink } from "@/components/accountability/entity/LinkCards";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { StatusLifecycle } from "@/components/accountability/StatusBadge";
import { SummaryPanel } from "@/components/accountability/SummaryPanel";
import { EgoGraph } from "@/components/accountability/EgoGraph";
import { getEntitySummary } from "@/lib/summaries-data";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return commitments.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const c = getCommitment(id);
  return { title: c ? `${c.title} — Commitment` : "Commitment" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

export default async function CommitmentPage({ params }: { params: Params }) {
  const { id } = await params;
  const c = getCommitment(id);
  if (!c) notFound();

  const party = getParty(c.partyId);
  const officeholder = getOfficeholder(c.responsibleOfficeholderId);
  const mandate = getMandate(c.mandateId);
  const summary = getEntitySummary("commitment", c.id);

  return (
    <EntityPage
      kicker="Commitment"
      title={c.title}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Commitments", href: "/accountability/" },
        { label: c.title },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: c.title,
          description: c.description,
          dateCreated: c.firstStatedAt,
          dateModified: c.lastUpdatedAt,
          citation: c.evidence.map((s) => s.url),
          sameAs: c.evidence.map((s) => s.url),
        }}
      />

      <div className="space-y-4">
        <SummaryPanel summary={summary} />
        {summary && summary.directImpact.length > 0 && (
          <EgoGraph center={{ kind: "commitment", id: c.id }} directImpact={summary.directImpact} />
        )}

        <Section label="Status" framed>
          <StatusLifecycle status={c.status} />
          <p className="mt-3 leading-relaxed text-[var(--codex-ink)]">{c.description}</p>
        </Section>

        <Section label="Attribution & links" framed>
          <dl className="grid gap-1.5">
            <FactRow label="Origin">{humanise(c.origin)}</FactRow>
            {c.policyArea && <FactRow label="Policy area">{humanise(c.policyArea)}</FactRow>}
            {c.significance && <FactRow label="Significance">{humanise(c.significance)}</FactRow>}
            <FactRow label="Owning party">
              {party ? (
                <Link href={partyHref(party.id)} className={link}>
                  {party.name}
                </Link>
              ) : (
                "Independent / unattributed"
              )}
            </FactRow>
            <FactRow label="Responsible body">
              {c.responsibleBodyId ? <BodyLink bodyId={c.responsibleBodyId} /> : "—"}
            </FactRow>
            <FactRow label="Responsible officeholder">
              {officeholder ? (
                <Link href={officeholderHref(officeholder.id)} className={link}>
                  {officeholder.fullName}
                </Link>
              ) : (
                "—"
              )}
            </FactRow>
            <FactRow label="Linked mandate">
              {mandate ? (
                <Link href={mandateHref(mandate.id)} className={link}>
                  {mandate.title}
                </Link>
              ) : (
                "—"
              )}
            </FactRow>
            <FactRow label="First stated">{c.firstStatedAt}</FactRow>
            <FactRow label="Last reviewed">{c.lastUpdatedAt}</FactRow>
            {c.expectedDeliveryBy && (
              <FactRow label="Expected delivery by">{c.expectedDeliveryBy}</FactRow>
            )}
          </dl>
        </Section>

        <Section label="Evidence & sources" framed>
          <p className="codex-footnote mb-1">
            Every status claim above is backed by a primary source — follow a link to the
            source-of-truth document.
          </p>
          {c.evidence.length > 0 ? (
            <SourceCitations sources={c.evidence} heading="Evidence" />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">
              No evidence sources are recorded for this commitment.
            </p>
          )}
        </Section>

        {c.responsibleBodyId && (
          <p className="codex-footnote">
            This commitment contributes to the Delivery score of{" "}
            <BodyLink bodyId={c.responsibleBodyId} />
            {officeholder && (
              <>
                {" "}and{" "}
                <Link href={officeholderHref(officeholder.id)} className={link}>
                  {officeholder.fullName}
                </Link>
              </>
            )}
            .
          </p>
        )}
      </div>
    </EntityPage>
  );
}
