# 09 — Content Approval Workflow (Listings and Sponsor Claims)

Supports US-03, US-06, US-07, US-10. Traces to N1-04, N1-08, N2-02, N2-04, N2-05, N2-07.

## Roles

| Role | Can do |
|------|--------|
| **Author** (professional or sponsor) | Create/edit own drafts, submit for review, approve own sponsor preview |
| **Reviewer** (broker for listings; platform reviewer for sponsor cards) | Approve or reject with reason; complete claim checklist |
| **Visitor** | See `published` content only |

Enforced with Supabase RLS: authors only see and edit their own rows; only reviewers can move
`in_review` → `approved`; the public `anon` role can only read `published` rows within their date window.

## Listing workflow

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> in_review: Author submits
    in_review --> draft: Reviewer rejects (reason required)
    in_review --> published: Broker approves
    published --> draft: Author edits copy (needs re-approval)
    published --> published: Price/status update (US-02)
    published --> archived: Sold / withdrawn
    archived --> [*]
```

> Open question U-01: should price/status changes skip re-approval? Current rule: **yes for
> price/status, no for description or photos**. Confirm with stakeholders.

## Sponsor card workflow

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> in_review: Sponsor submits copy + image
    in_review --> draft: Reviewer rejects (claim unverified)
    in_review --> awaiting_sponsor: Claim checklist passed
    awaiting_sponsor --> draft: Sponsor requests changes
    awaiting_sponsor --> scheduled: Sponsor approves preview
    scheduled --> live: Start date reached
    live --> expired: End date reached
    expired --> [*]
```

## Sponsor claim checklist (US-10)

| Claim type | Example | Rule |
|------------|---------|------|
| Superlatives | "best," "#1," "top-rated" | Remove unless backed by a named, current, verifiable source |
| Credentials | "licensed," "certified," "insured" | Reviewer confirms with a public license lookup; record lookup date |
| Prices/offers | "20% off," "$49 special" | Must include end date matching the placement window |
| Endorsement | Anything implying the sponsor endorses a listing or vice versa | Not allowed |
| Disclosure | — | "Sponsored" label always visible and announced to screen readers |

Every approval, rejection, and checklist decision stores reviewer ID, timestamp, and reason.
