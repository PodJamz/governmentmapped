# Edges dataset (`edges.json`)

The edge layer records typed relationships between the nodes already named by
the structural tree, officeholder, party and mandate datasets. It is the
foundation of the systems layer; see `docs/systems-layer.md` for the framing
and the role of Donella Meadows' twelve leverage points.

Every `Edge` carries at least one `Source`. `edges.sample.json` is a small
illustrative fixture; `edges.json` is the (growing) production dataset
validated by `scripts/validate-accountability-data.mjs`.

## Type vocabulary

Start narrow; extend additively in `src/types/accountability.ts` when needed:

- `regulates` - A sets rules B must follow.
- `funds` - A provides budget allocation to B.
- `accountable-to` - A reports to or is answerable to B.
- `appoints` - A appoints the head or members of B.
- `requires-input-from` - process edge: A needs B's input to act.
- `set-by` - a rule, value or limit applying to B is set by A. Carries a
  `setBy` flag: `statute`, `statutory-instrument`, `ministerial-guidance`,
  `circular`, or `administrative-practice`.
- `vetoes`, `must-be-consulted`, `informal-blocker`, `gatekeeps-access-to` -
  power edges; see `docs/power-and-blockers.md`.

## Why `setBy` matters

`set-by` edges with `setBy: 'ministerial-guidance'` or `'circular'` are the
high-leverage signal in this dataset. They mark rules that drive real-world
outcomes but can be changed without primary legislation: a minister can sign
a new guidance note tomorrow. Statute-backed rules are sturdier; circular-
backed rules are where reform can actually start.

## Informal edges

`vetoes`, `must-be-consulted` and `informal-blocker` edges are real but rarely
documented in legislation. They should still cite the best available evidence
(reported journalism, named insider accounts, transcripts), almost always at
`confidence: 'medium'` or `'low'`. Do not invent informal edges. If we cannot
honestly source a blocker, we omit it.

## Resolution rules

The `from` and `to` of every edge are discriminated by `kind`:

- `body` resolves against `data/irish-public-sector.json`.
- `officeholder` resolves against `officeholders.json` or `officeholders-local.json`.
- `party` resolves against `parties.json`.
- `mandate` resolves against `mandates.json`.

The validator rejects any edge whose endpoints do not resolve.

## UI surface

Edges are surfaced in the UI on every body, officeholder, party and mandate
detail page, under a "Relationships" section. Click any endpoint to traverse
to that entity's page. Each card shows the edge type as a human-readable
label, the other endpoint as a link, the Meadows leverage tag (when set),
the `setBy` source flag for `set-by` edges (rendered prominently because
guidance-backed rules are the high-leverage signal), source links, and any
free-text description. Empty state: "No relationships recorded for this
entity yet."
