import Link from "next/link";
import type { EntitySummary, ImpactEdge, EntityRef } from "@/types/accountability";
import { MEADOWS_LEVER_NAME } from "@/lib/meadows";
import {
  billHref,
  bodyHref,
  commitmentHref,
  divisionHref,
  mandateHref,
  methodologyHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import {
  getBill,
  getBodyName,
  getCommitment,
  getDivision,
  getMandate,
  getOfficeholder,
  getParty,
} from "@/lib/accountability-data";

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

function entityDisplayName(ref: EntityRef): string {
  switch (ref.kind) {
    case "bill": return getBill(ref.id)?.title ?? ref.id;
    case "body": return getBodyName(ref.id) ?? ref.id;
    case "commitment": return getCommitment(ref.id)?.title ?? ref.id;
    case "division": return getDivision(ref.id)?.subject ?? ref.id;
    case "mandate": return getMandate(ref.id)?.title ?? ref.id;
    case "officeholder": return getOfficeholder(ref.id)?.fullName ?? ref.id;
    case "party": return getParty(ref.id)?.name ?? ref.id;
  }
}

function entityHref(ref: EntityRef): string {
  switch (ref.kind) {
    case "bill": return billHref(ref.id);
    case "body": return bodyHref(ref.id);
    case "commitment": return commitmentHref(ref.id);
    case "division": return divisionHref(ref.id);
    case "mandate": return mandateHref(ref.id);
    case "officeholder": return officeholderHref(ref.id);
    case "party": return partyHref(ref.id);
  }
}

const KIND_LABEL: Record<EntityRef["kind"], string> = {
  bill: "Bill",
  body: "Body",
  commitment: "Commitment",
  division: "Division",
  mandate: "Mandate",
  officeholder: "Officeholder",
  party: "Party",
};

function ImpactCard({ im }: { im: ImpactEdge }) {
  const name = entityDisplayName(im.target);
  const href = entityHref(im.target);
  return (
    <li className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
          {im.relation}
        </span>
        {im.kind === "indirect" && (
          <span className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-low)] px-1.5 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
            2-hop{im.via ? ` via ${im.via}` : ""}
          </span>
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <Link href={href} className={`${link} font-[family-name:var(--font-cormorant)] text-sm font-semibold`}>
          {name}
        </Link>
        <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
          {KIND_LABEL[im.target.kind]}
        </span>
      </div>
    </li>
  );
}

/**
 * Plain-language summary + semantic impact panel rendered at the top of every
 * entity detail page. Summary bullets are derivative; every bullet cites the
 * underlying records (the records remain the ground truth).
 */
export function SummaryPanel({ summary }: { summary: EntitySummary | null }) {
  if (!summary) {
    return (
      <section className="codex-frame rounded-none p-4">
        <p className="codex-label mb-2">What this means</p>
        <p className="text-sm text-[var(--codex-ink-muted)]">
          No summary generated yet for this entity. The underlying records below remain the source of truth.
        </p>
      </section>
    );
  }

  const { summaryBullets, directImpact, indirectImpact, leveragePoints } = summary;

  return (
    <section className="codex-frame rounded-none p-4 space-y-5">
      <div>
        <p className="codex-label mb-3">What this means</p>
        <ul className="space-y-2.5">
          {summaryBullets.map((b, i) => (
            <li key={i} className="text-[14px] leading-snug text-[var(--codex-ink)]">
              <span>{b.text}</span>
              {b.sources.length > 0 && (
                <span className="ml-1 inline-flex flex-wrap items-baseline gap-x-1">
                  {b.sources.map((s, j) => (
                    <a
                      key={`${i}-${j}`}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className={`${link} text-[11px]`}
                      title={`${s.title} (${s.publisher})`}
                    >
                      [source]
                    </a>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {directImpact.length > 0 && (
        <div>
          <p className="codex-label mb-2">Direct impact ({directImpact.length})</p>
          <ul className="grid gap-2 md:grid-cols-2">
            {directImpact.map((im, i) => (
              <ImpactCard key={`d-${i}`} im={im} />
            ))}
          </ul>
        </div>
      )}

      {indirectImpact.length > 0 && (
        <div>
          <p className="codex-label mb-2">Indirect impact ({indirectImpact.length})</p>
          <p className="codex-footnote mb-2">
            Two-hop relationships traced through the entity above. Useful for spotting downstream knock-on effects.
          </p>
          <ul className="grid gap-2 md:grid-cols-2">
            {indirectImpact.map((im, i) => (
              <ImpactCard key={`i-${i}`} im={im} />
            ))}
          </ul>
        </div>
      )}

      {leveragePoints.length > 0 && (
        <div>
          <p className="codex-label mb-2">Leverage points ({leveragePoints.length})</p>
          <ul className="space-y-2">
            {leveragePoints.map((lp, i) => (
              <li
                key={`lp-${i}`}
                className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2.5 text-[13px] leading-snug text-[var(--codex-ink)]"
              >
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-low)] px-1.5 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
                    Meadows {lp.meadowsLevel}: {MEADOWS_LEVER_NAME[lp.meadowsLevel]}
                  </span>
                  <Link
                    href={`/accountability/system/${lp.systemId}/`}
                    className={`${link} font-[family-name:var(--font-cormorant)] text-sm font-semibold`}
                  >
                    {lp.systemId}
                  </Link>
                  <span className="text-[var(--codex-ink-muted)]">/</span>
                  <span className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] text-[var(--codex-ink-muted)]">
                    {lp.stepId}
                  </span>
                </div>
                <p className="mt-1">{lp.rationale}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="codex-footnote">
        Summary derived from the records cited above.{" "}
        <Link href={methodologyHref} className={link}>
          Read the methodology
        </Link>{" "}
        to understand how this is generated.
      </p>
    </section>
  );
}
