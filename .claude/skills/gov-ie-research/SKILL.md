---
name: gov-ie-research
description: Efficiently research Irish government projects, departments, statutory bodies and EU obligations. Use when building a case study, verifying a citizen claim, tracing a government commitment, or finding the primary-source PDF behind a press release. Covers gov.ie, agency portals (TII, NTA, NPWS, EPA, CSO), the Oireachtas, planning bodies, and EU legal instruments.
---

# gov.ie research

A repeatable workflow for turning a vague claim ("the government promised X", "project Y is destroying Z") into a citable, structured case file backed by primary sources.

## When to use

- Building a `/projects/<slug>` case study (Navan Rail, Metrolink, Children's Hospital, BusConnects, …).
- Verifying a citizen-recorded claim before it lands in `data/accountability/claims.json`.
- Cross-checking an Oireachtas statement against the underlying departmental document.
- Locating the EU directive article that constrains an Irish project's mitigation obligations.

## Source ladder (always climb in order)

1. **Primary government** — `gov.ie/en/publication/...`, `gov.ie/en/press-release/...`, `gov.ie/en/consultation/...`. These are the canonical record.
2. **Statutory agency** — `tii.ie` (Transport Infrastructure Ireland), `nationaltransport.ie` (NTA), `npws.ie` (NPWS), `epa.ie` (EPA), `cso.ie` (CSO), `osi.ie` / `data.gov.ie` (mapping/open data), `pleanala.ie` (An Bord Pleanála).
3. **Parliamentary** — `oireachtas.ie` for Dáil/Seanad debates, committee transcripts, parliamentary questions, and Acts.
4. **EU primary** — `eur-lex.europa.eu` for directives/regulations/judgments; `europa.eu/agencies` for ECHA, EEA, etc.
5. **Quality press** — RTÉ, Irish Times, Irish Independent, Business Post, Meath Chronicle (and other local titles when local). Treat as secondary; never the only source for a numeric claim.
6. **Wikipedia** — last resort, for orientation only. Always chase the citation it points to and cite that primary source instead.

## Query patterns

WebSearch is the fastest way in. Use these shapes:

| Need | Query pattern |
| --- | --- |
| Press release on a topic | `site:gov.ie "<exact topic phrase>" <year>` |
| Underlying PDF | `site:gov.ie filetype:pdf "<exact topic phrase>"` |
| Agency board paper | `site:tii.ie OR site:nationaltransport.ie "<project>" filetype:pdf` |
| Consultation submissions | `"<project>" consultation submissions site:gov.ie` |
| Dáil debate / PQ | `site:oireachtas.ie "<minister or topic>" <year>` |
| EU directive article | `site:eur-lex.europa.eu "Directive 92/43/EEC" article 6` |
| Heritage register entry | `site:buildingsofireland.ie "<address>"` (NIAH) |
| SAC/SPA designation | `site:npws.ie "<placename>" SAC` |

If the first three results are all press articles, your query is too topic-driven — add `site:gov.ie` or `filetype:pdf` to force a primary hit.

## Department + agency map (cheat sheet)

| Domain | Lead department | Key agencies |
| --- | --- | --- |
| Rail, road, public transport | Transport | TII, NTA, Iarnród Éireann (Irish Rail), Bus Éireann, CIÉ |
| Biodiversity, habitats, heritage | Housing, Local Government and Heritage | NPWS, Heritage Council, NIAH, OPW |
| Environment, climate, EPA | Environment, Climate and Communications | EPA, SEAI, Met Éireann |
| Planning | Housing, Local Government and Heritage | An Bord Pleanála, ABP-MARA, local authorities |
| Health | Health | HSE, HIQA |
| Public finance | Public Expenditure & Reform; Finance | NTMA, Revenue, IFAC |

For any project that touches land or species, expect at least **Transport + Housing/Heritage + Environment/EPA** to all hold relevant documents.

## Standard EU instruments to check

- **Habitats Directive 92/43/EEC** — Article 6(3) appropriate assessment; Article 6(4) IROPI (Imperative Reasons of Overriding Public Interest) test; Annex IV protected species (all Irish bat species are listed).
- **Birds Directive 2009/147/EC** — SPA designation, Article 4.
- **Strategic Environmental Assessment Directive 2001/42/EC**.
- **Environmental Impact Assessment Directive 2011/92/EU** (as amended by 2014/52/EU).
- **Aarhus Convention** — public access to environmental information and justice in environmental matters.

CJEU case to know for Ireland: **Case C-323/17 People Over Wind & Sweetman v Coillte Teoranta** — confirmed mitigation cannot be considered at screening stage.

## Workflow

1. **Triage the claim.** Write down the 5–10 atomic factual claims you need to verify. Don't dive into WebSearch until you have this list.
2. **Anchor with one primary source.** Find the central gov.ie press release / publication for the topic. WebFetch it; extract a clean fact list.
3. **Resolve each atomic claim against the ladder.** For every claim, capture: the canonical URL, the publishing body, the publication date, the exact wording. Two independent sources for any disputed number.
4. **Capture EU obligations.** If the project touches habitats, species, water or air, look up the controlling directive article on EUR-Lex.
5. **Stash raw findings.** Save the research as `data/research/<slug>.md` with one heading per atomic claim and the citation directly under it. This becomes the audit trail for the structured `data/projects/<slug>.json`.
6. **Flag the gaps.** End the research file with a `## Unverified` section listing claims that couldn't be tied to a primary source. Never let unverified claims silently inherit verified-fact styling in the UI.

## Caching and parallelism

- WebFetch caches for 15 minutes. If you need the same PDF twice in a session, the second hit is free — fetch with broad prompts the first time.
- Parallelise WebFetch across independent sources in a single tool call. Don't sequence three fetches when they have no dependency.
- For large PDFs (>50 pages), pass a very specific extraction prompt to WebFetch ("extract Section 4.3 environmental constraints, return as a bullet list with page numbers"). The model behind WebFetch is small; vague prompts produce vague summaries.

## Citation format for `data/projects/*.json`

Each `source` object should carry:

```jsonc
{
  "url": "https://www.gov.ie/en/publication/...",
  "title": "Programme for Government 2025",
  "publisher": "Department of the Taoiseach",
  "publishedOn": "2025-01-15",
  "retrievedOn": "2026-05-24",
  "tier": "primary-government" // or "agency", "oireachtas", "eu-primary", "press", "wikipedia"
}
```

If `tier` is `press` or `wikipedia`, the same fact must be carried by at least one other source at a higher tier or the fact should be marked `disputed: true` in the dataset.

## Red flags

- Press release with no underlying PDF — the figure is probably not yet costed.
- Agency board paper marked "Commercial in confidence" — the public version is redacted; look for an Oireachtas committee version which often is unredacted.
- A minister attributed a quote in the press but no Dáil/Seanad record — check the Oireachtas debates for the same date ±2 days.
- "Stakeholder consultation" with no published submissions list — file an FOI mentally (out of scope here, but flag in the dataset).

## Out of scope for this skill

- Building the Leaflet/MapLibre overlay for a project (that's a UI task, not a research task).
- Writing the `/projects/[slug]` page (also UI).
- FOI drafting (the right approach is to flag the missing document in the dataset and let a human file the FOI).
