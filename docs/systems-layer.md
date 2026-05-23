# Systems layer — from map to model

> "If you don't have the map, you can't find the leverage point."

## The shift

What `/accountability` does today is a **map** — entities (bodies, officeholders, mandates, commitments, votes, budget Votes) with their properties and a scoring layer over the top.

What it does **not** do yet is **model the system**: the typed relationships between those nodes, the process flows, the feedback loops, the rules-vs-guidance distinctions, and the points where a small intervention cascades into a non‑linear change in outcomes.

That is the next layer.

## Framing — Donella Meadows

The reference for this work is Donella Meadows' *Thinking in Systems* (2008) and her "Twelve leverage points to intervene in a system" essay. The deepest leverage points are not the visible parameters — they are the rules, the goals, the paradigm holding the system in place, and the ability to transcend that paradigm. The visible map can't tell you where those are; only a modelled system can.

A useful subset of Meadows' twelve, from least to most powerful, for tagging modelled relationships and nodes:

| Level | Lever |
|------:|---|
| 12 | constants, parameters, numbers |
| 11 | sizes of buffers and stocks |
| 10 | structure of stocks and flows |
| 9 | length of delays |
| 8 | strength of negative feedback loops |
| 7 | gain of positive feedback loops |
| 6 | structure of information flows |
| 5 | rules of the system (incentives, punishment, constraint) |
| 4 | power to add, change, evolve or self‑organise system structure |
| 3 | goals of the system |
| 2 | mindset / paradigm out of which the system arises |
| 1 | power to transcend paradigms |

Most public-facing reform aims at level 12 (turn a knob). Most real change comes from levels 5 → 2.

## Schema additions

### Typed-relationship edge layer

Nodes already exist. Add a typed edge layer on top of them. Edges carry sources, like every other fact in the dataset.

Edge types — start narrow, grow only when needed:

- `regulates` — A sets rules B must follow.
- `funds` — A provides budget allocation to B.
- `accountable-to` — A reports to / is answerable to B.
- `appoints` — A appoints the head / members of B.
- `requires-input-from` — process edge: A needs B's input to act.
- `set-by` — value/rule X is set by actor A; carries a `source: 'statute' | 'statutory-instrument' | 'ministerial-guidance' | 'circular' | 'administrative-practice'` flag. **Guidance-only is high-leverage** because it can be changed without primary legislation.
- `vetoes`, `must-be-consulted`, `informal-blocker` — see `power-and-blockers.md`.

### System / process maps

A `System` is a coherent slice of public life (planning permission, disability allowance, asylum determination, primary-school admission). Each system has:

- A set of actors (existing nodes, plus any needed civil-service grades — see `power-and-blockers.md`).
- An ordered set of process steps with timeframes and possible outcomes.
- The typed edges between actors used during the process.
- Each step / edge tagged with a Meadows leverage level.

### Leverage-point view

Once systems are modelled, an analysis view surfaces candidate leverage points:

- Rules set by **guidance only** that drive widely-observed outcomes (high leverage — change a rule, not a law).
- Single-actor veto chokepoints.
- Long feedback delays that allow harm to accumulate.
- Goal contradictions where a body's stated goal and its rule‑enforced goal differ.

The output is not a recommendation — it is a **decomposable, sourced list of candidates** for a human to interrogate.

## First systems to model

Three plausible starting points:

1. **Planning & PPN** — the Public Participation Network. Has a concrete worked example: a process whose key rules turn out to be ministerial guidance, not statute, which is exactly the kind of leverage point this layer should surface.
2. **Disability services** — `/policy/disability/ireland` on `8gi.org` already does serious structural work (S38/39 providers, CDNTs, HSE regions, regional caseload disparity). See `related-projects.md`.
3. **Asylum / immigration determination** — 50–70 entities; the most legislatively tangled, therefore the most fragile to model first.

Recommendation: **planning first.** Fastest path to a credible v1; the lived case study is already in hand.

## What this does not include (v1)

- **Quantitative simulators / policy what-if.** That is the prize, but you cannot simulate what you have not modelled. It comes after the structural relationship layer is solid and after enough outcome metrics are joined to commitments.
- **Automated discovery of leverage points.** v1 surfaces structural candidates (e.g. guidance-only rules) deterministically; it does not infer leverage from outcomes.

## Honest tradeoff

A systems model lives or dies by what it **excludes**. A hand-wavy model is worse than the rigorous map we already have. Every system needs careful curation, ideally with someone who knows the domain. Build deep, one system at a time, before going broad.

## Status

Scoped, not yet implemented. The relationships layer + first system map are the natural next wave after Phase 5 (spending) lands the structural data and the UI work in PR #50 makes provenance navigable.
