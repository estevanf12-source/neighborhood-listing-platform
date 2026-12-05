# Sponsor Selection Policy and Decision Note

Branch: `feature/sponsor-selector` (based on `feature/sponsor-selection`).
All sponsors, properties, and coordinates are fictional.

## 1. What the selector may use (and what it may not)

**Inputs are page context only:** the property id, the placement, the listing's ZIP and
coordinates, and today's date (America/Los_Angeles).

**Never used:** anything about the visitor. That means no user id, IP address, device, location,
age, family status, race, religion, disability, income, browsing history, or any other trait. This
is enforced in code, not just in policy: `SelectionContextSchema` in `src/lib/sponsors/select.ts`
is `.strict()`, so passing a field such as `visitorAge` or `ip` throws (test: *no profiling*).
Sponsors are matched to **places**, never to **people**, so the selector cannot steer housing
ads by protected traits.

## 2. Eligibility rules (applied in this order)

| # | Rule | Where it is enforced | Reject reason |
|---|------|----------------------|---------------|
| 1 | Campaign is `APPROVED` (not `PENDING`, `REJECTED`, `PAUSED`) | SQL + `evaluate()` | `not_approved` |
| 2 | Campaign is booked for this placement | SQL + `evaluate()` | `wrong_placement` |
| 3 | Today is between `start_date` and `end_date`, **inclusive** | SQL + `evaluate()` | `not_started`, `expired`, `bad_date_range` |
| 4 | Stored destination URL still passes `SponsorDestinationUrl` | `evaluate()` | `unsafe_destination` |
| 5 | Listing ZIP is in `service_zips` (**exact**), or the sponsor is within 5 miles (**nearby**) | SQL pre-filter + `evaluate()` | `outside_area` |

The SQL function `get_sponsor_candidates()` pre-filters rules 1–3 and a coarse bounding box for
rule 5. The pure TypeScript function `selectSponsor(context, candidates)` re-checks every rule
and makes the final choice, so it can be unit-tested without a database. Every candidate gets a
`Decision` with its reason, which makes each outcome explainable.

## 3. Deterministic tie-break, and why

1. **Match type:** exact ZIP before nearby. Local relevance beats spend.
2. **Tier:** PLATINUM > GOLD > SILVER (the paid priority).
3. **Stable rotation key:** `fnv1a(propertyId | placement | today | sponsorId)`, lowest first.
4. **Sponsor id:** a final lexical guard so the order is always total.

**Why a hash rotation instead of "fewest impressions"?** The earlier SQL selector
(`get_active_sponsor`) rotated by `impressions asc`. That value changes every time an ad is shown,
so the same test could return a different sponsor on the next run, and the outcome depended on
traffic nobody could see. The hash is stateless:

- **Same page, same day → same sponsor**, regardless of input order (test: *tie … any input order*).
- **Different properties or days → exposure spreads** across tied sponsors (test: *stable rotation spreads exposure*).
- No clock and no randomness inside the function. The day is passed in, which is what the lab's
  troubleshooting step asks for ("inject the clock and random source").

## 4. Fallback, disclosure, and safe redirect

- **House message:** when no sponsor is eligible, `SponsorSlot` shows our own message, labeled
  "From Neighborhood Listing Platform", so it is never presented as an ad.
- **Disclosure:** every sponsor placement renders `SponsorCard`, which shows "Sponsored Partner ·
  Paid placement" visibly above the business name. The link's accessible name starts with
  "Sponsored:" and uses `rel="sponsored noopener noreferrer"` (tests: `a11y`, `sponsorSlot`).
- **Click redirect:** `GET /api/sponsors/click?sid=…&placement=…&page=…&zip=…` looks up the
  **approved, live** sponsor record and redirects to the URL **stored on that record**, after
  validating it again. Any `url=` or `destination=` in the request is ignored, so the route
  cannot be used as an open redirect. Unknown, unapproved, expired, or unsafe-URL sponsors get a
  404 and nothing is logged. The redirect sends `Referrer-Policy: no-referrer`.

## 5. Telemetry restraint

`sponsor_events` stores only: event type (impression or click), sponsor id, placement, page kind
(listing or neighborhood), the **listing's** ZIP, and a timestamp. There are no IP, user-agent,
user-id, session, or cookie columns. The impression body schema is strict, so extra fields get a
400 and are never stored (test: *extra identifying fields are rejected*). The browser beacon sends
with `credentials: "omit"`. Event rows are insert-only for the public role; it cannot read them back.

## 6. Data exposure

`internal_notes` (admin-only) was added, and public read access is now **column-level**: anon and
authenticated can select only the public columns, and the functions return only those columns
(SQL check 6: *anon cannot read internal_notes → permission denied*).

