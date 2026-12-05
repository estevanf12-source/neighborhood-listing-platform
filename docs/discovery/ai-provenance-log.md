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

- **Prompt:**
  > We are students building a class-project neighborhood property listing site with local sponsor
  > cards. Our two stakeholder groups are property professionals and local sponsors. Suggest 15
  > open-ended discovery interview questions covering workflow, audience, content approval,
  > success measures, and accessibility. Do not ask for personal, financial, or client information.
- **Useful output:** _paste 2–3 questions you kept_
- **Rejected output:** _paste any you cut + reason_
- **Verification:** _compared against `03-interview-guide.md`_
- **Commit:** `________`

## Entry 3 — Gemini: leading / privacy-invasive question check

- **Prompt:**
  > Review these interview questions. Flag any that are leading, assume an answer, ask about third
  > parties, or collect personal, financial, or location data we don't need. Explain each flag in
  > one sentence. [paste the ChatGPT list + the 8 draft questions]
- **Useful output:** _flags you agreed with_
- **Rejected output:** _flags you disagreed with + why_
- **Verification:** _final 8 questions re-checked against flags; removed questions table in `03` updated_
- **Commit:** `________`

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
