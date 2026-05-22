import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  divisions,
  getBill,
  getDivision,
  getOfficeholder,
  getParty,
  humanise,
  votesForDivision,
} from "@/lib/accountability-data";
import { billHref, officeholderHref } from "@/lib/accountability-routes";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";
import { JsonLd } from "@/components/accountability/entity/JsonLd";
import { PartyBadge } from "@/components/accountability/PartyBadge";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return divisions.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const d = getDivision(id);
  return { title: d ? `${d.subject} (${d.date}) — Division` : "Division" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

const VOTE_BADGE: Record<string, string> = {
  ta: "border-emerald-600/40 bg-emerald-500/15 text-emerald-700",
  nil: "border-red-700/40 bg-red-600/15 text-red-700",
  staon: "border-amber-600/40 bg-amber-500/15 text-amber-700",
  absent: "border-zinc-500/40 bg-zinc-500/15 text-zinc-600",
};

export default async function DivisionPage({ params }: { params: Params }) {
  const { id } = await params;
  const d = getDivision(id);
  if (!d) notFound();

  const bill = getBill(d.billId);
  const votes = votesForDivision(d.id);

  return (
    <EntityPage
      kicker={`${humanise(d.chamber)} division · ${d.date}`}
      title={d.subject}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Divisions", href: "/accountability/" },
        { label: d.subject },
      ]}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: d.subject,
          startDate: d.date,
          identifier: d.id,
        }}
      />

      <div className="space-y-4">
        <Section label="Outcome" framed>
          <dl className="grid gap-1.5">
            <FactRow label="Chamber">{humanise(d.chamber)}</FactRow>
            <FactRow label="Date">{d.date}</FactRow>
            <FactRow label="Outcome">{humanise(d.outcome)}</FactRow>
            <FactRow label="Tallies">
              Tá {d.tallies.ta} · Níl {d.tallies.nil} · Staon {d.tallies.staon}
            </FactRow>
            <FactRow label="Bill">
              {bill ? (
                <Link href={billHref(bill.id)} className={link}>
                  {bill.title}
                </Link>
              ) : (
                "No associated bill"
              )}
            </FactRow>
          </dl>
        </Section>

        <Section label={`Member votes (${votes.length})`} framed>
          {votes.length === 0 ? (
            <p className="text-sm text-[var(--codex-ink-muted)]">No member votes recorded.</p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {votes.map((v) => {
                const o = getOfficeholder(v.officeholderId);
                return (
                  <li key={v.officeholderId}>
                    <Link
                      href={officeholderHref(v.officeholderId)}
                      className="flex items-center gap-2 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2.5 py-1.5 transition-colors hover:border-[var(--codex-gold)]"
                    >
                      <PartyBadge party={getParty(o?.partyId)} small />
                      <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--codex-crimson)]">
                        {o?.fullName ?? v.officeholderId}
                      </span>
                      <span
                        className={
                          "rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide " +
                          (VOTE_BADGE[v.vote] ?? VOTE_BADGE.absent)
                        }
                      >
                        {v.vote}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section label="Sources" framed>
          {d.sources.length > 0 ? (
            <SourceCitations sources={d.sources} />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No sources recorded.</p>
          )}
        </Section>
      </div>
    </EntityPage>
  );
}
