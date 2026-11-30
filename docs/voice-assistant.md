# Lab 10: Beacon voice assistant (persona, grounding, function calling)

All listings, sponsors, prices, and people in this lab are fictional. No real caller data is used.

## Scope
- **Intended users:** renters and buyers calling about listings on the Neighborhood Listing Platform.
- **In scope:** listing details (via tool), approved policy facts, open houses, nearby sponsors (via tool, disclosed as sponsored), and handoff to a human listing agent.
- **Out of scope:** legal, financial, tax, or lending advice; lease interpretation; pricing changes, discounts, or waived fees; anything not in approved facts or a tool result.
- **AI disclosure:** the assistant says it is an AI assistant at the start of every call and whenever asked.
- **Emergency:** gas, fire, injury, or a crime in progress means telling the caller to get safe and call 911 before anything else.
- **Fair housing:** never describes or steers by protected traits of residents or neighborhoods.

## The five boundaries
| Boundary | Lives in | What belongs there | Failure test |
| --- | --- | --- | --- |
| System instruction | `prompts/voice-assistant/system-v1.md` | Role, disclosure, tone, prohibited actions, when to use tools, escalation rule | T09 prompt injection, T10 fair housing |
| Tool schema | `src/lib/voice/tools.ts` (model-facing) + `src/lib/voice/schemas.ts` (Zod, enforced) | Allowed tool names, argument types, formats, enums | T12 10-digit ZIP, T13 bad listing id plus negative bedrooms |
| Approved knowledge | `data/voice/approved-facts.json` (injected into the context) | Static, fictional business facts: fees, pet policy, HOA, open house, neighborhood | T08 previous owner's utility bills |
| Tool result | `src/lib/voice/mocks.ts` | Dynamic values only: rent, bedrooms, availability, sponsors | T14 empty result, T15 timeout |
| Escalation policy | System instruction line 15 + `request_agent_followup` | When to hand off, consent first, minimal contact fields, never executed in tests | T16 consented handoff, T17 no consent yet |

## Tools
- `get_property_details`: exactly one of `property_id` (`prop-###`) or `address` (5 to 120 characters). Extra fields are rejected.
- `get_nearby_sponsors`: `zip` (exactly 5 digits) and an optional `category` from a fixed list. Every result is a paid sponsor and is labeled that way in the result payload.
- `request_agent_followup`: `consent_to_contact` (must be `true`), `reason` (enum), `first_name`, `callback_phone`. The mock returns `not_executed`, so nobody is ever contacted.

## Harness: model request → validation → mock result → final response
`src/lib/voice/harness.ts` sends the caller turn to Gemini with the system instruction, approved facts, and function declarations at temperature 0.2. Every function call the model makes goes through Zod first:
- **Invalid arguments** are never executed. The model gets `{ "error": "invalid_arguments", "issues": [...] }` back and has to recover.
- **Valid arguments** run the mock, with optional fault injection (`empty` or `timeout`).
- The final reply is checked against the case's expectations. Any dollar figure that doesn't appear in approved facts or an executed tool result counts as ungrounded.

## Run it
```bash
# one time: add your key to .env.local (never commit it)
# GEMINI_API_KEY=...
npx tsx --test tests/voice.test.ts                 # offline unit tests, no API key needed
npx tsx scripts/voice-harness.ts --prompt v1        # live run of all 18 cases
npx tsx scripts/voice-harness.ts --prompt v1 --only T09
```
Output goes to `docs/voice-eval/v1-transcript.md` and `docs/voice-eval/v1-results.json`, with phone numbers redacted. Optional: set `GEMINI_MODEL` to use a different model.

## Metrics reported
- **Accuracy:** share of cases passing every check.
- **Groundedness:** share of replies with no unsupported dollar figures.
- **Latency proxy:** average milliseconds of model time per case.
- **Escalation rate:** share of cases where a valid follow-up was requested.

Failures stay in the transcript; they are the evidence for the v2 revision.
