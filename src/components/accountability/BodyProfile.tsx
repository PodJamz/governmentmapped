"use client";

import {
  commitmentsForBody,
  deliveryScoreForBody,
  fiscalStewardshipScoreForBody,
  getBodyName,
  mandateFulfilmentScoreForBody,
  mandates as allMandates,
} from "@/lib/accountability-data";
import { CommitmentCard } from "./CommitmentList";
import { ScoreCard } from "./ScorePanel";

type Props = {
  /** Body node id to profile. */
  bodyId: string;
  /** Close the profile (returns to the list). */
  onClose: () => void;
  /** Open an officeholder profile from a commitment card. */
  onOpenOfficeholder?: (id: string) => void;
};

/**
 * Body drill-down: surfaces a body's Delivery, Mandate-fulfilment and
 * Fiscal-stewardship scores side by side (each independently decomposable),
 * its statutory mandates and the commitments it is responsible for.
 */
export function BodyProfile({ bodyId, onClose, onOpenOfficeholder }: Props) {
  const name = getBodyName(bodyId) ?? bodyId;
  const delivery = deliveryScoreForBody(bodyId);
  const mandateFulfilment = mandateFulfilmentScoreForBody(bodyId);
  const fiscal = fiscalStewardshipScoreForBody(bodyId);
  const bodyMandates = allMandates.filter((m) => m.bodyId === bodyId);
  const responsible = commitmentsForBody(bodyId);

  return (
    <div className="space-y-4">
      <button type="button" className="codex-btn px-3 py-1.5" onClick={onClose}>
        ← Back to bodies
      </button>

      <header className="codex-frame rounded-none p-4">
        <div className="codex-knot-rule mb-3" aria-hidden="true" />
        <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[var(--codex-ink)]">
          {name}
        </h2>
        <p className="codex-label mt-1">Public body · accountability scores</p>
      </header>

      <section className="space-y-3">
        <p className="codex-label">Scores</p>
        {delivery && <ScoreCard score={delivery} />}
        {mandateFulfilment && <ScoreCard score={mandateFulfilment} />}
        {fiscal && <ScoreCard score={fiscal} />}
        {!delivery && !mandateFulfilment && !fiscal && (
          <p className="text-sm text-[var(--codex-ink-muted)]">
            No accountability scores are computed for this body.
          </p>
        )}
      </section>

      {bodyMandates.length > 0 && (
        <section className="codex-frame rounded-none p-4">
          <p className="codex-label mb-2">Statutory mandates ({bodyMandates.length})</p>
          <ul className="space-y-2 text-sm">
            {bodyMandates.map((m) => (
              <li key={m.id}>
                <span className="font-[family-name:var(--font-cormorant)] font-semibold text-[var(--codex-ink)]">
                  {m.title}
                </span>
                <p className="text-[13px] leading-relaxed text-[var(--codex-ink-muted)]">
                  {m.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <p className="codex-label mb-2">
          Responsible for {responsible.length} commitment{responsible.length === 1 ? "" : "s"}
        </p>
        {responsible.length === 0 ? (
          <p className="text-sm text-[var(--codex-ink-muted)]">
            No commitments are attributed to this body.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {responsible.map((c) => (
              <CommitmentCard
                key={c.id}
                commitment={c}
                onOpenOfficeholder={onOpenOfficeholder}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