**Bug fixed during review:** the original RLS policy checked `current_date`, which is UTC on
Supabase. From 4 pm to midnight Pacific that is already the next day, so a campaign would
disappear early on its last evening. The policy and both functions now use the
America/Los_Angeles date.

## 7. Query performance (explain plan)

Run as `anon` on the project's Supabase database (Dec 5, 2026), with the test fixture loaded
(`supabase/tests/sponsor_selector.sql`):

```
Seq Scan on sponsor_campaigns s (actual rows=5 loops=1)
  Filter: (status = 'APPROVED') AND (today_LA between start_date and end_date)
          AND ('listing_sidebar' = ANY (placements)) AND ('90032' = ANY (service_zips))
  Rows Removed by Filter: 6
```

The table holds 11 rows, so Postgres reads its single data page directly instead of using
`sponsor_campaigns_live_idx` or the GIN index on `service_zips`. (On a local Postgres 16 test
copy, the planner picked the `(status, start_date, end_date)` index instead. Both plans are
cheap at this size.) **No new index was added:** placement and ZIP filter only a handful of live
rows, and the existing indexes already cover the large-table case. Revisit if live campaigns
grow into the thousands.

## 8. ZIP proximity limitations

- "Nearby" uses straight-line (haversine) miles between the listing's and the sponsor's stored
  coordinates. It is not drive time, and it ignores freeways and hills.
- Coordinates come from approved records only (fictional here). Nothing is geocoded from visitors.
- ZIP codes are mail routes, not neighborhoods. A sponsor that wants a whole neighborhood lists
  each ZIP explicitly.
- If a listing has no coordinates, only exact-ZIP matching works (test: *missing coordinates*).

## 9. Test evidence

| Suite | Command | Result |
|-------|---------|--------|
| Selection logic | `npx tsx --test tests/selectSponsor.test.ts` | 18/18 pass (5 added from AI review) |
| Click + impression routes | `npx tsx --test tests/sponsorEvents.test.ts` | 8/8 pass |
| Disclosure UI | `npx tsx --test tests/sponsorSlot.test.tsx tests/a11y.test.tsx` | 3/3 pass |
| URL validation | `npx tsx --test tests/sponsorUrl.test.ts` | 3/3 pass (`.local` / `.internal` added) |
| SQL rules, RLS, grants, explain | `supabase/tests/sponsor_selector.sql` (rolls back) | 8/8 PASS → `docs/evidence/sponsor-selector-sql.txt` |
| Three-property demo | `npx tsx scripts/demo-sponsors.ts` | identical on every run → `docs/evidence/sponsor-demo.txt` |

Required lab cases: exact ZIP ✓, nearby ✓, inactive ✓, expired ✓, tie ✓, no match ✓.

## 10. AI provenance log

| # | Tool | Prompt | Useful output | Rejected output | Verification | Commit |
|---|------|--------|---------------|-----------------|--------------|--------|
| 1 | Claude | Lab assignment text plus the existing `feature/sponsor-selection` code | Selector, routes, migration, tests, demo, this note. Also found the UTC-vs-Pacific RLS date bug | _record any changes you made_ | All test suites run; migration and SQL checks run on Postgres 16 | _fill in_ |
| 2 | ChatGPT | Adversarial prompt below, with the rules and `evaluate()` / `selectSponsor()` code inline | 15 cases. **Two real bugs, both reproduced before fixing:** (a) the date regex accepted impossible dates like `2026-02-30`; (b) duplicate ids let `selectSponsor()` judge one copy eligible but return another, and the repro returned a **PENDING** sponsor. Fixed with `isRealDate()` and a `duplicate_id` rejection. Its "unsure" URL row led to blocking `.local` / `.internal` hosts. Tests AI-1 to AI-5 added (calendar dates, duplicate ids, far exact ZIP, inclusive radius boundary, empty `serviceZips`). | "Use Vitest": the repo already standardizes on `node:test` via tsx. Pole and date-line cases: haversine handles them, so they were not added. Distance exactly 5.00 mi: tested as an identical point with radius 0 instead, since an exact 5-mile coordinate pair is not practical. | Repro script showed both bugs before the fix and the correct result after; 32/32 tests pass; demo output unchanged | _fill in_ |
| 3 | Gemini | Same adversarial prompt | _edge cases kept → test names_ | _cases rejected + why_ | _re-run tests_ | _fill in_ |

**Adversarial prompt (lab pattern):**

> Act as an adversarial tester for this contextual sponsor-selection function. Generate boundary
> cases involving dates, ZIP codes, empty data, ties, unapproved records, and unsafe URLs. Do not
> propose user profiling. For each case give the input, the expected result, and which rule it
> tests. [paste `src/lib/sponsors/select.ts` and the rules table from section 2]
