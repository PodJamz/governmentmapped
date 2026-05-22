import Link from "next/link";
import type { Commitment, Division, Mandate, Officeholder } from "@/types/accountability";
import { getBodyName, getParty, humanise, levelLabel } from "@/lib/accountability-data";
import {
  bodyHref,
  commitmentHref,
  divisionHref,
  mandateHref,
  officeholderHref,
} from "@/lib/accountability-routes";
import { StatusBadge } from "../StatusBadge";
import { PartyBadge } from "../PartyBadge";

/** Empty-state line shared by the list components. */
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[var(--codex-ink-muted)]">{children}</p>;
}

const cardBase =
  "block rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2.5 py-2 transition-colors hover:border-[var(--codex-gold)]";

/** A linked grid of commitment cards. */
export function CommitmentCards({
  commitments,
  empty = "No commitments.",
}: {
  commitments: Commitment[];
  empty?: string;
}) {
  if (commitments.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {commitments.map((c) => (
        <li key={c.id}>
          <Link href={commitmentHref(c.id)} className={cardBase}>
            <span className="block font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-crimson)]">
              {c.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={c.status} />
              <span className="text-[11px] text-[var(--codex-ink-muted)]">
                {humanise(c.origin)}
                {c.policyArea ? ` · ${humanise(c.policyArea)}` : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A linked grid of officeholder cards. */
export function OfficeholderCards({
  officeholders,
  empty = "No officeholders.",
}: {
  officeholders: Officeholder[];
  empty?: string;
}) {
  if (officeholders.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {officeholders.map((o) => (
        <li key={o.id}>
          <Link href={officeholderHref(o.id)} className={`flex items-center gap-2 ${cardBase}`}>
            <PartyBadge party={getParty(o.partyId)} small />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-crimson)]">
                {o.fullName}
              </span>
              <span className="block truncate text-[11px] text-[var(--codex-ink-muted)]">
                {levelLabel(o.level)}
                {o.constituency ? ` · ${o.constituency}` : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A linked list of mandate cards. */
export function MandateCards({
  mandates,
  empty = "No mandates.",
}: {
  mandates: Mandate[];
  empty?: string;
}) {
  if (mandates.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="space-y-2">
      {mandates.map((m) => (
        <li key={m.id}>
          <Link href={mandateHref(m.id)} className={cardBase}>
            <span className="block font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-crimson)]">
              {m.title}
            </span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--codex-ink-muted)]">
              {m.description}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A linked grid of division cards. */
export function DivisionCards({
  divisions,
  votes,
  empty = "No divisions.",
}: {
  divisions: Division[];
  /** Optional per-division vote choice (officeholder context). */
  votes?: Map<string, string>;
  empty?: string;
}) {
  if (divisions.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {divisions.map((d) => {
        const v = votes?.get(d.id);
        return (
          <li key={d.id}>
            <Link href={divisionHref(d.id)} className={cardBase}>
              <span className="block font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-crimson)]">
                {d.subject}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--codex-ink-muted)]">
                <span>{humanise(d.chamber)}</span>
                <span>{d.date}</span>
                <span>{humanise(d.outcome)}</span>
                {v && <span className="text-[var(--codex-ink)]">voted {v}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** A single linked body name (or plain text when the body is unknown). */
export function BodyLink({ bodyId }: { bodyId: string | null | undefined }) {
  if (!bodyId) return <span className="text-[var(--codex-ink-muted)]">—</span>;
  return (
    <Link
      href={bodyHref(bodyId)}
      className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
    >
      {getBodyName(bodyId) ?? bodyId}
    </Link>
  );
}
