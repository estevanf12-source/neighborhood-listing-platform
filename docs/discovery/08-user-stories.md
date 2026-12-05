# 08 — User Stories and Acceptance Criteria

Priority: **H** = high (Week 8 MVP candidate), **M** = medium, **L** = low.
Size: **S** ≤ 1 day, **M** 2–3 days, **L** ≥ 4 days.
Owners are proposed; confirm at team planning (see planning issue).
`ASSUMPTION` = not supported by any note; needs stakeholder confirmation.

| ID | Story | Pri | Size | Owner | Trace |
|----|-------|-----|------|-------|-------|
| US-01 | As a **property professional**, I want to create a listing draft with validated fields, so that I don't publish incomplete or malformed data. | H | M | Estevan | N1-01, N1-02, F-01 |
| US-02 | As a **property professional**, I want to update a listing's price and status, so that buyers never see stale information. | H | S | Eric | N1-03 |
| US-03 | As a **broker/approver**, I want to review and approve or reject a listing draft, so that nothing public goes out without my sign-off. | H | M | Estevan | N1-04 |
| US-04 | As a **property professional**, I want to see how many inquiries each listing received, so that I can judge whether it is working. | M | M | Grace | N1-06 |
| US-05 | As a **home seeker**, I want to browse listings by neighborhood or ZIP, so that I only see places where I want to live. | H | S | Vanessa | N1-05, F-04 |
| US-06 | As a **local sponsor**, I want to preview and approve my sponsor card before it goes live, so that my business is described the way I intend. | H | M | Grace | N2-02, N2-04 |
| US-07 | As a **local sponsor**, I want my placement to start and end on set dates, so that expired promotions never stay visible. | H | S | Eric | N2-07, F-04 |
| US-08 | As a **local sponsor**, I want aggregate click and call counts for my card, so that I can see if it brought in business without receiving anyone's personal data. | M | M | Vanessa | N2-06, N2-08 |
| US-09 | As a **local sponsor**, I want to target specific ZIP codes, so that my card is shown only to nearby residents. | M | S | Eric | N2-03, F-04 |
| US-10 | As a **content reviewer**, I want a claim checklist for sponsor copy, so that unsupported claims ("best," "licensed") are verified or removed before publishing. | H | S | Grace | N2-05, N1-08 |
| US-11 | As a **home seeker using a phone or assistive technology**, I want listing and sponsor cards that work with zoom, keyboard, and screen readers, so that I can use the site without barriers. | H | S | Vanessa | N1-07, F-06 |
| US-12 | As a **property professional**, I want to import listing data instead of retyping it, so that I save time. | L | L | Unassigned | N1-02, **ASSUMPTION** (U-05: MLS reuse rules unknown) |

---

## Acceptance criteria (high-priority stories)

> Revised after the ChatGPT + Gemini critique (AI log Entry 5). Large stories keep one issue each,
> with a task checklist instead of being split into separate stories.
> Time rule for all dates: **America/Los_Angeles**.

### US-01 Create validated listing draft
- **Given** a signed-in professional on the new-listing form,
  **When** they submit with all required fields valid,
  **Then** a listing is saved with status `draft` and is **not** visible on public pages.
- **Given** a required field is missing or invalid (e.g. negative price, bathrooms not in 0.5 steps),
  **When** they submit,
  **Then** each error is linked to its input via `aria-describedby`, **focus moves to the first invalid field**, and nothing is saved.
- **Given** a saved `draft`,
  **When** the author clicks "Submit for review",
  **Then** its status becomes `in_review` and it can no longer be edited by the author until reviewed.
- Tasks: ☐ form + persistence ☐ Zod validation + accessible errors ☐ submit-for-review action

### US-02 Update price and status
- **Given** a published listing,
  **When** the owner changes the price or status to `pending` or `sold`,
  **Then** the public card shows the new value on the next page load.
