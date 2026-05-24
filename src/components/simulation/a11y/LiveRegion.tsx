/**
 * LiveRegion
 *
 * A polite ARIA live region. Pass a `message` string and the screen reader
 * will announce it at the next opportunity without interrupting the current
 * narration.
 *
 * The component is always present in the DOM but visually hidden. Screen
 * readers pick up text changes in aria-live regions, so the region must
 * persist between announcements — do NOT unmount it to "clear" it.
 *
 * Usage (future waves):
 * ```tsx
 * <LiveRegion message={`Scrubber at year ${year}`} />
 * <LiveRegion message={`€${amount} committed to Navan Rail`} />
 * ```
 */
"use client";

import React from "react";

export type LiveRegionProps = {
  /**
   * The message to announce. When the value changes the screen reader will
   * read the new content. Set to `""` to produce a silent region (no
   * announcement is made).
   */
  message: string;
  /**
   * `aria-live` politeness level.
   * - `"polite"` (default): waits for the user to finish the current utterance.
   * - `"assertive"`: interrupts immediately (use sparingly).
   */
  politeness?: "polite" | "assertive";
  /**
   * `aria-atomic`: when `true` the entire region content is re-read, not just
   * the changed portion. Defaults to `true` which is almost always correct for
   * short messages.
   */
  atomic?: boolean;
};

export function LiveRegion({
  message,
  politeness = "polite",
  atomic = true,
}: LiveRegionProps) {
  return (
    <div
      aria-live={politeness}
      aria-atomic={atomic}
      // sr-only: visually hidden but remains in the accessibility tree.
      className="sr-only"
    >
      {message}
    </div>
  );
}
