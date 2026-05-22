"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  SCORED_BODY_IDS,
  commitmentsForBody,
  deliveryScoreForBody,
  fiscalStewardshipScoreForBody,
  getBodyName,
  mandateFulfilmentScoreForBody,
} from "@/lib/accountability-data";
import { bodyHref } from "@/lib/accountability-routes";
import type { AccountabilityFilters } from "./FilterControls";

type Props = {
  filters: AccountabilityFilters;
};

/**
 * Roll of public bodies that carry at least one accountability score. Each
 * entry links to that body's own page. The policy-area filter narrows the list
 * to bodies responsible for commitments in those areas.
 */
export function BodyList({ filters }: Props) {
  const [query, setQuery] = useState("");

  const matched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCORED_BODY_IDS.filter((id) => {
      const name = getBodyName(id) ?? id;
      if (q && !name.toLowerCase().includes(q)) return false;
      if (filters.policyAreas.length > 0) {
        const areas = new Set(
          commitmentsForBody(id)
            .map((c) => c.policyArea)
            .filter((p): p is NonNullable<typeof p> => !!p),
        );
        if (!filters.policyAreas.some((pa) => areas.has(pa))) return false;
      }
      return true;
    });
  }, [filters.policyAreas, query]);

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search public bodies…"
        className="w-full rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2 text-sm text-[var(--codex-ink)]"
      />
      <p className="codex-footnote">
        {matched.length} of {SCORED_BODY_IDS.length} scored bodies
      </p>
      {matched.length === 0 ? (
        <p className="text-sm text-[var(--codex-ink-muted)]">No bodies match the current filters.</p>
      ) : (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {matched.map((id) => {
            const dims: string[] = [];
            if (deliveryScoreForBody(id)) dims.push("Delivery");
            if (mandateFulfilmentScoreForBody(id)) dims.push("Mandate");
            if (fiscalStewardshipScoreForBody(id)) dims.push("Fiscal");
            return (
              <li key={id}>
                <Link
                  href={bodyHref(id)}
                  className="flex w-full flex-col gap-0.5 rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2.5 py-2 text-left transition-colors hover:border-[var(--codex-gold)]"
                >
                  <span className="truncate font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-crimson)]">
                    {getBodyName(id) ?? id}
                  </span>
                  <span className="text-[11px] text-[var(--codex-ink-muted)]">
                    {dims.join(" · ")} score{dims.length === 1 ? "" : "s"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
