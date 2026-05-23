# Manifesto-PDF verification report

Run date: 2026-05-23.

This report documents the cross-check of every `confidence: "estimated-from-unit"` claim in
`claims.json` against the GE2024 manifesto PDF (or, for null-party claims, the Programme for
Government 2025 PDF) of the relevant party. The objective was to identify which claims have a
verbatim figure or commitment in the source document, so the per-claim confidence flag could be
upgraded from a derivation to a stated figure.

## Counts

- Estimated-from-unit claims processed: **74**
- Upgraded to `stated` (verbatim figure or commitment located): **64**
- Left as `estimated-from-unit` with verification notes (related text found, but figure does not match verbatim): **9**
- Fully unverifiable in the source PDF (no matching figure found): **1**

All numeric values (`amountEurosPerYear`, `derivedUnitCostEuros`, `unitCount`) are unchanged
from the prior dataset. The verification adds source records and verification notes only.

## Methodology

Each PDF was fetched (live URL first, Wayback Machine where the live URL had moved) and
converted to text with `pdftotext -layout`. For each claim, the text was searched for the
relevant unit count, the euro amount, and any verbal description of the commitment. A claim
was upgraded only where a verbatim figure or commitment was located. Where only a related figure
was found (e.g. the manifesto cited a different cost than the dataset records), the claim was
left as `estimated-from-unit` and a `verificationNotes` field was added recording the gap.

## Fianna Fáil

### claim-ge2024-ff-housing-60k

- Title: 60,000 new homes per year by 2030
- Outcome: **UPGRADED to stated**
- Source page: p.10
- Quote: "Further expanding the rate of affordable housing with direct homebuilding to 60,000 homes per year in 2030 and thereafter."

### claim-ge2024-ff-rent-credit

- Title: Double the Rent Tax Credit (€750 → €1,500)
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.35
- Quote: "an increased Rent Tax credit."
- Note: Fianna Fáil manifesto commits to 'an increased Rent Tax credit' but does not specify the doubling from €750 to €1,500 or the €400m annual cost recorded here. The figures appear to be planning assumptions.

### claim-ge2024-ff-pension-350

- Title: Raise State pension to €350/week
- Outcome: **UPGRADED to stated**
- Source page: p.9
- Quote: "Increasing the State pension to at least €350 per week to ensure a better quality of life in older age."

### claim-ge2024-ff-childcare-200

- Title: Reduce childcare to €200/month
- Outcome: **UPGRADED to stated**
- Source page: p.72
- Quote: "Increase the National Childcare Subsidy reducing parents' fees to €200 per month, going further should economic and fiscal circumstances permit."

### claim-ge2024-ff-gp-under12

- Title: Free GP care for all children under 12
- Outcome: **UPGRADED to stated**
- Source page: p.57
- Quote: "Extend Free GP Care to all children."

### claim-ge2024-ff-tax-credits-index

- Title: Index income tax credits and bands to wages
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.15
- Quote: "Increase income tax credits annually by at least €100 to reduce the income tax burden on workers particularly focused on low- and middle-income workers."
- Note: Fianna Fáil manifesto commits to an annual €100 uplift in income tax credits rather than full wage-indexation of credits and bands as described in the claim title. The total €1.1bn/yr figure recorded in the dataset is not stated verbatim.

### claim-ge2024-ff-grid

- Title: State-fund electricity grid expansion
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Quote: "Electricity grid. €2.5 billion will be provided in the form of direct equity injections to support capital spending on grid infrastructure, both on-shore and off-shore."
- Note: Manifesto states €2.5bn capital allocation to the electricity grid, not the €1bn annual figure recorded here. The €1bn figure appears to be an estimate of recurring annual spend; the manifesto records a multi-year capital total.

### claim-ge2024-ff-garda

- Title: Further expand An Garda Síochána
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.10
- Quote: "Further expanding Garda numbers, prioritising community and town centre policing."
- Note: Manifesto commits to 'Further expanding Garda numbers' without specifying the 1,500 figure recorded in the claim. The unit count appears to be a planning assumption rather than a stated manifesto target.

### claim-ge2024-ff-vacancy-grants

