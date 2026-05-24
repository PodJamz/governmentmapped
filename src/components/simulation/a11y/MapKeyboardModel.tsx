/**
 * MapKeyboardModel
 *
 * A visually-hidden, Tab-reachable mirror of the project map. It exposes
 * every waypoint, milestone, and affected asset as a focusable button so
 * keyboard and screen-reader users can navigate the simulation without a
 * pointer device.
 *
 * On focus of each element the component fires an `onElementFocus` callback.
 * This callback will eventually be wired into `SimulationProvider` (B3 /
 * A4's responsibility); for now it is accepted as a prop so the component
 * can be used stand-alone and the provider can wrap it later.
 *
 * ─── Expected SimulationProvider context shape (for A4 / B3 / B2) ──────────
 *
 * ```ts
 * type SimulationFocusEvent =
 *   | { kind: "waypoint";  waypointId: string;  alignmentId: string }
 *   | { kind: "milestone"; milestoneId: string }
 *   | { kind: "asset";     assetId: string;     impactId: string }
 *
 * interface SimulationContextValue {
 *   // Called by MapKeyboardModel when keyboard focus lands on a map element.
 *   dispatchFocusEvent: (event: SimulationFocusEvent) => void;
 *
 *   // … rest of provider API (scrubber, ledger, audio — owned by other waves)
 * }
 *
 * const SimulationContext = createContext<SimulationContextValue | null>(null);
 * export function useSimulation() { ... }
 * ```
 *
 * When B3 adds `SimulationProvider` it should replace the `onElementFocus`
 * prop with a `useSimulation()` call inside this component.
 * ────────────────────────────────────────────────────────────────────────────
 */
"use client";

import React, { useCallback } from "react";
import type {
  Project,
  ProjectAlignment,
  ProjectWaypoint,
  ProjectMilestone,
  AffectedAsset,
} from "@/types/simulation/projects";

// ─── Exported focus event shape ──────────────────────────────────────────────

export type SimulationFocusEvent =
  | { kind: "waypoint"; waypointId: string; alignmentId: string }
  | { kind: "milestone"; milestoneId: string }
  | { kind: "asset"; assetId: string; impactId: string };

// ─── Props ───────────────────────────────────────────────────────────────────

