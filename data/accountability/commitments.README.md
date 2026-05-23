# Programme for Government commitment tracker

`commitments.json` is the production commitment dataset. It tracks commitments
from the **Programme for Government 2025 - Securing Ireland's Future**, agreed
by the Fianna Fáil–Fine Gael–Independents government and published by the
Department of the Taoiseach on 23 January 2025.

Source document:
<https://www.gov.ie/en/department-of-the-taoiseach/publications/programme-for-government-2025-securing-irelands-future/>

Each record matches the `Commitment` type in `src/types/accountability.ts`.
For Programme for Government items:

- `origin` is always `"programme-for-government"`.
- `partyId` is always `null` (PfG commitments are government-collective).
- `mandateId` is always `null` (the production mandates layer does not exist
  yet — see issue #8).
- `responsibleBodyId` resolves to a node id in `data/irish-public-sector.json`.
- `responsibleOfficeholderId` resolves to an id in `officeholders.json`, or is
  `null` where no single minister is identifiable.
- `evidence` carries at least one `Source` citing the gov.ie PfG document.

## Policy-area taxonomy

Every production commitment carries a `policyArea` from this controlled
vocabulary (also defined as the `PolicyArea` type and enforced by
`scripts/validate-accountability-data.mjs`):

| Value | Scope |
| --- | --- |
| `housing` | Housing supply, social/affordable housing, homelessness, water for housing, planning for delivery |
| `health` | Acute and primary healthcare, hospitals, beds, waiting times |
| `mental-health` | Mental health services and supports |
| `disability` | Disability services and supports |
| `children-and-youth` | Childcare, early years, child poverty, youth services |
| `education` | Primary and post-primary education, special education, school meals |
| `higher-education` | Further and higher education, apprenticeships, research |
| `climate-and-environment` | Emissions targets, climate action planning, environment |
| `energy` | Energy supply, offshore wind, district heating, retrofit |
| `transport` | Public transport, roads, rail, transport safety |
| `justice-and-policing` | An Garda Síochána, prisons, courts, community safety |
| `migration` | International protection, asylum and migration policy |
| `enterprise-and-employment` | Enterprise, jobs, FDI, SME costs, labour market |
| `agriculture-and-marine` | Agriculture, food, fisheries, forestry |
| `social-protection` | Pensions, welfare payments, carers, income supports |
| `finance-and-taxation` | Taxation, VAT, public finances, sovereign funds |
| `defence` | Defence Forces capability and investment |
| `rural-and-community` | Rural development, community services, regional balance |
| `arts-culture-and-sport` | Arts, culture, the Gaeltacht, sport |
| `foreign-affairs` | Foreign policy, overseas aid, Shared Island |
| `public-service-reform` | Public service reform, infrastructure delivery, planning system reform |

## Outcome status (additive, scorer ignores for now)

Every commitment may optionally carry an `outcomeStatus` (and where applicable
an `outcomeEvidence` array) separate from delivery `status`. This is the
absorbed-reform signal from `docs/power-and-blockers.md`: a commitment can be
`delivered` on paper while the measurable outcome it targeted does not move.
Surfacing that as its own field stops the delivery rate from rewarding
innovation theatre.

`outcomeStatus` values mirror the `OutcomeStatus` type and are enforced by
`scripts/validate-accountability-data.mjs`:

| Value | Meaning |
| --- | --- |
| `not-applicable` | Too early to tell, or the commitment is purely administrative. |
| `outcome-unchanged` | Delivered on paper; the measurable outcome did not move. Only valid when `status` is `delivered` or `partially-delivered`. |
| `outcome-improved` | Outcome moved in the intended direction. Requires `outcomeEvidence` with at least one source. |
| `outcome-worsened` | Outcome moved against intent. Requires `outcomeEvidence` with at least one source. |
| `contested` | Disputed, or the evidence is mixed. |

`outcomeEvidence` items follow the existing `Source` schema (`url`, `title`,
`publisher`, `retrievedAt`, `confidence`) and are validated the same way as
`evidence`.

The scorer (`scripts/compute-scores.mjs`) ignores `outcomeStatus` for now —
`delivered + outcome-unchanged` still scores as `delivered`. Wiring outcome
status into the Delivery dimension is a separate methodology bump (a later
PR) so that adding the field today does not silently change any published
score.

## Known structural gaps

The structural tree in `data/irish-public-sector.json` does not yet have a
dedicated node for the Department of Culture, Communications and Sport. Per
`officeholders.json` the Minister for Culture, Communications and Sport sits
under `dept-environment`, so arts/culture/sport commitments use that body id as
the closest valid node. This should be revisited if a culture department node
is added to the tree.
