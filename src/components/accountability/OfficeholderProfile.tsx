"use client";

import {
  commitmentsForOfficeholder,
  deliveryScoreForOfficeholder,
  diligenceScoreForOfficeholder,
  getBodyName,
  getOfficeholder,
  getParty,
  levelLabel,
} from "@/lib/accountability-data";
import { SourceCitations } from "@/components/SourceCitations";
import { PartyBadge } from "./PartyBadge";
import { CommitmentCard } from "./CommitmentList";
import { ScoreCard } from "./ScorePanel";

type Props = {
  /** Officeholder id to profile. */
  officeholderId: string;
  /** Close the profile (returns to the list). */
  onClose: () => void;
};

/**
 * Politician profile view: name, party, level, constituency, term history and
 * the commitments the officeholder is responsible for. Covers issue #13.
 */
export function OfficeholderProfile({ officeholderId, onClose }: Props) {
  const officeholder = getOfficeholder(officeholderId);

  if (!officeholder) {
    return (
      <div className="codex-frame rounded-none p-4">
        <p className="text-sm text-[var(--codex-ink-muted)]">Officeholder not found.</p>
        <button type="button" className="codex-btn mt-3 px-3 py-1.5" onClick={onClose}>
          Back
        </button>
      </div>
    );
  }

  const party = getParty(officeholder.partyId);
  const responsible = commitmentsForOfficeholder(officeholder.id);
  const deliveryScore = deliveryScoreForOfficeholder(officeholder.id);
  const diligenceScore = diligenceScoreForOfficeholder(officeholder.id);
  const currentTerm = officeholder.terms.find((t) => t.to === null);

  return (
    <div className="space-y-4">
      <button type="button" className="codex-btn px-3 py-1.5" onClick={onClose}>
        ← Back to roll
      </button>

      <header className="codex-frame rounded-none p-4">
        <div className="codex-knot-rule mb-3" aria-hidden="true" />
        <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[var(--codex-ink)]">
          {officeholder.fullName}
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <PartyBadge party={party} />
          <span className="rounded-sm border border-[var(--codex-border)] px-2 py-0.5 text-[11px] text-[var(--codex-ink-muted)]">
            {levelLabel(officeholder.level)}
          </span>
          {officeholder.constituency && (
            <span className="rounded-sm border border-[var(--codex-border)] px-2 py-0.5 text-[11px] text-[var(--codex-ink-muted)]">
              {officeholder.constituency}
            </span>
          )}
          {currentTerm && (
            <span className="text-[13px] text-[var(--codex-ink)]">
              {currentTerm.role}
            </span>
          )}
        </div>
      </header>

      <section className="codex-frame rounded-none p-4">
        <p className="codex-label mb-2">Term history</p>
        <ul className="space-y-2 text-sm">
          {officeholder.terms.map((t, i) => (
            <li key={`${t.role}-${t.from}-${i}`} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-[family-name:var(--font-cormorant)] font-semibold text-[var(--codex-ink)]">
                {t.role}
              </span>
              <span className="text-[var(--codex-ink-muted)]">
                {getBodyName(t.bodyId)}
              </span>
              <span className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] text-[var(--codex-ink-muted)]">
                {t.from} → {t.to ?? "present"}
              </span>
            </li>
          ))}
        </ul>
        <SourceCitations sources={officeholder.sources} />
      </section>

      {(deliveryScore || diligenceScore) && (
        <section className="space-y-3">
          <p className="codex-label">Accountability scores</p>
          {deliveryScore && <ScoreCard score={deliveryScore} />}
          {diligenceScore && <ScoreCard score={diligenceScore} />}
          {!deliveryScore && (
            <p className="text-[13px] text-[var(--codex-ink-muted)]">
              No Delivery score: no commitments are attributed to this officeholder.
            </p>
          )}
          {!diligenceScore && (
            <p className="text-[13px] text-[var(--codex-ink-muted)]">
              No Diligence score: this officeholder&rsquo;s terms cover no recorded division.
            </p>
          )}
        </section>
      )}

      <section>
        <p className="codex-label mb-2">
          Responsible for {responsible.length} commitment{responsible.length === 1 ? "" : "s"}
        </p>
        {responsible.length === 0 ? (
          <p className="text-sm text-[var(--codex-ink-muted)]">
            No commitments are attributed to this officeholder.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {responsible.map((c) => (
              <CommitmentCard key={c.id} commitment={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