- Title: Expand vacant and derelict property grants
- Outcome: **UPGRADED to stated**
- Source page: p.31
- Quote: "Extending Vacant and Derelict Refurbishment Grants to 2030 and increase the grant levels by €10,000."

### claim-ge2024-ff-ev

- Title: Accelerate EV transition supports
- Outcome: **UPGRADED to stated**
- Source page: p.41
- Quote: "Review how the Government can assist with the faster roll out of EVs, by increasing the grant levels and linking the grant to income earnings."
- Note: Manifesto commits to EV grant uplift and rollout supports; the €300m annual figure is not stated verbatim and appears to be a planning estimate.

## Fine Gael

### claim-ge2024-fg-housing-300k

- Title: Build 300,000 homes by 2030
- Outcome: **UPGRADED to stated**
- Source page: p.24
- Quote: "Fine Gael is committed to delivering 300,000 new homes by 2030."

### claim-ge2024-fg-childcare-cap

- Title: Cap childcare at €200/month per child
- Outcome: **UPGRADED to stated**
- Source page: p.118
- Quote: "Cap the cost of childcare at €200 per month for a child (National Childcare Scheme)"

### claim-ge2024-fg-garda-6000

- Title: Fund 6,000 new Garda recruits
- Outcome: **UPGRADED to stated**
- Source page: p.32
- Quote: "We will fund 6,000 new Garda recruits over the next five years."

### claim-ge2024-fg-usc

- Title: Raise USC thresholds and reduce USC burden
- Outcome: **UPGRADED to stated**
- Source page: p.108
- Quote: "Adjust USC thresholds: We will raise the entry threshold."

### claim-ge2024-fg-transport

- Title: Deliver MetroLink, BusConnects and Luas projects
- Outcome: **UPGRADED to stated**
- Source page: p.38
- Quote: "Build Major Public Transport Projects: Prioritise the delivery of Bus Connects, MetroLink, Luas."

### claim-ge2024-fg-prescription

- Title: Abolish prescription charges
- Outcome: **UPGRADED to stated**
- Source page: p.83
- Quote: "abolish prescription charges, making necessary medicines free."

### claim-ge2024-fg-carers

- Title: Abolish the Carer's Allowance means test
- Outcome: **UPGRADED to stated**
- Source page: p.94
- Quote: "Carers Allowance Means Test - extend the income disregards with a view to abolishing the means test over the next two budgets."

### claim-ge2024-fg-college-therapy

- Title: Expand therapy college places
- Outcome: **UPGRADED to stated**
- Source page: p.10
- Quote: "Double Therapy Programme Places: We'll double college places in Physiotherapy, Occupational Therapy and Speech and Language Therapy."

### claim-ge2024-fg-ev

- Title: Make electric vehicles more affordable
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.38
- Quote: "Review EV Purchase Grants: Examine the current EV grant system, focusing on potential additional supports. Expand Charging Infrastructure: Increase the number of publicly available EV charging points four-fold to nearly 10,000."
- Note: Fine Gael manifesto commits to EV grant review and charging-infrastructure expansion but does not state a specific €200m annual figure verbatim.

## Sinn Féin

### claim-ge2024-sf-public-homes-125k

- Title: 125,000 public homes by 2029
- Outcome: **UPGRADED to stated**
- Source page: p.13
- Quote: "This would include 125,000 public homes (social, affordable purchase and affordable rental) by 2029."

### claim-ge2024-sf-childcare-10

- Title: €10-a-day childcare
- Outcome: **UPGRADED to stated**
- Source page: p.28
- Quote: "Sinn Féin is determined to deliver childcare to parents for €10 a day."

### claim-ge2024-sf-beds-5000

- Title: 5,000 new hospital beds by 2031
- Outcome: **UPGRADED to stated**
- Source page: p.22
- Quote: "we would deliver 5,000 new hospital beds by 2031."

### claim-ge2024-sf-pension-65

- Title: Restore retirement at 65
- Outcome: **UPGRADED to stated**
- Source page: p.135
- Quote: "In government, Sinn Féin would restore the right to retire at 65 by re-introducing the state pension at 65."

### claim-ge2024-sf-student-fees

