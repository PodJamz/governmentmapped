"use client";

import type { CommitmentStatus, GovLevel, PolicyArea } from "@/types/accountability";
import {
  COMMITMENT_STATUSES,
  CONSTITUENCIES,
  GOV_LEVELS,
  POLICY_AREAS,
  humanise,
  levelLabel,
  parties,
} from "@/lib/accountability-data";

/** Composable filter state shared across the accountability surface. */
export type AccountabilityFilters = {
  /** Selected party ids; the literal "independent" matches a null partyId. */
  partyIds: string[];
  /** Selected government levels. */
  levels: GovLevel[];
  /** Selected constituency / local-authority area, or "" for any. */
  constituency: string;
  /** Selected policy areas. */
  policyAreas: PolicyArea[];
  /** Selected commitment statuses. */
  statuses: CommitmentStatus[];
};

/** Empty filter state (nothing constrained). */
export const EMPTY_FILTERS: AccountabilityFilters = {
  partyIds: [],
  levels: [],
  constituency: "",
  policyAreas: [],
  statuses: [],
};

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

type ChipProps = {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  /** Optional accent colour applied when active (party brand colour). */
  colour?: string;
};

function Chip({ active, onClick, children, colour }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "rounded-sm border px-2 py-1 font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors " +
        (active
          ? "border-[var(--codex-gold)] text-[var(--codex-ink)]"
          : "border-[var(--codex-border)] text-[var(--codex-ink-muted)] hover:text-[var(--codex-ink)]")
      }
      style={
        active
          ? {
              backgroundColor: (colour ?? "var(--codex-gold)") + (colour ? "33" : ""),
              borderColor: colour ?? "var(--codex-gold)",
            }
          : undefined
      }
    >
      {children}
    </button>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="codex-label mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

type Props = {
  filters: AccountabilityFilters;
  onChange: (next: AccountabilityFilters) => void;
  /** Which filter groups to show; defaults to all. */
  show?: {
    party?: boolean;
    level?: boolean;
    constituency?: boolean;
    policyArea?: boolean;
    status?: boolean;
  };
};

/**
 * Composable filter panel. Covers issue #12 (party filter, including
 * independents and party brand colours) and #16 (level / constituency filter),
 * plus policy-area and commitment-status filters that compose with them.
 */
export function FilterControls({ filters, onChange, show }: Props) {
  const s = {
    party: true,
    level: true,
    constituency: true,
    policyArea: true,
    status: true,
    ...show,
  };

  const hasAny =
    filters.partyIds.length > 0 ||
    filters.levels.length > 0 ||
    filters.constituency !== "" ||
    filters.policyAreas.length > 0 ||
    filters.statuses.length > 0;

  return (
    <div className="space-y-3">
      {s.party && (
        <Group label="Party">
          {parties.map((p) => (
            <Chip
              key={p.id}
              colour={p.colour}
              active={filters.partyIds.includes(p.id)}
              onClick={() => onChange({ ...filters, partyIds: toggle(filters.partyIds, p.id) })}
            >
              {p.abbreviation}
            </Chip>
          ))}
          <Chip
            active={filters.partyIds.includes("independent")}
            onClick={() =>
              onChange({ ...filters, partyIds: toggle(filters.partyIds, "independent") })
            }
          >
            Independent
          </Chip>
        </Group>
      )}

      {s.level && (
        <Group label="Level">
          {GOV_LEVELS.map((lv) => (
            <Chip
              key={lv}
              active={filters.levels.includes(lv)}
              onClick={() => onChange({ ...filters, levels: toggle(filters.levels, lv) })}
            >
              {levelLabel(lv)}
            </Chip>
          ))}
        </Group>
      )}

      {s.constituency && (
        <div>
          <p className="codex-label mb-1.5">Constituency / area</p>
          <select
            value={filters.constituency}
            onChange={(e) => onChange({ ...filters, constituency: e.target.value })}
            className="w-full max-w-xs rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-2 py-1.5 text-sm text-[var(--codex-ink)]"
          >
            <option value="">Any constituency / area</option>
            {CONSTITUENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {s.policyArea && (
        <Group label="Policy area">
          {POLICY_AREAS.map((pa) => (
            <Chip
              key={pa}
              active={filters.policyAreas.includes(pa)}
              onClick={() =>
                onChange({ ...filters, policyAreas: toggle(filters.policyAreas, pa) })
              }
            >
              {humanise(pa)}
            </Chip>
          ))}
        </Group>
      )}

      {s.status && (
        <Group label="Status">
          {COMMITMENT_STATUSES.map((st) => (
            <Chip
              key={st}
              active={filters.statuses.includes(st)}
              onClick={() => onChange({ ...filters, statuses: toggle(filters.statuses, st) })}
            >
              {humanise(st)}
            </Chip>
          ))}
        </Group>
      )}

      {hasAny && (
        <button
          type="button"
          onClick={() => onChange({ ...EMPTY_FILTERS })}
          className="codex-btn px-3 py-1.5"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
