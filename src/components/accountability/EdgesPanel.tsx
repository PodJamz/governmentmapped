import Link from "next/link";
import type { Edge, EdgeNodeRef, EdgeSource, EdgeType } from "@/types/accountability";
import { edgesFor } from "@/lib/edge-traversal";
import {
  getBodyName,
  getMandate,
  getOfficeholder,
  getParty,
} from "@/lib/accountability-data";
import {
  bodyHref,
  mandateHref,
  officeholderHref,
  partyHref,
} from "@/lib/accountability-routes";
import { MEADOWS_LEVER_NAME } from "@/lib/meadows";

/**
 * Human-readable labels for every `EdgeType` in the public schema. Surface
 * this map verbatim in the PR body so reviewers can audit user-visible copy.
 */
export const EDGE_TYPE_LABEL: Record<EdgeType, string> = {
  regulates: "Regulates",
  funds: "Funds",
  "accountable-to": "Accountable to",
  appoints: "Appoints",
  "requires-input-from": "Requires input from",
  "set-by": "Set by",
  vetoes: "Has veto over",
  "must-be-consulted": "Must be consulted",
  "informal-blocker": "Informal blocker on",
  "gatekeeps-access-to": "Gatekeeps access to",
};

/** Human-readable labels for the `setBy` source flag on `set-by` edges. */
const EDGE_SOURCE_LABEL: Record<EdgeSource, string> = {
  statute: "Source: statute",
  "statutory-instrument": "Source: statutory instrument",
  "ministerial-guidance": "Source: ministerial guidance",
  circular: "Source: circular",
  "administrative-practice": "Source: administrative practice",
};

const link =
  "text-[var(--codex-crimson)] underline decoration-[var(--codex-border)] underline-offset-2 hover:decoration-[var(--codex-gold)]";

/** Resolve a node ref to its display name from the relevant dataset. */
function refDisplayName(ref: EdgeNodeRef): string {
  switch (ref.kind) {
    case "body":
      return getBodyName(ref.id) ?? ref.id;
    case "officeholder":
      return getOfficeholder(ref.id)?.fullName ?? ref.id;
    case "party": {
      const p = getParty(ref.id);
      return p ? p.name : ref.id;
    }
    case "mandate":
      return getMandate(ref.id)?.title ?? ref.id;
  }
}

/** Resolve a node ref to its detail-page href, or null if no route exists. */
function refHref(ref: EdgeNodeRef): string | null {
  switch (ref.kind) {
    case "body":
      return bodyHref(ref.id);
    case "officeholder":
      return officeholderHref(ref.id);
    case "party":
      return partyHref(ref.id);
    case "mandate":
      return mandateHref(ref.id);
  }
}

/** Kicker label per entity kind, used as a small tag on each card. */
const KIND_LABEL: Record<EdgeNodeRef["kind"], string> = {
  body: "Body",
  officeholder: "Officeholder",
  party: "Party",
  mandate: "Mandate",
};

/** Determine which endpoint is "the other side" for a given node ref. */
function otherEndpoint(edge: Edge, ref: EdgeNodeRef): EdgeNodeRef {
  const fromKey = `${edge.from.kind}:${edge.from.id}`;
  const selfKey = `${ref.kind}:${ref.id}`;
  return fromKey === selfKey ? edge.to : edge.from;
}

/**
 * One relationship card. Used by `EdgesPanel` (entity pages) and by the
 * system route (when listing `edgesUsed`).
 */
export function EdgeCard({
  edge,
  nodeRef,
  direction,
}: {
  edge: Edge;
  /** The "anchor" node ref the panel is rendered around. */
  nodeRef: EdgeNodeRef;
  /** Whether this edge is outgoing from or incoming to the anchor. */
  direction: "outgoing" | "incoming";
}) {
  const other = otherEndpoint(edge, nodeRef);
  const otherName = refDisplayName(other);
  const otherHref = refHref(other);
  const typeLabel = EDGE_TYPE_LABEL[edge.type];

  return (
    <li className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-mid)] px-3 py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-[family-name:var(--font-cinzel)] text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
          {direction === "outgoing" ? typeLabel : `${typeLabel} (incoming)`}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {otherHref ? (
          <Link href={otherHref} className={`${link} font-[family-name:var(--font-cormorant)] text-sm font-semibold`}>
            {otherName}
          </Link>
        ) : (
          <span className="font-[family-name:var(--font-cormorant)] text-sm font-semibold text-[var(--codex-ink)]">
            {otherName}
          </span>
        )}
        <span className="rounded-sm border border-[var(--codex-border)] px-1.5 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
          {KIND_LABEL[other.kind]}
        </span>
        {edge.meadowsLevel !== undefined && (
          <span className="rounded-sm border border-[var(--codex-border)] bg-[var(--codex-parchment-low)] px-1.5 py-0.5 text-[10px] text-[var(--codex-ink-muted)]">
            Meadows {edge.meadowsLevel}: {MEADOWS_LEVER_NAME[edge.meadowsLevel]}
          </span>
        )}
        {edge.type === "set-by" && edge.setBy && (
          <span className="rounded-sm border border-[var(--codex-crimson)] bg-[var(--codex-parchment-low)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--codex-crimson)]">
            {EDGE_SOURCE_LABEL[edge.setBy]}
          </span>
        )}
      </div>
      {edge.description && (
        <p className="mt-1.5 text-[13px] leading-snug text-[var(--codex-ink)]">{edge.description}</p>
      )}
      {edge.sources.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 text-[11px]">
          {edge.sources.map((s, i) => (
            <li key={`${edge.id}-src-${i}`}>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className={link}
                title={`${s.title} (${s.publisher})`}
              >
                [source]
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Renders every typed relationship touching the given node ref, split into
 * outgoing and incoming. Each card links to the other endpoint's detail
 * page so the dataset becomes traversable in the UI. Returns an empty-state
 * line when the node has no recorded relationships.
 */
export function EdgesPanel({ nodeRef }: { nodeRef: EdgeNodeRef }) {
  const { outgoing, incoming } = edgesFor(nodeRef);

  if (outgoing.length === 0 && incoming.length === 0) {
    return (
      <section className="codex-frame rounded-none p-4">
        <p className="codex-label mb-2">Relationships</p>
        <p className="text-sm text-[var(--codex-ink-muted)]">
          No relationships recorded for this entity yet.
        </p>
      </section>
    );
  }

  return (
    <section className="codex-frame rounded-none p-4">
      <p className="codex-label mb-3">Relationships</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 font-[family-name:var(--font-cinzel)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
            Outgoing ({outgoing.length})
          </p>
          {outgoing.length > 0 ? (
            <ul className="space-y-2">
              {outgoing.map((e) => (
                <EdgeCard key={e.id} edge={e} nodeRef={nodeRef} direction="outgoing" />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No outgoing relationships.</p>
          )}
        </div>
        <div>
          <p className="mb-2 font-[family-name:var(--font-cinzel)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--codex-ink-muted)]">
            Incoming ({incoming.length})
          </p>
          {incoming.length > 0 ? (
            <ul className="space-y-2">
              {incoming.map((e) => (
                <EdgeCard key={e.id} edge={e} nodeRef={nodeRef} direction="incoming" />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--codex-ink-muted)]">No incoming relationships.</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Public helpers for use in the system route and reverse-lookup section. */
export { refDisplayName, refHref, KIND_LABEL };
