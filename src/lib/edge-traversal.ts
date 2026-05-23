/**
 * Build-time helpers for traversing the typed-edge layer.
 *
 * The edge dataset lives in `data/accountability/edges.json` and is shipped
 * as a flat array of `Edge` records. These helpers index the dataset by
 * endpoint so any entity page (body, officeholder, party, mandate) can render
 * its relationships in O(1) lookups, with no runtime data fetch. All accessors
 * are pure and SSG-safe.
 */
import type { Edge, EdgeNodeRef } from "@/types/accountability";
import edgesJson from "../../data/accountability/edges.json";

/** All edges, as imported from the static JSON dataset. */
export const edges: Edge[] = edgesJson as Edge[];

/**
 * Lookup key for an `EdgeNodeRef`. Combines `kind` and `id` because a body and
 * an officeholder can legitimately share a slug; the validator rejects edges
 * whose endpoints fail to resolve against the correct dataset for their kind,
 * so the (kind, id) pair is the only safe index.
 */
function refKey(ref: EdgeNodeRef): string {
  return `${ref.kind}:${ref.id}`;
}

const outgoingByRef = new Map<string, Edge[]>();
const incomingByRef = new Map<string, Edge[]>();
for (const edge of edges) {
  const fromKey = refKey(edge.from);
  const toKey = refKey(edge.to);
  (outgoingByRef.get(fromKey) ?? outgoingByRef.set(fromKey, []).get(fromKey)!).push(edge);
  (incomingByRef.get(toKey) ?? incomingByRef.set(toKey, []).get(toKey)!).push(edge);
}

const edgeById = new Map<string, Edge>(edges.map((e) => [e.id, e]));

/** Edges where this node ref is the `from` endpoint. */
export function outgoingEdges(ref: EdgeNodeRef): Edge[] {
  return outgoingByRef.get(refKey(ref)) ?? [];
}

/** Edges where this node ref is the `to` endpoint. */
export function incomingEdges(ref: EdgeNodeRef): Edge[] {
  return incomingByRef.get(refKey(ref)) ?? [];
}

/**
 * All edges touching this node ref, split into outgoing and incoming. Each
 * edge appears in only one bucket; an edge whose `from` and `to` were the same
 * node would be listed in both, deduped is not required because the validator
 * disallows self-loops in practice.
 */
export function edgesFor(ref: EdgeNodeRef): { outgoing: Edge[]; incoming: Edge[] } {
  return { outgoing: outgoingEdges(ref), incoming: incomingEdges(ref) };
}

/** Resolve an edge id back to its `Edge`. Returns undefined if unknown. */
export function getEdgeById(id: string): Edge | undefined {
  return edgeById.get(id);
}
