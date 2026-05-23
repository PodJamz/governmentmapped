/**
 * Donella Meadows' twelve leverage points - runtime constants.
 *
 * The TypeScript types (`MeadowsLevel`, `MeadowsLeverName`) live in
 * `src/types/accountability.ts`; this module is the runtime/non-type
 * counterpart so JavaScript callers and the data validator can resolve the
 * name of a lever from its numeric level. Mapping table is in
 * `docs/systems-layer.md` (1 = highest leverage, 12 = lowest).
 */

import type { MeadowsLevel, MeadowsLeverName } from "@/types/accountability";

/**
 * Map from `MeadowsLevel` (1..12) to the named lever at that level. 1 is the
 * highest-leverage intervention (transcend the paradigm) and 12 is the
 * lowest (turn a knob: constants, parameters, numbers).
 */
export const MEADOWS_LEVER_NAME: Record<MeadowsLevel, MeadowsLeverName> = {
  1: "transcend-paradigm",
  2: "paradigm",
  3: "goals",
  4: "self-organisation",
  5: "rules-of-system",
  6: "information-flows",
  7: "positive-feedback",
  8: "negative-feedback",
  9: "delay-lengths",
  10: "stock-flow-structure",
  11: "buffer-sizes",
  12: "constants-parameters",
};

/** All twelve levels, ascending (1..12). Useful for iteration and validation. */
export const MEADOWS_LEVELS: readonly MeadowsLevel[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
];
