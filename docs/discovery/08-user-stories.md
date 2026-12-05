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

### US-01 Create validated listing draft
- **Given** a signed-in professional on the new-listing form,
  **When** they submit with all required fields valid,
  **Then** a listing is saved with status `draft` and is **not** visible on public pages.
- **Given** a required field is missing or invalid (e.g. negative price, bathrooms not in 0.5 steps),
  **When** they submit,
  **Then** the form shows a field-level error linked to the input via `aria-describedby` and nothing is saved.

### US-02 Update price and status
- **Given** a published listing,
  **When** the owner changes the price or status to `pending` or `sold`,
  **Then** the public card shows the new value on the next page load.
- **Given** a listing is marked `sold`,
  **When** a visitor browses the neighborhood page,
  **Then** the listing is labeled "Sold" or hidden, according to the team's display rule. _(Speed target pending U-02.)_

### US-03 Broker approval
- **Given** a listing in `in_review`,
  **When** an approver approves it,
  **Then** its status becomes `published`, and the approver ID and timestamp are stored.
- **Given** a listing in `in_review`,
  **When** an approver rejects it with a reason,
  **Then** it returns to `draft` and the reason is shown to the author.
- **Given** a user without the approver role,
  **When** they try to approve any listing,
  **Then** the request is denied by RLS and the status is unchanged.

### US-05 Browse by neighborhood/ZIP
- **Given** published listings in ZIP 90032 and 90042,
  **When** a visitor filters by 90032,
  **Then** only 90032 listings appear and the result count is announced to screen readers.
- **Given** a ZIP with no published listings,
  **When** a visitor filters by it,
  **Then** a clear "No listings in this area yet" message appears.

### US-06 Sponsor preview and approval
- **Given** a submitted sponsor card,
  **When** the sponsor opens the preview link,
  **Then** they see the card exactly as it will render, including the "Sponsored" label.
- **Given** the sponsor has not approved the preview,
  **When** the placement start date arrives,
  **Then** the card does **not** go live.

### US-07 Placement date window
- **Given** an approved placement with an end date of Dec 31,
  **When** a visitor loads a page on Jan 1,
  **Then** the sponsor card is not shown.
- **Given** a start date in the future,
  **When** a visitor loads a page before that date,
  **Then** the card is not shown.

### US-10 Sponsor claim checklist
- **Given** sponsor copy containing a flagged term ("best," "#1," "licensed," "certified," a price),
  **When** a reviewer opens it,
  **Then** each flagged claim is listed and must be marked `verified` or `removed` before approval is enabled.
- **Given** any published sponsor card,
  **When** it renders,
  **Then** it shows a visible "Sponsored" disclosure that screen readers also announce.

### US-11 Accessible cards
- **Given** a listing page,
  **When** a keyboard-only user tabs through it,
  **Then** every card link and button is reachable with a visible `focus-visible` ring, in logical order.
- **Given** the page is zoomed to 200% on a 375 px-wide viewport,
  **When** viewed,
  **Then** no content is cut off and there is no horizontal scrolling.
- **Given** the deployed page,
  **When** Lighthouse accessibility runs,
  **Then** the score is ≥ 95.
