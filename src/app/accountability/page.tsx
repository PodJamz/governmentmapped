import type { Metadata } from "next";
import Link from "next/link";
import { AccountabilitySurface } from "@/components/accountability/AccountabilitySurface";
import { claims, commitments } from "@/lib/accountability-data";
import { systems } from "@/lib/systems-data";
import { fiscalModelHref, methodologyHref } from "@/lib/accountability-routes";

export const metadata: Metadata = {
  title: "Accountability ledger - Government of Ireland",
  description:
    "Government commitments, officeholders and decomposable delivery scores for the Irish public sector.",
};

type QuickCard = {
  kicker: string;
  title: string;
  body: string;
  meta: string;
  href: string;
};

const QUICK_CARDS: QuickCard[] = [
  {
    kicker: "Systems",
    title: "System maps",
    body: "Process maps with Meadows leverage points.",
    meta: `${systems.length} system${systems.length === 1 ? "" : "s"} mapped`,
    href: systems[0]
      ? `/accountability/system/${systems[0].id}/`
      : "/accountability/",
  },
  {
    kicker: "Fiscal",
    title: "Coalition fiscal model",
    body: "Interactive cost calculator across coalition manifesto claims.",
    meta: `${claims.length} claim${claims.length === 1 ? "" : "s"}`,
    href: fiscalModelHref,
  },
  {
    kicker: "Ask",
    title: "Question the data",
    body: "Run structured queries with verified sources.",
    meta: `${commitments.length} commitments indexed`,
    href: "/ask/",
  },
  {
    kicker: "Methodology",
    title: "How scores work",
    body: "Decomposable, sourced, never blended.",
    meta: "Four dimensions",
    href: methodologyHref,
  },
];

export default function AccountabilityPage() {
  return (
    <>
      <header className="mb-6">
        <div className="codex-knot-rule mb-3 max-w-md" aria-hidden="true" />
        <h1 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold leading-tight text-[var(--codex-ink)] md:text-3xl">
          <span className="codex-initial" aria-hidden="true">A</span>
          ccountability ledger
        </h1>
        <p className="codex-label mt-2">
          Commitments, officeholders, bodies and four-dimension accountability scores
        </p>
      </header>

      <section
        aria-label="Quick actions"
        className="mb-8 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4"
      >
        {QUICK_CARDS.map((c) => (
          <Link
            key={c.href + c.title}
            href={c.href}
            className="group flex h-full flex-col gap-2 border border-[var(--codex-border)] bg-[var(--codex-parchment)] p-4 transition-colors hover:border-[var(--codex-gold-bright)] hover:bg-[var(--codex-parchment-mid)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)]"
          >
            <p className="codex-label">{c.kicker}</p>
            <h2 className="font-[family-name:var(--font-cormorant)] text-lg font-semibold leading-tight text-[var(--codex-ink)] group-hover:text-[var(--codex-gold-bright)]">
              {c.title}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--codex-ink-muted)]">
              {c.body}
            </p>
            <p className="mt-auto font-[family-name:var(--font-cinzel)] text-[11px] uppercase tracking-[0.12em] text-[var(--codex-ink-muted)]">
              {c.meta}
            </p>
          </Link>
        ))}
      </section>

      <AccountabilitySurface />
    </>
  );
}
