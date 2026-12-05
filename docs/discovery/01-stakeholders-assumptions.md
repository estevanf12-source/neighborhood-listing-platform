# 01 — Stakeholder Groups: Known Facts vs. Assumptions

The platform has two stakeholder groups: **property professionals** (agents, brokers, and listing
coordinators who publish listings) and **local sponsors** (neighborhood businesses whose sponsored
cards appear next to listings).

## Known facts (verifiable in this repo)

| ID | Fact | Evidence |
|----|------|----------|
| F-01 | Listings are modeled as `Property` records with address, price, beds/baths, and type | `schema/property.schema.json`, `src/lib/schemas.ts` (Lab 3) |
| F-02 | Sponsors are a separate `Sponsor` entity linked to properties through a `PropertySponsor` join | `schema/property_sponsor.schema.json` (Lab 3) |
| F-03 | Sponsor cards are shown with an advertising disclosure | Sponsor card / FTC disclosure audit assignment |
| F-04 | Sponsor selection is scoped by status, date window, and ZIP code | Sponsor selection query assignment |
| F-05 | Data access is controlled with Supabase Row-Level Security | Lab 5 migration and RLS tests |
| F-06 | The UI was built to pass keyboard and Lighthouse accessibility checks | Week 2 `EVIDENCE.md` |

## Assumptions (must be confirmed by stakeholders, labeled `ASSUMPTION` in the backlog)

| ID | Assumption | Group | How to confirm |
|----|------------|-------|----------------|
| A-01 | Professionals already publish listings elsewhere (MLS, brokerage site) and would not want to re-type the data | Professional | Q2, Q3 |
| A-02 | A broker or team lead must approve listing copy before it goes public | Professional | Q4 |
| A-03 | Professionals care most about qualified inquiries, not raw page views | Professional | Q6 |
| A-04 | Sponsors want to reach residents of specific ZIP codes or neighborhoods | Sponsor | Q5 |
| A-05 | Sponsors expect to approve exactly how their business is described | Sponsor | Q4 |
| A-06 | Sponsors would judge success by clicks or calls they can attribute to the platform | Sponsor | Q6 |
| A-07 | Both groups need content that works on mobile and with assistive technology | Both | Q7 |
| A-08 | Sponsor claims ("best", "#1", prices, licensing) need verification before display | Both | Q4, Q8 |

Rule: an assumption becomes a fact only when a stakeholder confirms it in an approved interview.
Simulated-interview "confirmations" still count as **simulated**, not facts.
