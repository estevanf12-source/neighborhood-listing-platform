# AI Provenance Log — Lab 4

Rules: no secrets, no names, no contact details, no private data in any prompt. Only de-identified,
**simulated** notes were shared with AI tools. Paste outputs as short excerpts; summarize the rest.

| Field | Meaning |
|-------|---------|
| Prompt | Exact prompt text |
| Useful output | What we kept (short excerpt or summary) |
| Rejected output | What we threw away and why |
| Verification | How a human checked it |
| Commit | SHA where the result landed |

---

## Entry 1 — Claude (Anthropic): package drafting

- **Tool / date:** Claude, Dec 5, 2026
- **Prompt:** Pasted the Lab 4 assignment text and asked for a repo-ready discovery package.
- **Useful output:** First drafts of files 01–11, this log template, and `scripts/setup-project-board.sh`.
- **Rejected / edited:** _Record anything the team changed or removed._
- **Verification:** _Team read each file; confirmed every story traces to a note ID in `11`; confirmed `05` has no identifying data._
- **Commit:** `________`

## Entry 2 — ChatGPT: discovery questions

- **Tool / date:** ChatGPT, Dec 5, 2026
- **Prompt:** 15 neutral, open-ended questions for two stakeholder groups (property professionals, local sponsors) covering workflow, audience, content approval, success measures, accessibility; no personal, financial, location or client data; labeled by topic.
- **Useful output (kept or merged into `03-interview-guide.md`):**
  - CG-1 "walk me through the process you currently use to create and publish property listings" → merged into **Q2**
  - CG-7 / CG-8 how content "is reviewed before it becomes publicly available" → merged into **Q4**
  - CG-2 "tools or systems" → kept as the **Q2 probe**
  - CG-4 primary audience → merged into **Q5**
  - Advice to interview the groups separately and use "walk me through an example" follow-ups → adopted
- **Rejected output (with reason):**
  - CG-5 audiences "hoping to reach through a neighborhood-based website": assumes they want our product (leading)
  - CG-9 who "should" review: assumes a review step is needed; Q4 asks what happens today
  - CG-10, 11, 12: ask them to judge a website they have never used (hypothetical); replaced by Q6
  - CG-13, 14, 15: ask stakeholders to design the UX for other people (speculative); replaced by Q7
  - Three-category deliverable tip: not adopted; we trace by theme and note ID (`06`, `11`)
- **Verification:** Compared all 15 with our 8-question guide. None asked for personal, financial or client data. Eight were cut (CG-5, 9, 10–15). Sent to Gemini for an independent check (Entry 3).
- **Commit:** `a57b7f3`

## Entry 3 — Gemini: leading / privacy-invasive question check

- **Tool / date:** Gemini, Dec 5, 2026
- **Prompt:** Flag leading, third-party, unnecessary personal/financial/location, or unreliable hypothetical questions; one-sentence reason plus neutral rewrite, or "OK". Run 1 reviewed only ChatGPT's 15 (our guide was not pasted); Run 2 covered our final 8.
- **Run 1 result:** 7 OK, 8 flagged (CG-5, 9, 10, 11, 12 hypothetical; CG-13, 14, 15 hypothetical or third-party).
- **Useful output:**
  - Gemini's 8 flags match the 8 questions we rejected in Entry 2 exactly, so two independent reviews agree.
  - Its rewrite for CG-14 (whether the team follows accessibility guidelines) was **adopted** in the Q7 probe.
  - Its rewrites for CG-10 and CG-12 (how they measure and track *today*) confirm the Q6 wording.
- **Rejected output:**
  - Rewrite for CG-11 ("worth the cost"): moves toward spending/ROI, which we deliberately avoid.
  - Rewrite for CG-13 (tasks the interviewee does on mobile): our goal is how their audience views content.
- **Run 2 (our final 8):** 7 OK, 1 flagged. Q7 was flagged as leading (it named "larger text or screen readers") and as asking the interviewee to generalize about third parties. **Accepted:** removed the example answers; Q7 now asks what they know and how they know it. **Partly rejected:** Gemini's rewrite asked two questions in one, so the guidelines part became the Q7 probe. Old Q7 was added to the removed-questions table. The simulated notes (N1-07) came from the old wording; no real interview was held, so no real data is affected.
- **Verification:** Gemini's flags were compared with the Entry 2 rejection list (8/8 match), and the final guide was re-read for financial or personal data.
- **Commit:** `a57b7f3`

## Entry 4 — Google AI Studio: notes to themes

