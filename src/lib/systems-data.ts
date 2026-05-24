/**
 * Build-time accessors for the systems layer (`data/accountability/systems.json`).
 * Indexes systems by id and provides a reverse-lookup from any `EdgeNodeRef`
 * back to the systems whose steps reference that node, so entity pages can
 * surface "Featured in systems" without re-walking the dataset on each call.
 */
import type { EdgeNodeRef, System, SystemDataset } from "@/types/accountability";
import systemsJson from "../../data/accountability/systems.json";

/** Every modelled system. v0 ships exactly one (planning-permission-residential). */
export const systems: System[] = (systemsJson as SystemDataset).systems;

const systemById = new Map<string, System>(systems.map((s) => [s.id, s]));

function refKey(ref: EdgeNodeRef): string {
  return `${ref.kind}:${ref.id}`;
}

const systemsByActor = new Map<string, System[]>();
for (const system of systems) {
  const seen = new Set<string>();
  for (const step of system.steps) {
    for (const actor of step.actorRefs) {
      const key = refKey(actor);
      if (seen.has(`${system.id}|${key}`)) continue;
      seen.add(`${system.id}|${key}`);
      (systemsByActor.get(key) ?? systemsByActor.set(key, []).get(key)!).push(system);
    }
  }
}

/** Resolve a system by id; returns undefined for unknown ids. */
export function getSystem(id: string): System | undefined {
  return systemById.get(id);
}

/** Systems in which the given node ref appears in any step's `actorRefs`. */
export function systemsForActor(ref: EdgeNodeRef): System[] {
  return systemsByActor.get(refKey(ref)) ?? [];
}
