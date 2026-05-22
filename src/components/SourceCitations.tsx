import type { Source } from "@/types/accountability";

const muted = "text-[var(--codex-ink-muted)]";

/** Per-confidence badge palette: high = green, medium = amber, low = grey. */
const CONFIDENCE_BADGE: Record<Source["confidence"], string> = {
  high: "border-emerald-500/50 bg-emerald-500/20 text-emerald-200",
  medium: "border-amber-500/50 bg-amber-500/20 text-amber-200",
  low: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
};

export type SourceCitationsProps = {
  /** Citations to render. When empty the component renders nothing. */
  sources: Source[];
  /** Section heading; defaults to "Sources". */
  heading?: string;
};

/**
 * Renders a compact, auditable list of citations for an accountability record.
 * Each source links out to its canonical URL and carries publisher, retrieval
 * date and a confidence badge. Returns `null` when there are no sources.
 */
export function SourceCitations({ sources, heading = "Sources" }: SourceCitationsProps) {
  if (sources.length === 0) return null;

  return (
    <div className="mt-4 border-t border-[var(--codex-border)] pt-3">
      <p
        className={`mb-2 font-[family-name:var(--font-cinzel)] text-[0.65rem] font-semibold tracking-[0.14em] ${muted}`}
      >
        {heading}
      </p>
      <ul className="space-y-2 text-sm">
        {sources.map((source, i) => (
          <li key={`${source.url}-${i}`}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]"
            >
              {source.title}
            </a>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className={`text-xs ${muted}`}>{source.publisher}</span>
              <span className={`text-xs ${muted}`}>·</span>
              <span className={`text-xs ${muted}`}>Retrieved {source.retrievedAt}</span>
              <span
                className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${CONFIDENCE_BADGE[source.confidence]}`}
              >
                {source.confidence}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
