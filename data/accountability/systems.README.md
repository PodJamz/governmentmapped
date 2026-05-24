# Systems dataset (`systems.json`)

The systems layer models coherent slices of public life as ordered process
maps on top of the structural tree, the typed-edge layer, and the existing
accountability records. Framing and rationale live in `docs/systems-layer.md`
(read that first). The point is the shift from **map** (who exists) to
**model** (how the system behaves) so that Donella Meadows' twelve leverage
points become legible as candidate interventions.

`systems.json` is the production dataset; `systems.sample.json` is a small
illustrative fixture (different from the production system) so contributors
can see the shape of a `System` without reading the real one.

## What a `System` is

A `System` carries:

- A set of `SystemStep`s, ordered by `order`, each with `actorRefs`
  resolving against the same datasets as an `Edge` endpoint (body,
  officeholder, party, mandate).
- An entry point identified by `firstStepId`.
- Per-step `outcomes` that optionally chain into the next step via
  `nextStepId`. Outcomes without a `nextStepId` terminate the chain.
- A cross-reference array `edgesUsed` pointing at `Edge` ids in `edges.json`.
  Edges are never duplicated into a system; the systems layer reuses the
  edge layer.
- A `meadowsLeveragePoints` array (see below).
- Per-record `sources` and at least one system-level `Source`. Every fact
  carries a citation; the validator enforces it.

Each step optionally carries a `meadowsLevel` (1..12) and a one-line
`meadowsNote` explaining why the step sits on that lever. The numeric level
maps to a named lever (`rules-of-system`, `delay-lengths`, etc.) via
`src/lib/meadows.ts`.

## `meadowsLeveragePoints` is candidates, not recommendations

From `docs/systems-layer.md`:

> The output is not a recommendation - it is a decomposable, sourced list of
> candidates for a human to interrogate.

`meadowsLeveragePoints` is exactly that list. Each entry points at a
`SystemStep` in the same system, declares the Meadows level the step sits on,
and gives a short rationale. No claim is made that intervening at that lever
will improve outcomes; the claim is that a human reading the model should
interrogate that step first. The structural signal is "here is a lever";
deciding whether to pull it is downstream of this dataset.

This is the same discipline as the rest of the accountability layer: the
scorer is decomposable; the systems layer is decomposable; conclusions are
for humans to draw with the receipts in hand.

## v0 = one system, hand-curated, deep before broad

`systems-layer.md` is explicit: "A hand-wavy model is worse than the rigorous
map we already have. Every system needs careful curation, ideally with
someone who knows the domain. Build deep, one system at a time, before going
broad." v0 ships exactly one production system - residential planning
permission in Ireland - and the schema, validator, sample fixture and README
to add the next system safely later.

Resist the urge to seed multiple systems in this dataset until each one has
been worked through against statute, regulations and sourced operational data.

## Validation

`scripts/validate-accountability-data.mjs`'s `validateSystemLayer` enforces:

- Every step has at least one `Source`.
- Every `actorRefs` entry resolves against the dataset for its `kind`.
- `firstStepId` resolves to a step in the same system.
- Every outcome's `nextStepId` (when present) resolves to a step in the same
  system.
- Every `edgesUsed` id resolves against `edges.json`.
- Every `meadowsLevel` is an integer 1..12.
- Step orders are unique and strictly ascending.

## Known gaps

Where a step's narrative actor is not a node in the static dataset, the step
references the closest resolvable body and the omission is called out in the
PR body (e.g. courts, individual planning authorities). The validator does
not paper over this - if a step references a node that doesn't exist, it
fails. The honest path is to flag and fix it in a later wave, not invent.
