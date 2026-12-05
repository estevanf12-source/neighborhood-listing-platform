# 06 — Themes, Inferences, and Uncertainties

Source: `05-simulated-interview-notes.md` (**simulated**). Each theme cites note IDs.
Lines marked **INFERENCE** are our interpretation, not something a participant said.

> Process: the team's draft below is compared line by line with the AI Studio summary (prompt in
> `ai-provenance-log.md`). Any AI claim that does not map to a note ID is removed and added to the
> uncertainty list.

## Themes

| T# | Theme | Supporting notes | Candidate requirement |
|----|-------|------------------|-----------------------|
| T1 | **Nothing goes public without the owner's approval.** Both sides want a review step before publishing. | N1-04, N2-02, N2-04 | Draft → review → approve → publish workflow (US-03, US-06) |
| T2 | **Freshness matters.** Status, price, and promotion end dates must update or expire on time. | N1-03, N2-07 | Edit + status updates; auto-expire sponsor placements (US-02, US-07) |
| T3 | **Local reach.** Both groups care about a specific neighborhood or radius. | N1-05, N2-03 | Neighborhood/ZIP browsing and sponsor ZIP targeting (US-05, US-09) |
| T4 | **Outcomes over traffic.** Success means inquiries or calls, not views. | N1-06, N2-06, N2-08 | Aggregate inquiry/click counts, no personal data shared (US-04, US-08) |
| T5 | **Clear separation of ads and listings.** Sponsors must not look like endorsements; claims need guidance. | N1-08, N2-05 | "Sponsored" label + claim checklist (US-06, US-10) |
| T6 | **Mobile and accessibility first.** | N1-07 | Accessible, mobile-ready cards (US-11) |
| T7 | **Avoid double entry.** | N1-02 | Import or structured paste of listing data (US-12, later) |

## Inferences (not stated directly)

- **INFERENCE:** The professional's approver (broker) is a separate user role from the agent (from N1-04). Needs confirmation.
- **INFERENCE:** Sponsors would accept a simple dashboard of counts rather than detailed analytics (from N2-06, N2-08).
- **INFERENCE:** Fair-housing review (N1-04) suggests listing copy needs a wording check, but we don't know which rules apply.

## Uncertainties / questions for stakeholder confirmation

| U# | Question | Why it matters |
|----|----------|----------------|
| U-01 | Is the broker approval step required by law, by brokerage policy, or just preference? | Decides whether approval can be optional |
| U-02 | How fast is "quickly" for status updates (N1-03)? Minutes? Same day? | Sets the acceptance criterion for US-02 |
| U-03 | What radius do sponsors mean by "a few miles" (N2-03)? Is ZIP close enough? | ZIP targeting may be too coarse |
| U-04 | Which sponsor claims need proof, and who checks it? | Defines the claim checklist (US-10) |
| U-05 | Would professionals accept an MLS import, or are there licensing limits on reusing MLS data? | MLS reuse may be restricted; US-12 stays an assumption |
| U-06 | AI Studio proposed MLS import (citing N1-01), self-service ad setup (N2-01), and neighborhood reach reporting (N1-05); the notes do not support these. Do professionals want import, do sponsors want self-service, and is reach reporting wanted given it implies collecting visitor location? | Removed from requirements per lab rule; confirm before any story is written |
| U-07 | Do inquiries and showing bookings happen on our platform, or in the agent's own tools? (from AI Studio) | Decides whether US-04 can count inquiries at all |
| U-08 | Should placements end at an exact local time (America/Los_Angeles), and do sponsors want a reminder before expiry? (from AI Studio) | Sharpens US-07 acceptance criteria |
