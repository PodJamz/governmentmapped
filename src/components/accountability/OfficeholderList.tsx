"use client";

import { useMemo, useState } from "react";
import type { Officeholder } from "@/types/accountability";
import { getParty, levelLabel, officeholders } from "@/lib/accountability-data";
import type { AccountabilityFilters } from "./FilterControls";
import { PartyBadge } from "./PartyBadge";

/** Apply the composable filter set to an officeholder list. */
export function filterOfficeholders(
  list: Officeholder[],
  filters: AccountabilityFilters,
): Officeholder[] {
  return list.filter((o) => {
    if (filters.partyIds.length > 0) {
      const key = o.partyId ?? "independent";
      if (!filters.partyIds.includes(key)) return false;
    }
    if (filters.levels.length > 0 && !filters.levels.includes(o.level)) return false;
    if (filters.constituency && o.constituency !== filters.constituency) return false;
    return true;
  });
}

const PAGE = 60;

type Props = {
  filters: AccountabilityFilters;
  onOpenOfficeholder: (id: string) => void;
};

/**
 * Searchable, filterable roll of officeholders. Each entry opens a politician
 * profile (issue #13). Composes with the party / level / constituency filters
 * (issues #12, #16).
 */
export function OfficeholderList({ filters, onOpenOfficeholder }: Props) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const matched = useMemo(() => {
    const base = filterOfficeholders(officeholders, filters);
    const q = query.trim().toLowerCase();
    const result = q
      ? base.filter(
          (o) =>
            o.fullName.toLowerCase().includes(q) ||
            (o.constituency ?? "").toLowerCase().includes(q),
        )
      : base;
    return result.sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [filters, query]);

  const shown = matched.slice(0, limit);

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLimit(PAGE);
        }}
        placeholder="Search officeholders by name or constituency…"
        className="w-full rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2 text-sm text-[var(--codex-ink)]"
      />
      <p className="codex-footnote">
        {matched.length} of {officeholders.length} officeholders
      </p>
      {shown.length === 0 ? (
        <p className="text-sm text-[var(--codex-ink-muted)]">No officeholders match.</p>
      ) : (
        <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((o) => {
            const party = getParty(o.partyId);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => onOpenOfficeholder(o.id)}
                  className="flex w-full items-center gap-2 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2.5 py-2 text-left transition-colors hover:border-[var(--codex-gold)]"
                >
                  <PartyBadge party={party} small />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-ink)]">
                      {o.fullName}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--codex-ink-muted)]">
                      {levelLabel(o.level)}
                      {o.constituency ? ` · ${o.constituency}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {limit < matched.length && (
        <button
          type="button"
          className="codex-btn px-3 py-1.5"
          onClick={() => setLimit((l) => l + PAGE)}
        >
          Show more ({matched.length - limit} remaining)
        </button>
      )}
    </div>
  );
}
