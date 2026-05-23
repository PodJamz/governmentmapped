"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type SidebarKind = {
  label: string;
  count: number;
  href: string;
};

type Props = {
  kinds: SidebarKind[];
};

/**
 * Left rail for the accountability area. Section A surfaces the entity-kind
 * index with live counts. Section B is a stub for v1 quick filters.
 * Sticky on desktop, drawer on mobile.
 */
export function AccountabilitySidebar({ kinds }: Props) {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => {
    if (href.includes("?")) {
      const base = href.split("?")[0];
      return pathname.replace(/\/$/, "") === base.replace(/\/$/, "");
    }
    return pathname.startsWith(href.replace(/\/$/, ""));
  };

  const content = (
    <div className="space-y-5">
      <section>
        <p className="codex-label mb-2">Explore by kind</p>
        <ul className="space-y-0.5">
          {kinds.map((k) => {
            const active = isActive(k.href);
            return (
              <li key={k.label}>
                <Link
                  href={k.href}
                  onClick={() => setOpen(false)}
                  className={
                    "group flex items-center justify-between gap-2 border-l-2 px-2.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)] " +
                    (active
                      ? "border-[var(--codex-gold-bright)] bg-[var(--codex-parchment-mid)] text-[var(--codex-ink)]"
                      : "border-transparent text-[var(--codex-ink-muted)] hover:border-[var(--codex-border)] hover:bg-[var(--codex-parchment-mid)] hover:text-[var(--codex-ink)]")
                  }
                  aria-current={active ? "page" : undefined}
                >
                  <span className="font-[family-name:var(--font-cormorant)]">{k.label}</span>
                  <span className="font-[family-name:var(--font-jetbrains-mono)] text-[11px] text-[var(--codex-ink-muted)]">
                    {k.count.toLocaleString("en-IE")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <p className="codex-label mb-2">Quick filters</p>
        <p className="text-[12px] leading-relaxed text-[var(--codex-ink-muted)]">
          Filters move here in v1. For now, use the filter panel in the
          dashboard below.
        </p>
      </section>
    </div>
  );

  return (
    <>
      {/* Mobile drawer toggle */}
      <div className="mb-3 md:hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="accountability-sidebar-drawer"
          className="codex-btn inline-flex items-center gap-2 px-3 py-1.5"
        >
          <span aria-hidden="true">{open ? "Hide" : "Show"}</span>
          <span>Navigation</span>
        </button>
      </div>

      {open && (
        <aside
          id="accountability-sidebar-drawer"
          aria-label="Accountability navigation"
          className="codex-frame mb-4 rounded-none p-3 md:hidden"
        >
          {content}
        </aside>
      )}

      <aside
        aria-label="Accountability navigation"
        className="codex-frame sticky top-20 hidden h-fit rounded-none p-3 md:block"
      >
        {content}
      </aside>
    </>
  );
}
