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
| Google AI Studio (TODO: model) | Prompt above | TODO: which variants became drafts | TODO: anything invented / over 120 chars | `npm run copy:import` flags + human review | TODO |
| ChatGPT | "Flag any unverifiable, discriminatory, urgency, or guarantee language in these three blurbs. Quote the exact words." + the 3 variants | TODO | TODO | Compared each flag to `lintCopy` output and the brief | TODO |
| Gemini | "Check each blurb against these source facts. List any word or claim not supported by a fact ID." + facts + variants | TODO | TODO | Matched against each variant's fact trace | TODO |
| Claude | "Build the Lab 7 media pipeline and copy approval workflow on my repo" | Pipeline scripts, Zod contract, lint rules, tests, docs scaffold | Did not write any promotional copy. All blurbs must come from AI Studio + human review | 26/26 tests, lint, build, page-weight measurement re-run locally | TODO |
