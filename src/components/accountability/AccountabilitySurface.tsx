"use client";

import { useState } from "react";
import Link from "next/link";
import { CommitmentList } from "./CommitmentList";
import { OfficeholderList } from "./OfficeholderList";
import { OfficeholderProfile } from "./OfficeholderProfile";
import { BodyList } from "./BodyList";
import { BodyProfile } from "./BodyProfile";
import { ScorePanel } from "./ScorePanel";
import { AccountabilityFilters, EMPTY_FILTERS, FilterControls } from "./FilterControls";

type Tab = "scores" | "commitments" | "officeholders" | "bodies";

const TABS: { id: Tab; label: string }[] = [
  { id: "scores", label: "Scores" },
  { id: "commitments", label: "Commitments" },
  { id: "officeholders", label: "Officeholders" },
  { id: "bodies", label: "Bodies" },
];

/** Which filter groups each tab shows (and which therefore actually apply). */
const FILTER_VISIBILITY: Record<Tab, Required<NonNullable<Parameters<typeof FilterControls>[0]["show"]>>> = {
  scores: { party: true, level: false, constituency: false, policyArea: false, status: false },
  commitments: { party: true, level: false, constituency: false, policyArea: true, status: true },
  officeholders: { party: true, level: true, constituency: true, policyArea: false, status: false },
  bodies: { party: false, level: false, constituency: false, policyArea: true, status: false },
};

/**
 * Drop any filter the target tab does not expose, so no filter can silently
 * constrain a view it is not shown on, nor silently do nothing.
 */
function pruneFilters(filters: AccountabilityFilters, tab: Tab): AccountabilityFilters {
  const v = FILTER_VISIBILITY[tab];
  return {
    partyIds: v.party ? filters.partyIds : [],
    levels: v.level ? filters.levels : [],
    constituency: v.constituency ? filters.constituency : "",
    policyAreas: v.policyArea ? filters.policyAreas : [],
    statuses: v.status ? filters.statuses : [],
  };
}

/**
 * The integrated accountability surface: four-dimension scores, commitment
 * views, officeholder profiles and body drill-downs, all driven by composable
 * party / level / constituency / policy-area / status filters.
 */
export function AccountabilitySurface() {
  const [tab, setTab] = useState<Tab>("scores");
  const [filters, setFilters] = useState<AccountabilityFilters>(EMPTY_FILTERS);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [bodyId, setBodyId] = useState<string | null>(null);

  // The scores tab uses only the party filter (it narrows party/officeholder
  // scores); a profile/drill-down view hides the filter rail entirely.
  const showFilters = !profileId && !bodyId;

  const switchTab = (next: Tab) => {
    setFilters((f) => pruneFilters(f, next));
    setTab(next);
    setProfileId(null);
    setBodyId(null);
  };

  const openOfficeholder = (id: string) => {
    setFilters((f) => pruneFilters(f, "officeholders"));
    setBodyId(null);
    setProfileId(id);
    setTab("officeholders");
  };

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
                Commitments, officeholders, bodies and four-dimension accountability scores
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
              onClick={() => switchTab(t.id)}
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
                show={FILTER_VISIBILITY[tab]}
              />
            </aside>
          )}

          <main className="min-w-0">
            {tab === "scores" && <ScorePanel filters={filters} />}

            {tab === "commitments" && (
              <CommitmentList filters={filters} onOpenOfficeholder={openOfficeholder} />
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

            {tab === "bodies" &&
              (bodyId ? (
                <BodyProfile
                  bodyId={bodyId}
                  onClose={() => setBodyId(null)}
                  onOpenOfficeholder={openOfficeholder}
                />
              ) : (
                <BodyList filters={filters} onOpenBody={setBodyId} />
              ))}
          </main>
        </div>
      </div>
    </div>
  );
}
