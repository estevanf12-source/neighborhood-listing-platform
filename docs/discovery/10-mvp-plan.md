# 10 — Estimates and Week 8 MVP

## Board columns

`Backlog` → `Ready` → `In Progress` → `Review` → `Done`

A story moves to **Ready** only when it has acceptance criteria, an owner, and a size, and none of
its open questions block it.

## Sizing summary

| Size | Stories |
|------|---------|
| S | US-02, US-05, US-07, US-09, US-10, US-11 |
| M | US-01, US-03, US-04, US-06, US-08 |
| L | US-12 |

## Week 8 MVP (selected)

Goal: **one trustworthy neighborhood page.** Approved listings and approved, time-boxed, disclosed
sponsor cards, browsable by ZIP, accessible on mobile.

| Story | Size | Why it's in the MVP |
|-------|------|---------------------|
| US-01 Validated listing draft | M | Nothing else works without listings; reuses the Lab 3 Zod contract |
| US-03 Broker approval | M | Strongest signal in notes (T1); reuses the Lab 5 RLS roles |
| US-05 Browse by ZIP | S | Core neighborhood value; reuses sponsor/ZIP scoping |
| US-06 Sponsor preview + approval | M | T1 for the sponsor side |
| US-07 Placement date window | S | Prevents stale promos (T2); small |
| US-10 Claim checklist + disclosure | S | Legal and trust risk if missing (T5) |
| US-11 Accessible cards | S | Already mostly built (Week 2); keep it from regressing |

**MVP total:** 3 M + 4 S, which fits ~2 weeks for a 4-person team.

## Deferred (post-MVP)

| Story | Reason |
|-------|--------|
| US-02 Price/status update | Simple edit is possible in MVP; the "speed" criterion waits on U-02 |
| US-04, US-08 Metrics | Useful but not needed to show trustworthy content |
| US-09 ZIP targeting | MVP shows sponsors by ZIP of the page; per-sponsor targeting comes later |
| US-12 Import | Large, and blocked by U-05 (MLS reuse rules) |

## Risks

- Approval steps add friction; if real stakeholders reject them (U-01), US-03/US-06 need redesign.
- All evidence is simulated; re-run Q4–Q6 with an approved participant before Week 8 demo if possible.
