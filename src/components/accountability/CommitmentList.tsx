"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Commitment } from "@/types/accountability";
import {
  commitments as allCommitments,
  getBodyName,
  getMandate,
  getOfficeholder,
  getParty,
  humanise,
} from "@/lib/accountability-data";
import {
  bodyHref,
  commitmentHref,
  mandateHref,
  officeholderHref,
} from "@/lib/accountability-routes";
import { SourceCitations } from "@/components/SourceCitations";
import type { AccountabilityFilters } from "./FilterControls";
import { PartyBadge } from "./PartyBadge";
import { StatusLifecycle } from "./StatusBadge";

const cardLink =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

/** Apply the composable filter set to a commitment list. */
export function filterCommitments(
  list: Commitment[],
  filters: AccountabilityFilters,
): Commitment[] {
  return list.filter((c) => {
    if (filters.partyIds.length > 0) {
      const key = c.partyId ?? "independent";
      if (!filters.partyIds.includes(key)) return false;
    }
    if (filters.policyAreas.length > 0) {
      if (!c.policyArea || !filters.policyAreas.includes(c.policyArea)) return false;
    }
    if (filters.statuses.length > 0 && !filters.statuses.includes(c.status)) return false;
    return true;
  });
}

type CardProps = {
  commitment: Commitment;
};

/** A single expandable commitment card; title and references all link out. */
export function CommitmentCard({ commitment: c }: CardProps) {
  const [open, setOpen] = useState(false);
  const party = getParty(c.partyId);
  const officeholder = getOfficeholder(c.responsibleOfficeholderId);
  const bodyName = getBodyName(c.responsibleBodyId);
  const mandate = getMandate(c.mandateId);

  return (
    <article className="codex-frame rounded-none p-3">
      <div className="flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-[family-name:var(--font-cormorant)] text-base font-semibold leading-snug">
            <Link href={commitmentHref(c.id)} className={cardLink}>
              {c.title}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusLifecycle status={c.status} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Hide details" : "Show details"}
          className="codex-label shrink-0 rounded-sm border border-[var(--codex-border)] px-2 py-1 hover:border-[var(--codex-gold)]"
        >
          {open ? "−" : "+"}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--codex-ink-muted)]">
        <PartyBadge party={party} small />
        <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5">
          {humanise(c.origin)}
        </span>
        {c.policyArea && (
          <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5">
            {humanise(c.policyArea)}
          </span>
        )}
        {c.significance && c.significance !== "standard" && (
          <span className="rounded-sm border border-[var(--codex-gold)] px-1.5 py-0.5 text-[var(--codex-gold)]">
            {humanise(c.significance)}
          </span>
        )}
      </div>

      {open && (
        <div className="mt-3 space-y-2 border-t border-[var(--codex-border)] pt-3 text-sm">
          <p className="leading-relaxed text-[var(--codex-ink)]">{c.description}</p>
          <dl className="grid gap-1 text-[13px]">
            {bodyName && c.responsibleBodyId && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="codex-label">Responsible body</dt>
                <dd>
                  <Link href={bodyHref(c.responsibleBodyId)} className={cardLink}>
                    {bodyName}
                  </Link>
                </dd>
              </div>
            )}
            {officeholder && (
              <div className="flex flex-wrap items-center gap-x-2">
                <dt className="codex-label">Responsible minister</dt>
                <dd>
                  <Link href={officeholderHref(officeholder.id)} className={cardLink}>
                    {officeholder.fullName}
                  </Link>
                </dd>
              </div>
            )}
            {mandate && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="codex-label">Linked mandate</dt>
                <dd>
                  <Link href={mandateHref(mandate.id)} className={cardLink}>
                    {mandate.title}
                  </Link>
                </dd>
              </div>
            )}
            <div className="flex flex-wrap gap-x-2">
              <dt className="codex-label">First stated</dt>
              <dd>{c.firstStatedAt}</dd>
            </div>
            {c.expectedDeliveryBy && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="codex-label">Expected by</dt>
                <dd>{c.expectedDeliveryBy}</dd>
              </div>
            )}
          </dl>
          <SourceCitations sources={c.evidence} heading="Evidence" />
        </div>
      )}
    </article>
  );
}

type Props = {
  filters: AccountabilityFilters;
};

/**
 * Browsable, filterable list of all commitments (Programme for Government +
 * GE2024 manifesto). Covers issue #14.
 */
export function CommitmentList({ filters }: Props) {
  const filtered = useMemo(() => filterCommitments(allCommitments, filters), [filters]);

  return (
    <div className="space-y-3">
      <p className="codex-footnote">
        {filtered.length} of {allCommitments.length} commitments
      </p>
      {filtered.length === 0 ? (
        <p className="text-sm text-[var(--codex-ink-muted)]">
          No commitments match the current filters.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((c) => (
            <CommitmentCard key={c.id} commitment={c} />
          ))}
        </div>
      )}
    </div>
  );
}