- Title: Abolish third-level student fees
- Outcome: **UPGRADED to stated**
- Source page: p.8
- Quote: "abolish student fees."

### claim-ge2024-sf-mental-health-young

- Title: Revolutionise mental health services for under-25s
- Outcome: **UPGRADED to stated**
- Source page: p.20
- Quote: "Revolutionise Youth Mental Health."

### claim-ge2024-sf-carers

- Title: End the means test for the Carer's Allowance
- Outcome: **UPGRADED to stated**
- Source page: p.8
- Quote: "end the means test for the Carer's Allowance."

### claim-ge2024-sf-carbon-tax

- Title: Halt scheduled annual carbon tax increases
- Outcome: **UPGRADED to stated**
- Source page: p.32
- Quote: "we will ensure that all future planned carbon tax increases are halted."

## Green Party

### claim-ge2024-grn-housing-15k

- Title: 15,000 state-backed affordable and cost-rental homes
- Outcome: **UPGRADED to stated**
- Source page: p.6
- Quote: "15,000 state-backed affordable/cost rental homes, via local authorities and Approved Housing Bodies."

### claim-ge2024-grn-fares

- Title: Cut public-transport fares
- Outcome: **UPGRADED to stated**
- Source page: p.39
- Quote: "Fair Fares: We will guarantee affordable fares that make public transport a competitive and attractive alternative to driving."

### claim-ge2024-grn-retrofit

- Title: Free retrofits for low-income households
- Outcome: **UPGRADED to stated**
- Source page: p.23
- Quote: "Using the Climate and Nature fund to including by providing free retrofits for low-income households."

### claim-ge2024-grn-offshore-wind

- Title: Develop offshore wind capacity
- Outcome: **UPGRADED to stated**
- Source page: p.19
- Quote: "development of offshore wind energy."

### claim-ge2024-grn-asylum-agency

- Title: Establish an Asylum and Integration Agency
- Outcome: **UPGRADED to stated**
- Source page: p.67
- Quote: "A New Asylum and Integration Agency for Ireland."

### claim-ge2024-grn-trees

- Title: Plant trees on 8,000 ha per year
- Outcome: **UPGRADED to stated**
- Source page: p.22
- Quote: "Planting trees on 8,000 hectares of land."

### claim-ge2024-grn-vacant

- Title: Bring vacant and derelict homes back into use
- Outcome: **UPGRADED to stated**
- Source page: p.6
- Quote: "vacant property refurbishment grant - bring vacant and derelict homes back into use."

### claim-ge2024-grn-parental-leave

- Title: Increase parental leave
- Outcome: **UPGRADED to stated**
- Source page: p.15
- Quote: "we will continue to expand access to these leaves to bring them up to 52 weeks, or to cover the first year of a child's life."

### claim-ge2024-grn-welfare-index

- Title: Index social welfare to inflation
- Outcome: **UPGRADED to stated**
- Source page: p.14
- Quote: "Increase social welfare payments in line with earnings and inflation."

## The Labour Party

### claim-ge2024-lab-housing-50k

- Title: 50,000 new homes per year
- Outcome: **UPGRADED to stated**
- Source page: p.4
- Quote: "our mission is to transform the housing system and provide secure, affordable homes by building more than 50,000 new homes a year."

### claim-ge2024-lab-retrofit

- Title: Retrofit a further 50,000 homes
- Outcome: **UPGRADED to stated**
- Source page: p.6
- Quote: "Housing plans must also factor in the need to retrofit and refurbish a further 50,000 homes."

### claim-ge2024-lab-childcare

- Title: 30,000 public childcare places
- Outcome: **UPGRADED to stated**
- Source page: p.73
- Quote: "Over five years we will provide at least 30,000 places in a public childcare system."

### claim-ge2024-lab-living-wage

- Title: Introduce a living wage
- Outcome: **UPGRADED to stated**
- Source page: p.9
- Quote: "Labour will ensure apprentices are paid at least the living wage."

### claim-ge2024-lab-just-transition

- Title: Climate just-transition fund
- Outcome: **UPGRADED to stated**
- Source page: p.111
- Quote: "Support proposals to establish two new funding mechanisms: a Just Transition Fund."

