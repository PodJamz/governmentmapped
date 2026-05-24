import Link from "next/link";
import type { EdgeNodeRef } from "@/types/accountability";
import { systemsForActor } from "@/lib/systems-data";

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

/**
 * Reverse lookup: render a small section listing every modelled system in
 * which this node ref appears as an actor on at least one step. Renders
 * nothing when there are no matches, so callers can drop it in unconditionally.
 */
export function FeaturedInSystems({ nodeRef }: { nodeRef: EdgeNodeRef }) {
  const matches = systemsForActor(nodeRef);
  if (matches.length === 0) return null;

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label mb-2">Featured in systems</p>
      <ul className="flex flex-wrap gap-2 text-sm">
        {matches.map((s) => (
          <li key={s.id}>
            <Link href={`/accountability/system/${s.id}/`} className={link}>
              {s.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
