# GE2024 party manifesto commitment dataset

`commitments-manifesto.json` is the production dataset of **party manifesto
commitments from the 2024 Irish General Election** (polling day 29 November
2024). It is kept separate from `commitments.json`, which tracks the
collective Programme for Government 2025 commitments.

Each record matches the `Commitment` type in `src/types/accountability.ts`.
For manifesto commitments:

- `origin` is always `"manifesto"`.
- `partyId` is the owning party (never `null`) and resolves to an id in
  `parties.json`.
- `status` is `"promised"` for every record: these are manifesto pledges
  recorded as stated at publication, not yet assessed against delivery.
- `responsibleBodyId`, `responsibleOfficeholderId` and `mandateId` are `null`:
  manifesto promises are not assigned to a body, minister or mandate.
- `policyArea` is drawn from the controlled `PolicyArea` vocabulary documented
  in `commitments.README.md` (reused verbatim — no new values).
- `evidence` cites the party's published GE2024 manifesto; where a manifesto
  was not reliably available as a stable document, a contemporaneous news
  report (RTÉ) is added as a corroborating source.
- `firstStatedAt` is the manifesto publication date.

## Per-party coverage

| Party | `partyId` | Commitments | Manifesto source |
| --- | --- | --- | --- |
| Fianna Fáil | `fianna-fail` | 10 | Fianna Fáil General Election Manifesto 2024 — *Moving Forward. Together.* (17 Nov 2024) |
| Fine Gael | `fine-gael` | 10 | Fine Gael General Election 2024 Manifesto — *Securing Your Future* (17 Nov 2024) |
| Sinn Féin | `sinn-fein` | 10 | Sinn Féin Election Manifesto 2024 — *The Choice for Change* (19 Nov 2024) |
| The Labour Party | `labour` | 10 | Labour Party Manifesto 2024 — *Building Better Together* (17 Nov 2024) |
| Social Democrats | `social-democrats` | 10 | Social Democrats General Election Manifesto 2024 — *For the Future* (19 Nov 2024) |
| Green Party | `green-party` | 10 | Green Party General Election Manifesto 2024 — *Towards 2030* (12 Nov 2024) |
| People Before Profit | `people-before-profit` | 10 | People Before Profit Manifesto 2024 — *Another Ireland is Possible* (14 Nov 2024) |
| Aontú | `aontu` | 10 | Aontú General Election Manifesto 2024 — *Our Common Sense* (21 Nov 2024) |

Total: 80 commitments across 8 parties.

## Source notes

- Fianna Fáil, Fine Gael, Sinn Féin, Labour, Social Democrats, Green Party and
  People Before Profit commitments are sourced directly from each party's
  published manifesto PDF (`confidence: high`).
- Aontú published its manifesto as a web document rather than a stable PDF; the
  party manifesto page (`aontu.ie/manifesto-general-election-2024`) is cited at
  `confidence: medium` and each record is corroborated by RTÉ's contemporaneous
  manifesto coverage at `confidence: high`.
- Manifesto publication dates are the party launch dates as reported in
  contemporaneous coverage; the firstStatedAt field uses these dates.

This dataset is a representative, sourced sample of each manifesto spanning the
major policy areas — it is not an exhaustive transcription of every pledge.