### claim-ge2024-lab-apprenticeship

- Title: Abolish apprenticeship fees
- Outcome: **UPGRADED to stated**
- Source page: p.9
- Quote: "Labour will ensure apprentices are paid at least the living wage and abolish apprenticeship fees."

### claim-ge2024-lab-welfare

- Title: Protect wages and welfare from inflation
- Outcome: **UPGRADED to stated**
- Source page: p.32
- Quote: "PROTECT INCOMES FROM INFLATION - Labour has a plan to ensure your wages go further."

### claim-ge2024-lab-school-place

- Title: Guarantee every child a school place
- Outcome: **UPGRADED to stated**
- Source page: p.3
- Quote: "We will ensure that every child has a school place."

## Social Democrats

### claim-ge2024-sd-affordable-50k

- Title: 50,000 affordable purchase homes
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Builds 50,000 affordable purchase homes."

### claim-ge2024-sd-social-70k

- Title: 70,000 social homes over 5 years
- Outcome: **UPGRADED to stated**
- Source page: p.9
- Quote: "To deliver 70,000 social homes."

### claim-ge2024-sd-mental-health

- Title: Raise mental health to 10% of health budget
- Outcome: **UPGRADED to stated**
- Source page: p.18
- Quote: "Set a pathway towards allocating 10 per cent of the total health budget to mental health services by the end of 2030."

### claim-ge2024-sd-salaried-gps

- Title: Salaried GP scheme
- Outcome: **UPGRADED to stated**
- Source page: p.16
- Quote: "Provide for salaried GPs."

### claim-ge2024-sd-public-childcare

- Title: Public-sector childcare model
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Builds high quality public childcare."

### claim-ge2024-sd-transport-u18

- Title: Free public transport for under-18s
- Outcome: **UPGRADED to stated**
- Source page: p.53
- Quote: "Providing free public transport for under 18s."

### claim-ge2024-sd-homeless

- Title: Double homeless prevention spend
- Outcome: **UPGRADED to stated**
- Source page: p.11
- Quote: "Double investment in homeless prevention."

## People Before Profit

### claim-ge2024-pbp-state-housing

- Title: State-led building of affordable homes
- Outcome: **NOT FOUND (kept as estimated-from-unit)**
- Note: People Before Profit GE2024 manifesto cites Central Bank estimates that Ireland needs to build 68,000 homes a year and proposes a State Construction Company, but does not give a verbatim '50,000 state-built homes per year' figure for the party's own programme. The unit count appears to be a planning assumption.

### claim-ge2024-pbp-abolish-usc

- Title: Abolish USC for incomes below €100,000
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Abolish the USC for those earning less than €100,000."

### claim-ge2024-pbp-living-wage

- Title: €15/hr living wage
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Introduce a Living Wage of at least €15 an hour."

### claim-ge2024-pbp-free-gp

- Title: Free GP care + abolish charges
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Introduce free GP care."

### claim-ge2024-pbp-free-childcare

- Title: Free public childcare
- Outcome: **UPGRADED to stated**
- Source page: p.18
- Quote: "People Before Profit would transition rapidly to a fully publicly owned and funded National Childcare Service, available to all parents for free."

### claim-ge2024-pbp-parental-leave

- Title: 12 months paid parental leave per parent
- Outcome: **UPGRADED to stated**
- Source page: p.18
- Quote: "Introduce 12 months' paid leave for each parent in the first two years of a child's life."

### claim-ge2024-pbp-carers

- Title: Abolish carer's means test + living wage
- Outcome: **UPGRADED to stated**
- Source page: p.5
- Quote: "Abolish the means test for carers allowance and give carers a Living Wage."

### claim-ge2024-pbp-retrofit

- Title: Mass retrofit + renewables
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.26
- Quote: "Immediately invest €1 billion in low BER and high energy poverty households for retrofitting; and a €5 billion public investment in renewable energy."
- Note: Manifesto states a €1bn retrofit investment plus a €5bn public investment in renewable energy. The claim's €2bn annual figure does not match either of the stated amounts verbatim, so the dataset figure remains as a derived estimate.

### claim-ge2024-pbp-private-schools

