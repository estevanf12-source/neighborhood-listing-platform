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

## Entry 4 — Google AI Studio: notes → themes

- **Prompt (lab pattern):**
  > Convert these de-identified interview notes into themes, uncertainties, and candidate
  > requirements. Quote no more than necessary. Mark every inference as an inference and list
  > questions that require stakeholder confirmation. Cite the note ID (e.g. N1-04) for every theme.
  > [paste `05-simulated-interview-notes.md` tables only]
- **Useful output:** _themes that matched `06`_
- **Rejected output:** _any claim without a note ID = invented; list it here AND in `06` as U-06_
- **Verification:** line-by-line comparison:

  | AI theme/claim | Note IDs cited | Found in notes? | Action |
  |----------------|----------------|-----------------|--------|
  | | | | |

- **Commit:** `________`

## Entry 5 — ChatGPT + Gemini: backlog critique

- **Prompt (send to both):**
  > Critique these user stories and Given/When/Then acceptance criteria for a student MVP. Point out
  > criteria that are untestable, stories that are too large, and anything missing for accessibility
  > or advertising disclosure. Do not invent stakeholder needs. [paste `08-user-stories.md`]
- **Useful output (ChatGPT):** _…_
- **Useful output (Gemini):** _…_
- **Rejected output:** _…_
- **Verification:** _changes made to `08` and why_
- **Commit:** `________`
