import type { CommitmentStatus } from "@/types/accountability";
import { STATUS_BADGE, humanise } from "@/lib/accountability-data";

/** Colour-coded badge for a commitment delivery status. */
export function StatusBadge({ status }: { status: CommitmentStatus }) {
  return (
    <span
      className={
        "inline-block rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide " +
        STATUS_BADGE[status]
      }
    >
      {humanise(status)}
    </span>
  );
}

const LIFECYCLE: CommitmentStatus[] = ["promised", "in-progress", "delivered"];

/**
 * A simple promised -> in-progress -> delivered lifecycle indicator. The
 * current status is highlighted; terminal off-track states (broken, abandoned,
 * stalled) are shown as a distinct end marker.
 */
export function StatusLifecycle({ status }: { status: CommitmentStatus }) {
  const offTrack = status === "broken" || status === "abandoned" || status === "stalled";
  const partial = status === "partially-delivered";
  const activeIdx = offTrack
    ? 1
    : partial
      ? 2
      : LIFECYCLE.indexOf(status);

  return (
    <div className="flex items-center gap-1" aria-label={`Status: ${humanise(status)}`}>
      {LIFECYCLE.map((step, i) => {
        const reached = i <= activeIdx;
        const isCurrent = i === activeIdx;
        return (
          <div key={step} className="flex items-center gap-1">
            <span
              className={
                "inline-block size-2.5 rounded-full border " +
                (isCurrent && offTrack
                  ? "border-red-700 bg-red-600"
                  : reached
                    ? "border-[var(--codex-gold)] bg-[var(--codex-gold)]"
                    : "border-[var(--codex-border)] bg-transparent")
              }
            />
            {i < LIFECYCLE.length - 1 && (
              <span
                className={
                  "h-px w-4 " +
                  (i < activeIdx ? "bg-[var(--codex-gold)]" : "bg-[var(--codex-border)]")
                }
              />
            )}
          </div>
        );
      })}
      <span className="ml-1.5">
        <StatusBadge status={status} />
      </span>
    </div>
  );
}
