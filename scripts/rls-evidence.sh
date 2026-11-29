#!/usr/bin/env bash
# RLS verification evidence for public.properties (Lab 5, feature/database)
# Run from the repo root with the dev server up (npm run dev) and .env.local filled in.
# Needs: OWNER_A_TOKEN, OWNER_B_TOKEN, OWNER_A_ID (see docs/lab5-database.md section 6).
# Output goes to docs/evidence/rls-authorization-evidence.txt. Tokens/keys are never echoed.
set -u
set -a; source .env.local; set +a
: "${OWNER_A_TOKEN:?export OWNER_A_TOKEN first}"; : "${OWNER_B_TOKEN:?export OWNER_B_TOKEN first}"; : "${OWNER_A_ID:?export OWNER_A_ID first}"
BASE=${BASE:-http://localhost:3000}
REST="$NEXT_PUBLIC_SUPABASE_URL/rest/v1"
OUT=docs/evidence/rls-authorization-evidence.txt
mkdir -p docs/evidence; : > "$OUT"
log() { printf '%s\n' "$*" | tee -a "$OUT"; }
run() { log ""; log "### $1"; log "\$ $2"; log "(auth header: $3)"; eval "$4" 2>&1 | tr -d '\r' | sed '/^\(date\|server\|cf-\|sb-\|x-\|strict-transport\|alt-svc\|vary\|set-cookie\|content-profile\|via\|access-control\)/Id' | tee -a "$OUT"; }

# Setup: Owner A creates a draft (this one is allowed).
ID=$(curl -s -X POST "$BASE/api/listings" -H "Authorization: Bearer $OWNER_A_TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"RLS evidence draft","street":"1 Test Way","city":"Fictionville","state":"CA","zip":"90001","priceCents":50000000,"bedrooms":2,"bathrooms":1.5,"propertyType":"condo"}' \
  | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
log "Setup: Owner A draft id = $ID  (status draft, not public)"

BODY='{"owner_id":"'"$OWNER_A_ID"'","title":"Spoofed listing","street":"5 Test Ave","city":"Fictionville","state":"CA","zip":"90001","price_cents":50000000,"bedrooms":2,"bathrooms":1,"property_type":"condo"}'

# ---------- Anonymous ----------
run "ANON-1 INSERT via PostgREST" \
  "curl -i -X POST \$REST/properties -H 'apikey: <anon key>' -H 'Content-Type: application/json' -d '<listing json>'" \
  "NONE (apikey only -> role anon)" \
  "curl -s -i -X POST '$REST/properties' -H 'apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY' -H 'Content-Type: application/json' -d '$BODY'"
run "ANON-2 SELECT Owner A's draft via PostgREST" \
  "curl -i \"\$REST/properties?id=eq.$ID&select=id,status\" -H 'apikey: <anon key>'" \
  "NONE (role anon)" \
  "curl -s -i '$REST/properties?id=eq.$ID&select=id,status' -H 'apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY'"
run "ANON-3 POST /api/listings with no token" \
  "curl -i -X POST \$BASE/api/listings -H 'Content-Type: application/json' -d '{}'" \
  "NONE" \
  "curl -s -i -X POST '$BASE/api/listings' -H 'Content-Type: application/json' -d '{}'"

# ---------- Other authenticated user (Owner B) ----------
run "OTHER-1 PATCH Owner A's draft via PostgREST" \
  "curl -i -X PATCH \"\$REST/properties?id=eq.$ID\" -H 'apikey: <anon key>' -H 'Authorization: Bearer <OWNER_B JWT>' -H 'Prefer: return=representation' -d '{\"title\":\"hijacked\"}'" \
  "Bearer <Owner B JWT> (role authenticated, sub = B)" \
  "curl -s -i -X PATCH '$REST/properties?id=eq.$ID' -H 'apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY' -H 'Authorization: Bearer $OWNER_B_TOKEN' -H 'Content-Type: application/json' -H 'Prefer: return=representation' -d '{\"title\":\"hijacked\"}'"
run "OTHER-2 INSERT a listing with owner_id = Owner A via PostgREST" \
  "curl -i -X POST \$REST/properties -H 'apikey: <anon key>' -H 'Authorization: Bearer <OWNER_B JWT>' -d '{\"owner_id\":\"<Owner A uid>\",...}'" \
  "Bearer <Owner B JWT>" \
  "curl -s -i -X POST '$REST/properties' -H 'apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY' -H 'Authorization: Bearer $OWNER_B_TOKEN' -H 'Content-Type: application/json' -d '$BODY'"
run "OTHER-3 PATCH /api/listings/$ID as Owner B" \
  "curl -i -X PATCH \$BASE/api/listings/$ID -H 'Authorization: Bearer <OWNER_B JWT>' -d '{\"title\":\"hijacked\"}'" \
  "Bearer <Owner B JWT>" \
  "curl -s -i -X PATCH '$BASE/api/listings/$ID' -H 'Authorization: Bearer $OWNER_B_TOKEN' -H 'Content-Type: application/json' -d '{\"title\":\"hijacked\"}'"

# Proof the row still exists and is untouched (Owner A reads own draft)
run "CONTROL Owner A reads own draft (row exists, title unchanged)" \
  "curl \"\$REST/properties?id=eq.$ID&select=id,title,status\" -H 'Authorization: Bearer <OWNER_A JWT>'" \
  "Bearer <Owner A JWT>" \
  "curl -s '$REST/properties?id=eq.$ID&select=id,title,status' -H 'apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY' -H 'Authorization: Bearer $OWNER_A_TOKEN'"
log ""; log "Saved to $OUT"