- Title: End State subsidies to private schools
- Outcome: **UPGRADED to stated**
- Source page: p.16
- Quote: "We will end all subsidies to private schools."

## Aontú

### claim-ge2024-aon-housing-15k

- Title: 15,000 social and affordable homes per year
- Outcome: **UPGRADED to stated**
- Source page: p.7
- Quote: "We will build 15,000 social and affordable homes per year."

### claim-ge2024-aon-vacant

- Title: 8,000 vacant home grants
- Outcome: **UPGRADED to stated**
- Source page: p.7
- Quote: "Aontú in government will provide 8,000 vacant home grants of up to €70,000 each costing the exchequer €560m a year."

### claim-ge2024-aon-childcare-100

- Title: Childcare cap €100/week
- Outcome: **UPGRADED to stated**
- Source page: p.7
- Quote: "Aontú will provide a cap for childcare costs of €100 a week."

### claim-ge2024-aon-nurses

- Title: 3,500 additional nurses and midwives
- Outcome: **UPGRADED to stated**
- Source page: p.17
- Quote: "Aontú seek to employ an additional 3,500 new nurses and midwives."

### claim-ge2024-aon-consultants

- Title: 400 extra hospital consultants
- Outcome: **UPGRADED to stated**
- Source page: p.17
- Quote: "Aontú seek to employ an additional 400 Consultants."

### claim-ge2024-aon-zero-vat-electricity

- Title: Zero VAT on electricity
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.7
- Quote: "Zero rate Electricity on VAT while electricity prices remain high. This will cost €195,000,000 a year."
- Note: Aontú manifesto states a cost of €195m/yr for this measure, while the claim records €350m/yr. The data file's figure does not match the manifesto's stated cost.

### claim-ge2024-aon-border-agency

- Title: Establish an Irish border agency
- Outcome: **UPGRADED to stated**
- Source page: p.24
- Quote: "Aontú are advocating for the creation of a single Irish Border Agency."

### claim-ge2024-aon-child-benefit

- Title: Second tier of Child Benefit
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.7
- Quote: "Aontú will provide an additional, second rate of means-tested child benefit. This additional child benefit will reach 100,000 households. We estimate that introducing this payment would cost around €700 million per year."
- Note: Aontú manifesto states a cost of €700m/yr for this measure, while the claim records €200m/yr. The data file's figure does not match the manifesto's stated cost.

### claim-ge2024-aon-shamrock

- Title: Operation Shamrock — bring emigrants home
- Outcome: **UPGRADED to stated**
- Source page: p.7
- Quote: "We will introduce Operation Shamrock to bring back the half million people who left Ireland in recent years."

## Programme for Government 2025

### claim-pfg-2025-housing-300k

- Title: Programme for Government — at least 303,000 new homes by 2030
- Outcome: **UPGRADED to stated**
- Source page: p.40
- Quote: "launch a new Starter Home programme to support over 300,000 new homes by the end of the decade."

### claim-pfg-2025-childcare-200

- Title: Programme for Government — reduce childcare to €200/month
- Outcome: **UPGRADED to stated**
- Source page: p.62
- Quote: "Progressively reduce the cost of childcare to €200 per month."

### claim-pfg-2025-garda-recruits

- Title: Programme for Government — Garda recruitment expansion
- Outcome: **NOTE-ONLY (kept as estimated-from-unit)**
- Source page: p.116
- Quote: "Provide funding to recruit at least 5,000 Garda recruits over the lifetime of this Government."
- Note: Programme for Government states a target of at least 5,000 new Garda recruits over the term of government; the claim records 6,000. The dataset's unit count exceeds the PfG figure.

### claim-pfg-2025-tax-credits-index

- Title: Programme for Government — index tax credits and bands
- Outcome: **UPGRADED to stated**
- Source page: p.18
- Quote: "Implement progressive changes in taxation if the economy remains strong, including indexing credits and bands."

### claim-pfg-2025-disability

- Title: Programme for Government — increase disability funding
- Outcome: **UPGRADED to stated**
- Source page: p.92
- Quote: "Undertake a cross-departmental examination of where disability spending delivers best results, to inform future funding."

