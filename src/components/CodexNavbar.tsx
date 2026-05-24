"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";

const PRIMARY_LINKS: { href: string; label: string; match: (p: string) => boolean }[] = [
  { href: "/", label: "Atlas", match: (p) => p === "/" || p === "" },
  {
    href: "/accountability/",
    label: "Accountability",
    match: (p) => p.startsWith("/accountability"),
  },
  { href: "/ask/", label: "Ask", match: (p) => p.startsWith("/ask") },
  {
    href: "/projects/",
    label: "Projects",
    match: (p) => p.startsWith("/projects"),
  },
  {
    href: "/accountability/methodology/",
    label: "Methodology",
    match: (p) => p.startsWith("/accountability/methodology"),
  },
];

/**
 * Site-wide top navigation. Sticky, hairline-ruled, parchment-themed.
 * Mobile collapses the centre nav into a hamburger dropdown.
 */
export function CodexNavbar() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const { isLoaded, isSignedIn } = useAuth();

  // Methodology is a sub-route of accountability; resolve its "active" state
  // explicitly so we don't double-highlight.
  const isMethodology = pathname.startsWith("/accountability/methodology");

  return (
    <nav
      role="navigation"
      aria-label="Primary"
      className="sticky top-0 z-50 border-b border-[var(--codex-border)] bg-[var(--codex-parchment)] backdrop-blur"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[60] focus:rounded-sm focus:border focus:border-[var(--codex-gold)] focus:bg-[var(--codex-parchment-mid)] focus:px-3 focus:py-1.5 focus:text-sm focus:text-[var(--codex-ink)]"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 md:h-16 md:px-8">
        <Link
          href="/"
          className="font-[family-name:var(--font-cormorant)] text-xl font-semibold leading-none tracking-wide text-[var(--codex-ink)] md:text-2xl"
        >
          <span className="text-[var(--codex-gold-bright)]">E</span>ire
        </Link>

        <ul className="ml-4 hidden flex-1 items-center gap-1 md:flex">
          {PRIMARY_LINKS.map((l) => {
            const active = l.label === "Methodology"
              ? isMethodology
              : l.label === "Accountability"
              ? l.match(pathname) && !isMethodology
              : l.match(pathname);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={
                    "relative inline-flex items-center px-3 py-2 font-[family-name:var(--font-cinzel)] text-[0.72rem] font-semibold uppercase tracking-[0.14em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--codex-gold)] " +
                    (active
                      ? "text-[var(--codex-ink)]"
                      : "text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
                  }
                  aria-current={active ? "page" : undefined}
                >
                  {l.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 -bottom-px h-[2px] bg-[var(--codex-gold-bright)]"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="ml-auto flex items-center gap-2">
          {isLoaded && !isSignedIn && (
            <SignInButton mode="modal">
              <button type="button" className="codex-btn px-3 py-1.5">
                Sign in
              </button>
            </SignInButton>
          )}
          {isLoaded && isSignedIn && <UserButton />}

          {/* Inline mount point for the accessibility widget (a11y-menu.js
              appends its trigger button here so it sits in the navbar layer
              rather than floating fixed over Sign-in). */}
          <span
            data-a11y-menu-anchor
            className="ml-1 inline-flex items-center"
          />

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="codex-navbar-mobile"
            aria-label="Toggle navigation menu"
            className="codex-btn ml-1 inline-flex h-9 w-9 items-center justify-center px-0 md:hidden"
          >
            <span aria-hidden="true" className="flex h-4 w-5 flex-col justify-between">
              <span className="block h-[2px] w-full bg-[var(--codex-ink)]" />
              <span className="block h-[2px] w-full bg-[var(--codex-ink)]" />
              <span className="block h-[2px] w-full bg-[var(--codex-ink)]" />
            </span>
          </button>
        </div>
      </div>

      {open && (
        <div
          id="codex-navbar-mobile"
          className="border-t border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] md:hidden"
        >
          <ul className="mx-auto flex max-w-7xl flex-col px-4 py-2">
            {PRIMARY_LINKS.map((l) => {
              const active = l.label === "Methodology"
                ? isMethodology
                : l.label === "Accountability"
                ? l.match(pathname) && !isMethodology
                : l.match(pathname);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={
                      "block border-b border-[var(--codex-border)] py-3 font-[family-name:var(--font-cinzel)] text-[0.72rem] font-semibold uppercase tracking-[0.14em] " +
                      (active
                        ? "text-[var(--codex-ink)]"
                        : "text-[var(--codex-ink-muted)]")
                    }
                    aria-current={active ? "page" : undefined}
                  >
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
}
