# Summaries dataset (`summaries.json`)

Plain-language bullet summaries plus semantic impact analysis for every
accountability entity (bills, bodies, mandates, commitments, divisions,
parties, officeholders). Read at build time and embedded into every entity
detail page; never fetched at request time.

## Schema

See `EntitySummary` and `SummariesDataset` in `src/types/accountability.ts`.
Top-level shape:

```jsonc
{
  "methodologyVersion": "summaries-1.0.0",
  "generatedAt": "YYYY-MM-DD",
  "summaries": [
    {
      "entityRef": { "kind": "...", "id": "..." },
      "summaryBullets": [ { "text": "...", "sources": [ { "url": "...", ... } ] } ],
      "directImpact": [ { "kind": "direct", "target": { ... }, "relation": "..." } ],
      "indirectImpact": [ { "kind": "indirect", "via": "...", "target": { ... }, "relation": "..." } ],
      "leveragePoints": [ { "systemId": "...", "stepId": "...", "meadowsLevel": 1..12, "rationale": "..." } ],
      "source": "llm" | "template",
      "methodologyVersion": "summaries-1.0.0",
      "generatedAt": "YYYY-MM-DD"
    }
  ]
}
```

## Generation

```sh
export OPENROUTER_API_KEY=sk-or-...
pnpm data:summaries
```

The generator (`scripts/generate-summaries.mjs`):

1. Loads every dataset under `data/accountability/`.
2. Computes deterministic `directImpact`, `indirectImpact` (2-hop, capped at 10
   targets, deduped, ranked) and `leveragePoints` (from `systems.json`).
3. Produces bullets:
   - **Officeholders** are template-summarised from structured fields. No
     model involved.
   - **Bills, parties, bodies, mandates, commitments, divisions** are sent to
     a free-tier model on OpenRouter (default `google/gemma-4-31b-it:free`;
     override via `OPENROUTER_MODEL`). The system
     prompt enforces: 3 to 7 bullets, every bullet under 200 characters, every
     bullet cites at least one URL drawn verbatim from the entity's source
     records, no em dashes, no emoji, no mention of AI tooling.
4. Validates the response. If the bullet count is out of range or a cited URL
   is not in the allowed set, the request is retried once. After two failures
   the entity is skipped and logged.
5. Writes `data/accountability/summaries.json`, sorted by `(kind, id)`.

## Caching

Each summary carries a content hash (`__hash`). On re-run, an entity whose hash
matches the prior dataset and whose summary is at the current
`methodologyVersion` reuses the existing LLM bullets verbatim; only the
deterministic impact / leverage fields are refreshed. To force a rebuild,
delete `summaries.json` or bump `methodologyVersion`.

## Source-of-truth rule

Summaries are derivative. The records cited under each bullet are the ground
truth. A bullet that contradicts the records is a bug; the validator
(`pnpm data:validate`) is the gate: every cited URL must already appear on
the underlying entity record (or on a record that directly references the
entity, e.g. a mandate owned by a body). There is no path by which a
fabricated citation can pass validation.

## What surfaces in the UI

The `SummaryPanel` and `EgoGraph` components surface this dataset on every
entity detail page. The UI never mentions the LLM, the model, or OpenRouter;
the customer-facing framing is "What this means" plus "Derived from the
records cited above". See `src/components/accountability/SummaryPanel.tsx`.
