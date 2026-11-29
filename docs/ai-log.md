# AI Log

| Tool    | Prompt | Output Used | Output Rejected | Verification | Commit |
|---------|--------|--------------|------------------|---------------|--------|
| ChatGPT | "In plain language, explain Next.js, TypeScript, Tailwind CSS, and the App Router..." | Structural framing of Next.js; concise "why" summary | N/A (informational, not code) | Manually compared to Gemini's response | — |
| Gemini  | Same prompt | Performance framing of Next.js; 4-point "why" breakdown incl. scalability | N/A (informational, not code) | Manually compared to ChatGPT's response | — |
| Gemini (AI Studio - App Shell Architect) | "I need to build the initial app shell for a Next.js project called neighborhood-listing-platform..." | Terminal commands (create-next-app flags) and file/folder plan with accessibility notes | Initial attempt used "my-app" as target dir instead of current directory; corrected manually | Ran commands locally, confirmed dev server started and page rendered | — |

## Lab 7 — Media Pipeline and AI-Assisted Marketing Copy

<a id="lab-7-ai-studio-run-1"></a>
**Prompt used in AI Studio (temperature 0.2, structured output off):**

```text
Using only the approved facts below, create three sponsor blurbs under 120 characters.
Do not add superlatives, guarantees, urgency, demographic targeting, or facts not supplied.
Return a fact-to-phrase trace for each variant.

Approved facts:
F1 business name: El Sereno Coffee Co.
F2 approved offer: 10% off any drink
F3 offer condition: Show code NEIGHBOR10 at the register
F4 address: 4821 Alhambra Ave, Los Angeles, CA 90032
F5 offer start date: 2026-12-01
F6 offer end date: 2026-12-31
F7 url: https://elserenocoffee.example
Prohibited wording: best, #1, guarantee, free, hurry, limited time, today only, families, students (full list in content/sponsor-brief.json)

Return JSON: {"variants":[{"text":"...","trace":[{"phrase":"...","factId":"F1"}]}]}
```

| Tool | Prompt | Output Used | Output Rejected | Verification | Commit |
|---|---|---|---|---|---|
| Google AI Studio (Gemini 2.5 Flash, temp 0.2) | Prompt above | All 3 variants imported as drafts (104, 109, 119 chars); v1 approved | v2 and v3 rejected in review (no offer dates); nothing invented, none over 120 chars | `npm run copy:import` showed 0 automated flags; human review of every sentence | TODO |
| ChatGPT | "Flag any unverifiable, discriminatory, urgency, or guarantee language in these three sponsor blurbs. Quote the exact words..." + the 3 variants | v1 had no flags; flags on v2 (.example URL unverifiable) and v3 (address not independently verified) supported rejecting them | None | Checked each flag against the brief: URL and address are intentional fictional facts F7/F4. Screenshot: docs/evidence/lab7-chatgpt-check.png | TODO |
| Gemini | "Check each blurb against these source facts. For every word or claim, give the fact ID..." + facts + variants | All 3 blurbs fully traced to fact IDs (F1-F7); no unsupported claims | None | Matched each item to the trace arrays in content/ai-raw/2026-11-28-ai-studio-run1.json. Screenshot: docs/evidence/lab7-gemini-check.png | TODO |
| Claude | "Build the Lab 7 media pipeline and copy approval workflow on my repo" | Pipeline scripts, Zod contract, lint rules, tests, docs scaffold | Did not write any promotional copy. All blurbs must come from AI Studio + human review | 26/26 tests, lint, build, page-weight measurement re-run locally | TODO |