- **Given** a listing is marked `sold`,
  **When** a visitor browses the neighborhood page,
  **Then** the listing stays visible with a **"Sold" badge** that is part of the card's accessible name. _(Speed target pending U-02.)_

### US-03 Broker approval
- **Given** a listing in `in_review`,
  **When** an approver approves it,
  **Then** its status becomes `published`, and the approver ID and timestamp are stored.
- **Given** a listing in `in_review`,
  **When** an approver rejects it,
  **Then** a **non-empty reason is required**, the listing returns to `draft`, and the reason is shown to the author.
- **Given** a user without the approver role,
  **When** they try to approve any listing,
  **Then** the request is denied by RLS and the status is unchanged.
- Tasks: ☐ RLS approver role + status transitions ☐ audit fields ☐ rejection-reason UI

### US-05 Browse by neighborhood/ZIP
- **Given** published listings in ZIP 90032 and 90042,
  **When** a visitor filters by 90032,
  **Then** only 90032 listings appear and the result count is announced through an `aria-live="polite"` region.
- **Given** a ZIP with no published listings,
  **When** a visitor filters by it,
  **Then** a clear "No listings in this area yet" message appears in the same live region.

### US-06 Sponsor preview and approval
- **Given** a submitted sponsor card,
  **When** the sponsor opens the preview,
  **Then** the preview uses the **same card component** as the live site and shows the business name, description, image (with alt text), call-to-action, and "Sponsored" label.
- **Given** the sponsor has not approved the preview,
  **When** the placement start date arrives,
  **Then** the card does **not** go live.
- Tasks: ☐ sponsor submission ☐ preview view ☐ approval gate on go-live

### US-07 Placement date window
- **Given** an approved placement with an end date of Dec 31,
  **When** a visitor loads a page at or after **Jan 1 00:00 America/Los_Angeles**,
  **Then** the sponsor card is not shown.
- **Given** a start date in the future,
  **When** a visitor loads a page before **00:00 America/Los_Angeles** on that date,
  **Then** the card is not shown.
- Tests use a fixed clock, so they are not affected by when they run.

### US-10 Sponsor claim checklist and disclosure
- **Given** sponsor copy containing a flagged term, matched case-insensitively: `best`, `#1`, `top-rated`, `licensed`, `certified`, `insured`, `guaranteed`, `free`, or a price/discount (a `$` followed by a digit, or a number followed by `%`),
  **When** a reviewer opens it,
  **Then** each match is listed and must be marked `verified` (with a link to the proof) or `removed` before approval is enabled.
- **Given** any published sponsor card, on any page and at any viewport width,
  **When** it renders,
  **Then** a "Sponsored" label is visible at the top of the card (not hidden or truncated), meets WCAG AA contrast (4.5:1), and the card is an `<article>` with `aria-label="Sponsored: <business name>"`.
- Tasks: ☐ term matcher + tests ☐ reviewer checklist UI ☐ disclosure markup + contrast check

### US-11 Accessible cards
- **Given** a listing page,
  **When** a keyboard-only user tabs through it,
  **Then** every card link and button is reachable with a visible `focus-visible` ring, in logical order.
- **Given** a listing or sponsor card,
  **When** inspected,
  **Then** it has a heading for the title, a descriptive accessible link name (not "Read more"), and alt text on every image.
- **Given** VoiceOver on macOS or iOS,
  **When** a tester moves through the cards,
  **Then** title, price, status, and the "Sponsored" label are announced in a sensible order (results recorded in `EVIDENCE.md`).
- **Given** the page is zoomed to 200% on a 375 px-wide viewport,
  **When** viewed,
  **Then** no content is cut off and there is no horizontal scrolling.
- **Given** the deployed page,
  **When** Lighthouse accessibility runs,
  **Then** the score is ≥ 95 (a supporting check, not proof on its own).
- Tasks: ☐ keyboard pass ☐ semantics/alt text ☐ VoiceOver pass ☐ zoom/mobile pass ☐ Lighthouse