export type MapKeyboardModelProps = {
  project: Project;
  /**
   * Invoked when keyboard focus lands on a map element.
   *
   * In standalone use, callers can hook into this to sync the visual map.
   * When `SimulationProvider` exists (B3), it will call
   * `provider.dispatchFocusEvent(event)` here.
   */
  onElementFocus?: (event: SimulationFocusEvent) => void;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function waypointKindLabel(kind: ProjectWaypoint["kind"]): string {
  const labels: Record<ProjectWaypoint["kind"], string> = {
    station: "Station",
    waypoint: "Waypoint",
    junction: "Junction",
    terminus: "Terminus",
    depot: "Depot",
  };
  return labels[kind];
}

function milestoneKindLabel(kind: ProjectMilestone["kind"]): string {
  const labels: Record<ProjectMilestone["kind"], string> = {
    announcement: "Announcement",
    consultation: "Public Consultation",
    "consultation-result": "Consultation Result",
    "planning-decision": "Planning Decision",
    construction: "Construction",
    cancellation: "Cancellation",
    pause: "Pause",
    reannouncement: "Re-announcement",
    statement: "Statement",
    study: "Study",
    litigation: "Litigation",
    other: "Event",
  };
  return labels[kind];
}

// ─── Sub-components ──────────────────────────────────────────────────────────

type WaypointButtonProps = {
  waypoint: ProjectWaypoint;
  alignment: ProjectAlignment;
  onFocus: (event: SimulationFocusEvent) => void;
};

function WaypointButton({ waypoint, alignment, onFocus }: WaypointButtonProps) {
  const handleFocus = useCallback(() => {
    onFocus({
      kind: "waypoint",
      waypointId: waypoint.id,
      alignmentId: alignment.id,
    });
  }, [onFocus, waypoint.id, alignment.id]);

  const coordLabel =
    waypoint.lat != null && waypoint.lon != null
      ? `, coordinates ${waypoint.lat.toFixed(4)}°N ${Math.abs(waypoint.lon).toFixed(4)}°${waypoint.lon < 0 ? "W" : "E"}`
      : "";

  const servedLabel = waypoint.served ? "" : " (not served by this alignment)";
  const noteLabel = waypoint.note ? ` — ${waypoint.note}` : "";

  const ariaLabel = [
    `${waypointKindLabel(waypoint.kind)}: ${waypoint.name}`,
    `Alignment: ${alignment.label}`,
    servedLabel,
    coordLabel,
    noteLabel,
  ]
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  return (
    <button
      type="button"
      onFocus={handleFocus}
      aria-label={ariaLabel}
      className="sr-only focus:not-sr-only focus:relative focus:block focus:rounded focus:border focus:border-[var(--codex-gold)] focus:bg-[var(--codex-parchment,#1a1610)] focus:px-2 focus:py-1 focus:text-sm focus:text-[var(--codex-gold)] focus:outline-none"
    >
      {waypoint.name}
    </button>
  );
}

type MilestoneButtonProps = {
  milestone: ProjectMilestone;
  onFocus: (event: SimulationFocusEvent) => void;
};

function MilestoneButton({ milestone, onFocus }: MilestoneButtonProps) {
  const handleFocus = useCallback(() => {
    onFocus({ kind: "milestone", milestoneId: milestone.id });
  }, [onFocus, milestone.id]);

  const ariaLabel = `${milestoneKindLabel(milestone.kind)}: ${milestone.title}, ${milestone.date}. ${milestone.summary}`;

  return (
    <button
      type="button"
      onFocus={handleFocus}
      aria-label={ariaLabel}
      className="sr-only focus:not-sr-only focus:relative focus:block focus:rounded focus:border focus:border-[var(--codex-gold)] focus:bg-[var(--codex-parchment,#1a1610)] focus:px-2 focus:py-1 focus:text-sm focus:text-[var(--codex-gold)] focus:outline-none"
    >
      {milestone.title}
    </button>
  );
}

type AssetButtonProps = {
  asset: AffectedAsset;
  impactId: string;
  onFocus: (event: SimulationFocusEvent) => void;
};

function AssetButton({ asset, impactId, onFocus }: AssetButtonProps) {
  const handleFocus = useCallback(() => {
    onFocus({ kind: "asset", assetId: asset.id, impactId });
  }, [onFocus, asset.id, impactId]);

  const designationLabel = asset.designationRef
    ? `, designation reference ${asset.designationRef}`
    : "";
  const designatedByLabel = asset.designatedBy
    ? `, designated by ${asset.designatedBy}`
    : "";
  const coordLabel =
    asset.lat != null && asset.lon != null
      ? `, at ${asset.lat.toFixed(4)}°N ${Math.abs(asset.lon).toFixed(4)}°${asset.lon < 0 ? "W" : "E"}`
      : "";

  const ariaLabel = [
    `Affected asset: ${asset.name}`,
    ` (type: ${asset.kind.replace(/-/g, " ")})`,
    designationLabel,
    designatedByLabel,
    coordLabel,
  ]
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  return (
    <button
      type="button"
      onFocus={handleFocus}
      aria-label={ariaLabel}
      className="sr-only focus:not-sr-only focus:relative focus:block focus:rounded focus:border focus:border-[var(--codex-gold)] focus:bg-[var(--codex-parchment,#1a1610)] focus:px-2 focus:py-1 focus:text-sm focus:text-[var(--codex-gold)] focus:outline-none"
    >
      {asset.name}
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

/**
 * MapKeyboardModel renders a screen-reader-only navigation structure that
 * mirrors the visual project map. It is always present in the DOM but
 * invisible until an element receives keyboard focus (via `sr-only` +
 * `focus:not-sr-only`).
 */
export function MapKeyboardModel({ project, onElementFocus }: MapKeyboardModelProps) {
  const handleFocus = useCallback(
    (event: SimulationFocusEvent) => {
      onElementFocus?.(event);
    },
    [onElementFocus],
  );

  // Collect all affected assets across impacts (deduplicate by asset id)
  const seenAssetIds = new Set<string>();
  const allAffectedAssets: { asset: AffectedAsset; impactId: string }[] = [];
  for (const impact of project.impacts) {
    for (const asset of impact.affectedAssets ?? []) {
      if (!seenAssetIds.has(asset.id)) {
        seenAssetIds.add(asset.id);
        allAffectedAssets.push({ asset, impactId: impact.id });
      }
    }
  }

  return (
    <nav
      aria-label={`Accessible keyboard navigation for ${project.name}`}
      // The nav itself is sr-only; individual buttons reveal themselves on focus.
      className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:left-2 focus-within:top-2 focus-within:z-50 focus-within:w-72 focus-within:rounded focus-within:border focus-within:border-[var(--codex-border)] focus-within:bg-[var(--codex-parchment,#1a1610)] focus-within:p-2"
    >
      {/* ── Alignments & Waypoints ─────────────────────────── */}
      {project.alignments.length > 0 && (
        <section aria-label="Map alignments and waypoints">
          <h2 className="sr-only">Alignments and waypoints</h2>
          {project.alignments.map((alignment) => (
            <div key={alignment.id}>
              <h3 className="sr-only">{alignment.label}</h3>
              {alignment.waypoints.map((waypoint) => (
                <WaypointButton
                  key={`${alignment.id}-${waypoint.id}`}
                  waypoint={waypoint}
                  alignment={alignment}
                  onFocus={handleFocus}
                />
              ))}
            </div>
          ))}
        </section>
      )}

      {/* ── Milestones ──────────────────────────────────────── */}
      {project.history.length > 0 && (
        <section aria-label="Project milestones">
          <h2 className="sr-only">Project milestones</h2>
          {project.history.map((milestone) => (
            <MilestoneButton
              key={milestone.id}
              milestone={milestone}
              onFocus={handleFocus}
            />
          ))}
        </section>
      )}

      {/* ── Affected Assets ─────────────────────────────────── */}
      {allAffectedAssets.length > 0 && (
        <section aria-label="Affected assets">
          <h2 className="sr-only">Affected assets</h2>
          {allAffectedAssets.map(({ asset, impactId }) => (
            <AssetButton
              key={asset.id}
              asset={asset}
              impactId={impactId}
              onFocus={handleFocus}
            />
          ))}
        </section>
      )}
    </nav>
  );
}