- **Tool / date:** Google AI Studio, Dec 5, 2026
- **Prompt:** Lab prompt pattern plus rules: cite a note ID for every theme and requirement, drop any claim without one, and treat the notes as simulated. The 16 de-identified simulated notes (N1-01 to N2-08) were pasted inline.
- **First attempt:** The notes were accidentally left as a placeholder. AI Studio **refused to generate themes without the source notes** instead of inventing data. Re-run with the notes inline.
- **Useful output:** 5 themes, 14 candidate requirements, 5 inferences labeled "INFERENCE:", 9 confirmation questions. Themes match ours in `06` (approval T1, freshness T2, local reach T3, outcomes/privacy T4, ad separation T5, mobile/accessibility T6, double entry T7).
- **Line-by-line comparison of candidate requirements:**

  | # | AI candidate requirement (summary) | Cited | Supported by cited note? | Action |
  |---|-----------------------------------|-------|--------------------------|--------|
  | 1 | Import listing data from the MLS | N1-01, N1-02 | **No.** N1-01 is about photos/writing; N1-02 states the pain, not an import | Removed; already US-12 ASSUMPTION; added to U-06 |
  | 2 | Price/status updates show quickly | N1-03 | Yes | Kept (US-02) |
  | 3 | Focus authoring on photos and descriptions | N1-01 | Yes | Kept as context |
  | 4 | Broker approves listing copy | N1-04 | Yes | Kept (US-03) |
  | 5 | Low-effort self-service ad setup | N2-01 | **No.** Unlabeled inference | Removed; added to U-06 |
  | 6 | Sponsor preview + approval | N2-02, N2-04 | Yes | Kept (US-06) |
  | 7 | Guidance on allowed claims | N2-05 | Yes | Kept (US-10) |
  | 8 | Neighborhood / school-area targeting | N1-05 | Yes | Kept (US-05) |
  | 9 | Sponsor radius of a few miles | N2-03 | Yes | Kept (US-09; radius vs ZIP is U-03) |
  | 10 | Auto-expire ads on end date | N2-07 | Yes | Kept (US-07) |
  | 11 | Report neighborhood/school-area reach | N1-05 | **No.** N1-05 says they are unsure how to measure reach; also implies collecting visitor location | Removed; added to U-06 |
  | 12 | Inquiry and showing counts | N1-06 | Yes | Kept (US-04) |
  | 13 | Aggregate call/visit counts, no customer data | N2-06, N2-08 | Yes | Kept (US-08) |
  | 14 | Mobile-first, usable under zoom | N1-07 | Mostly ("low-vision users" generalizes one client) | Kept (US-11) |
  | 15 | Sponsor ads labeled, not endorsements | N1-08 | Yes | Kept (US-10) |

- **Rejected output:** Rows 1, 5, 11 (unsupported by the cited note). Confirmation question about "which MLS data sources must be supported" assumes an MLS integration; reworded as U-05/U-06.
- **Adopted from its questions:** inquiry tracking on-platform vs external tools (new U-07); exact local-time cutoff and expiry reminders for placements (new U-08); broker re-approval scope (confirms existing U-01).
- **Verification:** Each requirement was checked against the exact note text in `05`: 11 supported, 1 partly, 3 unsupported (all removed). All 5 inferences were labeled.
- **Commit:** (this commit; see `git log`)

## Entry 5 — ChatGPT + Gemini: backlog critique

- **Tool / date:** ChatGPT and Gemini, Dec 5, 2026
- **Prompt:** Critique the user stories and Given/When/Then criteria for a 2-week, 4-person Next.js + Supabase MVP: untestable criteria, oversized stories, missing accessibility or "Sponsored" disclosure. No invented stakeholder needs; label new stories "SUGGESTION". Under 400 words.
- **Provenance note:** The first paste missed the stories in both tools. ChatGPT then read `08-user-stories.md` directly from the public `feature/lab4-discovery` branch on GitHub; Gemini received the file contents by paste.
- **Accepted (both tools agreed):** US-02 had an unresolved "labeled or hidden" rule, now a "Sold" badge. US-06 "exactly as it will render" was subjective, now named fields from the same component. US-10 flagged terms were undefined, now an exact term list plus a price pattern and proof link. US-11 lacked real screen-reader checks, now headings, link names, alt text and a VoiceOver pass.
- **Accepted (ChatGPT):** rejection reason must be non-empty (US-03); disclosure must show on every page and viewport (US-10).
- **Accepted (Gemini):** America/Los_Angeles time rule for placement dates (US-07; partly answers U-08); focus moves to the first invalid field (US-01); `aria-live` result count (US-05); "Sponsored" label contrast and `<article aria-label="Sponsored: …">` grouping (US-10). Gemini's draft → in_review gap was added as a criterion inside US-01 instead of a new story, because it is a workflow gap rather than a stakeholder need.
- **Partly rejected:** Both tools suggested splitting US-01, 03, 06 (and ChatGPT 10, 11) into separate stories. We kept one story each with a task checklist, so the 2-week backlog does not double. RLS stays inside US-03 because approval without authorization is not secure.
- **Rejected:** ChatGPT's request to specify a viewport (already 375 px at 200%); Gemini's uncited "30–40%" figure for Lighthouse coverage, which was not copied into the docs.
- **Confirmed:** Both tools' recommended MVP (US-01, 03, 05, 06, 07, 10, 11) matches `10-mvp-plan.md`.
- **Verification:** Each accepted point was checked against the original criteria before editing. The revised criteria in `08` were re-read for testability (every Then is observable). No new stakeholder needs were added.
- **Commit:** (this commit; see `git log`)
