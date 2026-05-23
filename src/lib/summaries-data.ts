/**
 * Build-time accessor for the plain-language summaries dataset.
 *
 * Summaries live in `data/accountability/summaries.json` and are produced by
 * `scripts/generate-summaries.mjs`. This module imports the JSON statically so
 * every entity route stays SSG-safe; lookups are O(1) once the index is built.
 *
 * If the summaries file does not exist (fresh checkout that has not yet run
 * `pnpm data:summaries`), all accessors return `null` so pages render with an
 * empty-state summary rather than crashing the build.
 */
import type { EntityKind, EntitySummary, SummariesDataset } from "@/types/accountability";
import summariesJson from "../../data/accountability/summaries.json";

const dataset = summariesJson as SummariesDataset;

const byKey = new Map<string, EntitySummary>();
for (const s of dataset.summaries ?? []) {
  byKey.set(`${s.entityRef.kind}:${s.entityRef.id}`, s);
}

/** The summary for one entity, or null if no summary has been generated yet. */
export function getEntitySummary(kind: EntityKind, id: string): EntitySummary | null {
  return byKey.get(`${kind}:${id}`) ?? null;
}

/** Every summary record. Useful for index pages or coverage counts. */
export const summaries: EntitySummary[] = dataset.summaries ?? [];
