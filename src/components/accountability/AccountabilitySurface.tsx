"use client";

import { useState } from "react";
import Link from "next/link";
import { CommitmentList } from "./CommitmentList";
import { OfficeholderList } from "./OfficeholderList";
import { OfficeholderProfile } from "./OfficeholderProfile";
import { ScorePanel } from "./ScorePanel";
import { AccountabilityFilters, EMPTY_FILTERS, FilterControls } from "./FilterControls";

type Tab = "scores" | "commitments" | "officeholders";

const TABS: { id: Tab; label: string }[] = [
  { id: "scores", label: "Delivery scores" },
  { id: "commitments", label: "Commitments" },
  { id: "officeholders", label: "Officeholders" },
];

/**
 * The integrated accountability surface: delivery scores (#15), commitment
 * views (#14) and officeholder profiles (#13), all driven by composable party
 * (#12) and level / constituency (#16) filters.
 */
export function AccountabilitySurface() {
  const [tab, setTab] = useState<Tab>("scores");
  const [filters, setFilters] = useState<AccountabilityFilters>(EMPTY_FILTERS);
  const [profileId, setProfileId] = useState<string | null>(null);

  const showFilters = tab !== "scores" && !profileId;

  return (
    <div className="codex-page codex-page--ink min-h-dvh flex-1">
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
        <header className="mb-6">
          <div className="codex-knot-rule mb-3 max-w-md" aria-hidden="true" />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold leading-tight text-[var(--codex-ink)] md:text-3xl">
                <span className="codex-initial" aria-hidden="true">
                  A
                </span>
                ccountability ledger
              </h1>
              <p className="codex-label mt-2">
                Commitments, officeholders and delivery scores
              </p>
            </div>
            <Link href="/" className="codex-btn px-3 py-1.5">
              ← Government map
            </Link>
          </div>
        </header>

        <nav
          className="mb-5 flex flex-wrap gap-1 border-b border-[var(--codex-border)]"
          aria-label="Accountability sections"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setProfileId(null);
              }}
              className={
                "border-b-2 px-3 py-2 font-[family-name:var(--font-cinzel)] text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition-colors " +
                (tab === t.id
                  ? "border-[var(--codex-gold-bright)] text-[var(--codex-ink)]"
                  : "border-transparent text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
              }
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className={showFilters ? "grid gap-6 lg:grid-cols-[16rem_1fr]" : ""}>
          {showFilters && (
            <aside className="codex-frame h-fit rounded-none p-3">
              <p className="codex-label mb-3">Filters</p>
              <FilterControls
                filters={filters}
                onChange={setFilters}
                show={
                  tab === "commitments"
                    ? { party: true, level: false, constituency: false, policyArea: true, status: true }
                    : { party: true, level: true, constituency: true, policyArea: false, status: false }
                }
              />
            </aside>
          )}

          <main className="min-w-0">
            {tab === "scores" && <ScorePanel />}

            {tab === "commitments" && (
              <CommitmentList
                filters={filters}
                onOpenOfficeholder={(id) => {
                  setProfileId(id);
                  setTab("officeholders");
                }}
              />
            )}

            {tab === "officeholders" &&
              (profileId ? (
                <OfficeholderProfile
                  officeholderId={profileId}
                  onClose={() => setProfileId(null)}
                />
              ) : (
                <OfficeholderList filters={filters} onOpenOfficeholder={setProfileId} />
              ))}
          </main>
        </div>
      </div>
    </div>
  );
}
