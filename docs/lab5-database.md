# Lab 5 — PostgreSQL, Supabase, CRUD, and Row-Level Security

**Team B — Beacon** · Estevan Figueroa + Vanessa Palomera · Branch `feature/database`

> Fill in every `TODO` before submitting. Anything marked *verify* must be re-run in **your** Supabase dev project and screenshotted. Don't copy results across.

## 1. Entity relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1 (cascade)"
  PROFILES ||--o{ PROPERTIES : "owns (cascade)"
  PROFILES ||--o{ SPONSORS : "owns (set null)"
  PROPERTIES ||--o{ PROPERTY_SPONSORS : "cascade"
  SPONSORS ||--o{ PROPERTY_SPONSORS : "cascade"
  PROPERTIES ||--o{ INQUIRIES : "cascade"
  PROFILES ||--o{ INQUIRIES : "sends (set null)"
  PROFILES ||--o{ AUDIT_EVENTS : "actor (set null)"

  PROFILES { uuid id PK "auth.users.id" text display_name text role "member|admin" }
  PROPERTIES { uuid id PK uuid owner_id FK text title text city char2 state text zip bigint price_cents numeric bathrooms text property_type text status "draft|pending|approved|rejected|archived" timestamptz approved_at uuid approved_by FK }
  SPONSORS { uuid id PK uuid owner_id FK text name text category text website_url "https only" text status "draft|pending|active|inactive" }
  PROPERTY_SPONSORS { uuid property_id PK,FK uuid sponsor_id PK,FK text placement }
  INQUIRIES { uuid id PK uuid property_id FK uuid sender_id FK text contact_email text message }
  AUDIT_EVENTS { bigint id PK uuid actor_id FK text action text entity_type uuid entity_id jsonb details }
```

## 2. Files

| File | Purpose |
|---|---|
| `supabase/migrations/20261128120000_lab5_listings_rls.sql` | Versioned schema, grants, RLS, and policies |
| `supabase/seed.sql` | Fictional seed data (4 users, 6 listings, 4 sponsors), safe to re-run |
| `supabase/tests/rls_matrix.sql` | 51-case role test matrix, rolls back every test |
| `src/lib/db/server.ts` | Server-only clients: public (anon), user (JWT), service (bypasses RLS) |
| `src/lib/db/listing-schemas.ts` | Zod contracts, column allow-list, camelCase↔snake_case mapping |
| `src/lib/db/http.ts` | Safe error mapping (generic message to client, error code only in logs) |
| `src/app/api/listings/route.ts` | `GET` approved listings, `POST` create a draft |
| `src/app/api/listings/[id]/route.ts` | `PATCH` your own unapproved listing |
| `src/app/api/admin/listings/[id]/approve/route.ts` | Extension: admin approval + `audit_events` |
| `src/components/ListingsFeed.tsx`, `src/app/listings/page.tsx` | UI with loading, empty, and error states |
| `tests/listing-schemas.test.ts` | 7 validation tests (node:test via tsx) |
| `scripts/check-secrets.sh` | Secret scan of the working tree and full Git history |
| `scripts/get-test-token.ts` | Gets a dev test user's token for the API denial tests |

## 3. Schema review: inspecting the AI Studio DDL by hand (lab step 3)

Paste AI Studio's proposed DDL into `docs/ai-studio-ddl.sql`, then compare it with the migration:

| Check | Final migration | AI Studio draft (TODO) |
|---|---|---|
| Primary keys | uuid `gen_random_uuid()`; composite PK on `property_sponsors` | |
| Foreign keys | all 8 relationships above, each indexed | |
| Nullability | required business fields `not null`; optional `description`, `sqft`, `website_url` | |
| Checks | state `^[A-Z]{2}$`, zip 5 digits, price > 0, baths in 0.5 steps, enums via `check (... in ...)`, https-only URLs, email shape, text lengths | |
| Approval consistency | `approved` ⇔ `approved_at` set; non-approved ⇒ both approval fields null | |
| Timestamps | `created_at` default now(); `updated_at` maintained by trigger | |
| Cascades | owner deleted → their listings and inquiries go (account removal); sponsor owner deleted → sponsor kept (`set null`); approver deleted → history kept (`set null`) | |

**Cascade decision:** deleting an account removes that person's listings. A listing can't exist without an owner, and removing the account should remove its data. Sponsors and audit rows outlive their creator because other listings and the audit trail still point to them.

## 4. Access rules

**Principle:** RLS is on for all 6 tables, and a table with no matching policy denies access. Column grants are a second layer: even with an RLS bug, a client can't write `owner_id` on update, `approved_at`, `approved_by`, or `profiles.role`.

| Table | anon | owner (authenticated) | other user | admin via client JWT | service_role (server) |
|---|---|---|---|---|---|
| properties | read `approved` | read own + approved; insert/update/delete own **draft/pending/rejected** only; can't set `approved` | read approved only | **same as any member** | everything |
| sponsors | read `active` | read own + active; edit own while not active | read active | same as member | everything |
| property_sponsors | read when listing approved **and** sponsor active | link an active sponsor to own unapproved listing | — | same as member | everything |
| inquiries | none | send on approved listings as self; read own sent + those on own listings | none of A's | same as member | everything |
| profiles | none | read/rename self; **can't change role** | none | read own (role check) | everything |
| audit_events | none | none | none | none | everything (server only) |

Admins get no RLS bypass. `/api/admin/listings/:id/approve` verifies the JWT, reads `profiles.role` with the service client, and only then updates the listing and writes `audit_events`.

## 5. RLS test results (lab step 8)

Run `supabase/tests/rls_matrix.sql` in the SQL editor after the migration and seed. Expected: **51/51 PASS**.

- Pre-check in a local PostgreSQL 16 copy of the Supabase roles: 51/51, both on an empty database and on one where an older `profiles` table already existed.
- Mutation check: replacing the owner update policy with a weaker one turned test 15 into **FAIL**, so the matrix catches policy regressions.
- **TODO (*verify*):** screenshot of the 51/51 table from your Supabase project → `docs/evidence/lab5-rls-matrix.png`

## 6. API denials with real test users (lab step 13)

Create two dev users in Supabase → Authentication → Add user (fictional emails). Then:

```bash
export OWNER_A_TOKEN=$(TEST_EMAIL=lab5.a@example.test TEST_PASSWORD='<placeholder>' npx tsx --env-file=.env.local scripts/get-test-token.ts)
export OWNER_B_TOKEN=$(TEST_EMAIL=lab5.b@example.test TEST_PASSWORD='<placeholder>' npx tsx --env-file=.env.local scripts/get-test-token.ts)
BASE=http://localhost:3000

# 1. public read                                   expect 200, approved only
curl -s $BASE/api/listings | head -c 400; echo
# 2. A creates a draft                               expect 201 → copy the id
curl -s -X POST $BASE/api/listings -H "Authorization: Bearer $OWNER_A_TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Lab 5 API test","street":"1 Test Way","city":"Fictionville","state":"CA","zip":"90001","priceCents":50000000,"bedrooms":2,"bathrooms":1.5,"propertyType":"condo"}'
export ID=<paste id>
# 3. B edits A's draft                               expect 404 (RLS hides it)
curl -s -X PATCH $BASE/api/listings/$ID -H "Authorization: Bearer $OWNER_B_TOKEN" -H 'Content-Type: application/json' -d '{"title":"hijacked"}'
# 4. A self-approves                                 expect 400 (Zod) — the DB would also refuse
curl -s -X PATCH $BASE/api/listings/$ID -H "Authorization: Bearer $OWNER_A_TOKEN" -H 'Content-Type: application/json' -d '{"status":"approved"}'
# 5. A spoofs owner                                  expect 400 (strict schema)
curl -s -X POST $BASE/api/listings -H "Authorization: Bearer $OWNER_A_TOKEN" -H 'Content-Type: application/json' -d '{"ownerId":"x"}'
# 6. no token                                        expect 401
curl -s -X POST $BASE/api/listings -d '{}'
# 7. non-admin hits the approve route                 expect 403
curl -s -X POST $BASE/api/admin/listings/$ID/approve -H "Authorization: Bearer $OWNER_A_TOKEN" -H 'Content-Type: application/json' -d '{"decision":"approved"}'
# 8. B reads A's draft straight from PostgREST with the anon key → expect []
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/properties?id=eq.$ID&select=id" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" -H "Authorization: Bearer $OWNER_B_TOKEN"
```

Safe-error check, already run against a production build with an unreachable database: `GET` returned `500 {"error":"Something went wrong. Please try again."}` and the server log held only the error code. Bad query params returned 400 with field-level issues and no internal details.

**TODO (*verify*):** paste your outputs for 1–8 → `docs/evidence/lab5-api-denials.txt` (remove tokens).

## 7. Secret hygiene

- `.env.local` is git-ignored; `.env.example` is tracked with placeholders. If `.gitignore` has `.env*`, add `!.env.example`.
- The service key has no `NEXT_PUBLIC_` prefix. `server.ts` imports `server-only` and refuses to start if a public-prefixed secret name exists.
- The public `GET` uses the **anon** client, so a bug in the route still can't show drafts.
- Before the PR: `bash scripts/check-secrets.sh` → expect `RESULT: PASS`. **TODO:** paste the output into `docs/evidence/lab5-secret-scan.txt`.
- If the scan ever FAILS on history: rotate the key in Supabase **first**, then clean the history.

## 8. Clean-environment rebuild (checklist item 4)

New dev project (or `supabase db reset`) → run the migration → seed → `rls_matrix.sql` → 51/51. **TODO:** screenshot.

## 9. AI collaboration log

Prompt used with **both** tools:

> Review this PostgreSQL schema and RLS plan as a defensive database engineer. Identify privilege escalation, ownership, validation, and cascade risks. Give executable tests, but use placeholders for all credentials.

Attach the migration file only. No `.env` values, no real data.

| Tool | Useful output (kept) | Rejected output (and why) | How we verified it | Commit |
|---|---|---|---|---|
| AI Studio (DDL draft) | TODO | TODO | Section 3 comparison | TODO |
| ChatGPT | TODO | TODO | TODO | TODO |
| Gemini | TODO | TODO | TODO | TODO |
| Claude (implementation help) | Migration, policies, test matrix, routes | — | 51/51 matrix, mutation check, `next build`, 7/7 schema tests | TODO |

## 10. Pair contributions

Driver/navigator switch at the midpoint. Both partners make attributable commits or reviews.

| Partner | First half | Second half | Commits / reviews |
|---|---|---|---|
| Estevan Figueroa | TODO | TODO | TODO |
| Vanessa Palomera | TODO | TODO | TODO |
