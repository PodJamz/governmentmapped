import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  claims,
  getClaim,
  getCommitment,
  getParty,
  humanise,
} from "@/lib/accountability-data";
import {
  commitmentHref,
  fiscalModelHref,
  partyHref,
} from "@/lib/accountability-routes";
import { SourceCitations } from "@/components/SourceCitations";
import { EntityPage, FactRow, Section } from "@/components/accountability/entity/EntityPage";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return claims.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const c = getClaim(id);
  return { title: c ? `${c.title} — Fiscal claim` : "Fiscal claim" };
}

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

function euro(v: number | undefined): string {
  if (v === undefined || v === null) return "—";
  if (v >= 1e9) return `€${(v / 1e9).toFixed(2)}bn`;
  if (v >= 1e6) return `€${(v / 1e6).toFixed(0)}m`;
  if (v >= 1e3) return `€${(v / 1e3).toFixed(0)}k`;
  return `€${v.toLocaleString()}`;
}

const CONFIDENCE_LABEL = {
  stated: "Stated in source",
  "estimated-from-unit": "Estimated from unit count × unit cost",
  unstated: "No figure stated",
} as const;

const NATURE_LABEL = {
  "spend-annual": "Recurring annual spend",
  "spend-once": "One-time spend",
  "spend-cumulative": "Cumulative programme spend",
  "revenue-cut": "Revenue cut (tax / charge reduction)",
  "revenue-raise": "Revenue raise (new / increased tax)",
  transfer: "Welfare or transfer payment",
  "unit-target": "Unit target (no fiscal figure)",
} as const;

export default async function ClaimPage({ params }: { params: Params }) {
  const { id } = await params;
  const c = getClaim(id);
  if (!c) notFound();

  const party = getParty(c.partyId);
  const commitment = c.commitmentId ? getCommitment(c.commitmentId) : undefined;
  const ownerLabel = c.partyId
    ? party?.name ?? c.partyId
    : "Programme for Government";

  return (
    <EntityPage
      kicker="Fiscal claim"
      title={c.title}
      crumbs={[
        { label: "Accountability", href: "/accountability/" },
        { label: "Fiscal model", href: fiscalModelHref },
        { label: c.title },
      ]}
    >
      <div className="space-y-4">
        <Section label="Headline figure" framed>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <p className="codex-label">Per-year impact</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[var(--codex-ink)]">
                {euro(c.amountEurosPerYear)}
              </p>
              <p className="codex-footnote">{NATURE_LABEL[c.nature]}</p>
            </div>
            <div>
              <p className="codex-label">Total over horizon</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[var(--codex-ink)]">
                {euro(c.amountEuros)}
              </p>
              <p className="codex-footnote">
                {c.startYear ?? "?"}
                {c.endYear ? `–${c.endYear}` : c.startYear ? " onwards" : ""}
              </p>
            </div>
            <div>
              <p className="codex-label">Confidence</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-xl font-semibold text-[var(--codex-ink)]">
                {CONFIDENCE_LABEL[c.confidence]}
              </p>
              {c.confidence === "estimated-from-unit" && c.derivedUnitCostEuros && (
                <p className="codex-footnote">
                  {c.unitCount?.toLocaleString()} {c.unit} × {euro(c.derivedUnitCostEuros)}
                </p>
              )}
            </div>
          </div>
          <p className="mt-3 leading-relaxed text-[var(--codex-ink)]">{c.description}</p>
          {c.note && (
            <p className="codex-footnote mt-2 border-l-2 border-[var(--codex-gold)] pl-3">
              {c.note}
            </p>
          )}
        </Section>

        <Section label="Attribution & links" framed>
          <dl className="grid gap-1.5">
            <FactRow label="Origin">{humanise(c.origin)}</FactRow>
            <FactRow label="Owner">
              {party ? (
                <Link href={partyHref(party.id)} className={link}>
                  {ownerLabel}
                </Link>
              ) : (
                ownerLabel
              )}
            </FactRow>
            {c.policyArea && <FactRow label="Policy area">{humanise(c.policyArea)}</FactRow>}
            <FactRow label="Underwrites commitment">
              {commitment ? (
                <Link href={commitmentHref(commitment.id)} className={link}>
                  {commitment.title}
                </Link>
              ) : (
                "Standalone fiscal claim"
              )}
            </FactRow>
            {c.unit && (
              <FactRow label="Unit target">
                {c.unitCount?.toLocaleString()} {c.unit}
              </FactRow>
            )}
            <FactRow label="First stated">{c.firstStatedAt}</FactRow>
            <FactRow label="Last reviewed">{c.lastUpdatedAt}</FactRow>
          </dl>
        </Section>

        {c.verificationNotes && (
          <Section label="Verification" framed>
            <p className="codex-footnote mb-2">
              Cross-checked against the source document. Quote captured verbatim where the
              figure is directly stated; gaps and mismatches are noted honestly.
            </p>
            <blockquote className="border-l-2 border-[var(--codex-border)] pl-3 text-sm italic text-[var(--codex-ink)]">
              {c.verificationNotes}
            </blockquote>
          </Section>
        )}

        <Section label="Evidence & sources" framed>
          <p className="codex-footnote mb-1">
            Every euro figure above ultimately traces back to the source document below.
          </p>
          {c.sources.length > 0 ? (
            <SourceCitations sources={c.sources} heading="Source" />
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">
              No source citations are recorded for this claim.
            </p>
          )}
        </Section>

        <p className="codex-footnote">
          See this claim in coalition context on the{" "}
          <Link href={fiscalModelHref} className={link}>
            fiscal model
          </Link>
          .
        </p>
      </div>
    </EntityPage>
  );
}
