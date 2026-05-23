# Power, blockers and absorbed reform

> "Nobody's screaming at the secretary general. They're the ones holding the paradigm in place."

The map today shows the **visible** state — ministers, departments, commitments, scores. The actual power to start, slow or stop change often sits with people and edges that do **not** appear on any org chart. Until that layer is in the model, the accountability picture is incomplete and, in places, misleading.

## The case study — Martin Curley and the HSE

Professor Martin Curley — ex‑Intel Labs Europe, ex‑Mastercard, founder of the Innovation Value Institute at Maynooth — was brought into the HSE as Director of Digital Transformation and Open Innovation. He resigned in January 2023, said publicly that the HSE is "not fit for purpose," that he had been "constrained," and compared the job to climbing Everest with bad weather and supply-chain blockages: "too many casualties, including me."

That isn't a fringe complaint. It is a top-tier industry transformer telling the public that the institution's immune system beats reform. Any accountability model that cannot represent why that happens is a model with a blind spot exactly where the action is.

References:
- Irish Times, *HSE's head of digital innovation resigns citing 'frustrations'* (Jan 2023)
- Silicon Republic, *HSE's head of digital transformation Martin Curley resigns* (Jan 2023)
- Irish Examiner, *Former digital chief 'thought he had died and gone to hell' working in the HSE*
- Curley's own writing on Open Innovation 2.0 and the Innovation Value Institute's "Pentagon of Innovation" framework

## Concepts to add to the model

### 1. The permanent government — civil-service grades as first‑class nodes

Ministers turn over every electoral cycle. Secretaries General, Assistant Secretaries, Principal Officers and senior advisors do not. They are the continuity layer; they hold the paradigm in place (Meadows level 2 — see `systems-layer.md`). Today, none of them appear in `data/accountability/officeholders.json`.

Add them as `Officeholder` records with `level: 'national'` and a `civilServiceGrade` field (`secretary-general` / `assistant-secretary` / `principal-officer` / `advisor`). Same source-citation rules apply.

### 2. Power-type edges — veto and consult, not just authority

Current edges (when the systems layer lands) describe **formal** relationships: `regulates`, `funds`, `accountable-to`, `appoints`. The honest edges are:

- `vetoes` — A can stop a B-led change. Often informal, often invisible.
- `must-be-consulted` — A must be in the room for a B decision; absence kills the change.
- `informal-blocker` — A has no formal authority over B but has practical power to slow or kill (budget officer, union rep, advisor, retired-but-still-influential).
- `gatekeeps-access-to` — A controls who gets to talk to B.

Each edge cites its source like every other fact. Informal edges will often only be backed by `confidence: 'medium'` or `'low'` reporting; the model should accept that honestly rather than pretend power is only what statute says it is.

### 3. Absorbed reform — outcome status separate from delivery status

A commitment marked `delivered` does not necessarily mean anything changed. The form gets accepted; the substance gets rejected. This is what Curley calls innovation theatre.

Schema: add a separate `outcomeStatus` field on `Commitment`:

- `not-applicable` — too early to tell, or commitment is administrative.
- `outcome-unchanged` — delivered on paper; the measurable outcome did not move.
- `outcome-improved` — delivered and outcome moved in the intended direction, with sourced metric.
- `outcome-worsened` — delivered but outcome moved against intent.
- `contested` — disputed, or evidence is mixed.

`delivered + outcome-unchanged` is its own signal. Surface it.

### 4. Reform half-life — track initiative lifecycles

Major reform programmes (Sláintecare, the HSE digital health labs, the various disability roadmaps) have a measurable lifecycle: announcement → peak attention → resourcing decline → quiet absorption. Track:

- `firstAnnouncedAt`
- `peakResourcingAt`
- `dissolvedAt` (or `null`)
- `residual` — what is actually still operating from the initiative

This metric is the answer to "what happened after the minister moved on?" It is also the prerequisite for any honest assessment of whether the next initiative is likely to succeed.

## Why this matters for the score

The Delivery score today reads commitment statuses at face value. Adding `outcomeStatus` separates "delivered" from "delivered and worked." Without that separation the score rewards innovation theatre. With it, the score rewards real change and makes absorbed reform visible.

## Honest tradeoffs

- Informal power is hard to source. Be explicit about confidence; do not invent edges.
- Civil servants have legitimate roles and most do not block change. The layer should describe roles, not impute motives. The interesting signal is structural: where does the same role consistently appear as a blocker across many initiatives?
- Outcome data lags delivery data by years. `outcome-unchanged` should require a sourced outcome metric, not just absence of evidence.

## Status

Scoped, not yet implemented. Natural pair with the relationships layer in `systems-layer.md` — same edge schema, additional edge types.
