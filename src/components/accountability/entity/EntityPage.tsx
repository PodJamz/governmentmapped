import Link from "next/link";
import { CodexShell } from "@/components/CodexShell";

/** Breadcrumb segment. A href makes it a link; the last segment is plain text. */
export type Crumb = { label: string; href?: string };

type Props = {
  /** Breadcrumb trail, from "Accountability" down to the current entity. */
  crumbs: Crumb[];
  /** Page kicker, e.g. "Commitment" / "Officeholder". */
  kicker: string;
  /** Page heading (entity name). */
  title: string;
  children: React.ReactNode;
};

/**
 * Shared chrome for every accountability entity page: the manuscript shell, a
 * breadcrumb trail back up the data web, a kicker and heading. Server component.
 */
export function EntityPage({ crumbs, kicker, title, children }: Props) {
  return (
    <CodexShell>
      <div className="codex-page codex-page--ink min-h-dvh flex-1">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
          <nav
            className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--codex-ink-muted)]"
            aria-label="Breadcrumb"
          >
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="flex items-center gap-1.5">
                {c.href ? (
                  <Link
                    href={c.href}
                    className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-[var(--codex-ink)]">{c.label}</span>
                )}
                {i < crumbs.length - 1 && <span aria-hidden="true">›</span>}
              </span>
            ))}
          </nav>

          <header className="mb-6">
            <div className="codex-knot-rule mb-3 max-w-md" aria-hidden="true" />
            <p className="codex-label">{kicker}</p>
            <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold leading-tight text-[var(--codex-ink)] md:text-3xl">
              {title}
            </h1>
          </header>

          {children}
        </div>
      </div>
    </CodexShell>
  );
}

/** A bordered section block used throughout entity pages. */
export function Section({
  label,
  children,
  framed = true,
}: {
  label: string;
  children: React.ReactNode;
  framed?: boolean;
}) {
  return (
    <section className={framed ? "codex-frame rounded-none p-4" : ""}>
      <p className="codex-label mb-2">{label}</p>
      {children}
    </section>
  );
}

/** A definition-list row whose value may itself be a link. */
export function FactRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[13px]">
      <dt className="codex-label">{label}</dt>
      <dd className="text-[var(--codex-ink)]">{children}</dd>
    </div>
  );
}
