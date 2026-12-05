# 02 — One-Page Value Proposition

**Product:** Neighborhood Listing Platform (Team Beacon)
**Status:** Working hypothesis, based on simulated discovery. Not yet validated with real stakeholders.

## Statement

For **property professionals** who need listings to reach people looking in a specific neighborhood,
and **local businesses** who want to be seen by those same people, the Neighborhood Listing Platform
is a **neighborhood-first listing site** that pairs accessible property listings with clearly labeled,
locally relevant sponsor cards. Unlike general listing portals, every listing and every sponsor claim
goes through a **visible approval step** before it is published.

## For property professionals

| Pain (hypothesis) | Gain we offer | Source |
|-------------------|---------------|--------|
| Re-entering the same listing on many sites | Structured listing form validated against one data contract | N1-02, A-01 |
| Copy published before the broker approved it | Draft → review → publish workflow with an approver | N1-04 |
| Traffic that never turns into real inquiries | Inquiry tracking per listing | N1-06 |
| Listings that fail on phones or screen readers | Accessible cards tested with keyboard and Lighthouse | N1-07, F-06 |

## For local sponsors

| Pain (hypothesis) | Gain we offer | Source |
|-------------------|---------------|--------|
| Ads shown to people far from the shop | Sponsor placement by ZIP and date window | N2-03, F-04 |
| Ad text changed without the owner's consent | Sponsor approves final copy before it goes live | N2-04 |
| No way to tell whether the ad worked | Simple click and call counts per placement | N2-06 |
| Unsure what they are allowed to claim | Claim checklist plus "Sponsored" disclosure on every card | N2-05, F-03 |

## What we are **not** promising (scope guard)

- No automated calling, bulk email, or scraped contact lists.
- No ranking of listings by who pays.
- No collection of buyer demographics beyond what an inquiry form needs.

## Riskiest assumptions to test next

1. A-02 / A-05: both sides really want an approval step (it adds friction).
2. A-06: sponsors will accept click and call counts as a success measure.
