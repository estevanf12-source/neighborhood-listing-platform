#!/usr/bin/env bash
# Lab 5 secret hygiene check. Run from the repo root: bash scripts/check-secrets.sh
# Prints file:line locations only, never the matched secret value.
set -u
fail=0
say() { printf '%s\n' "$*"; }

say "== 1. .env.local is ignored, .env.example is tracked"
if git check-ignore -q .env.local; then say "PASS .env.local is git-ignored"; else say "FAIL .env.local is NOT ignored"; fail=1; fi
if git ls-files --error-unmatch .env.example >/dev/null 2>&1; then say "PASS .env.example is tracked"
else say "WARN .env.example not tracked yet (if .gitignore has '.env*', add a line: !.env.example)"; fi
if git ls-files | grep -E '(^|/)\.env(\.local|\.development\.local|\.production\.local)?$' >/dev/null; then
  say "FAIL a real .env file is tracked:"; git ls-files | grep -E '(^|/)\.env(\.local)?$'; fail=1
else say "PASS no real .env files tracked"; fi

# JWT-shaped keys, new-style Supabase secret keys, and assigned service-role values.
# (The [^y] skips the "your-..." placeholder in .env.example.)
PATTERN='eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.|sb_secret_[A-Za-z0-9_-]{10,}|SUPABASE_SERVICE_ROLE_KEY=[^y[:space:]][^[:space:]]{15,}'

say "== 2. Working tree (tracked files)"
hits=$(git grep -nIE "$PATTERN" -- . ':!scripts/check-secrets.sh' | cut -d: -f1,2)
if [ -n "$hits" ]; then say "FAIL possible secrets at:"; say "$hits"; fail=1; else say "PASS no secret patterns in tracked files"; fi

say "== 3. Public-prefixed secrets in code"
hits=$(git grep -nIE 'NEXT_PUBLIC_[A-Z_]*(SERVICE|SECRET)' -- . ':!scripts/check-secrets.sh' ':!src/lib/db/server.ts' | cut -d: -f1,2)
if [ -n "$hits" ]; then say "FAIL public-prefixed secret name at:"; say "$hits"; fail=1; else say "PASS no NEXT_PUBLIC_*SERVICE/SECRET names"; fi

say "== 4. Full Git history (all branches)"
hist=$(git log --all -p --no-color -G "$PATTERN" --format='commit %h %s' -- . ':!scripts/check-secrets.sh' | grep -E '^commit ' || true)
if [ -n "$hist" ]; then say "FAIL commits that added/removed secret-shaped text:"; say "$hist"; fail=1; else say "PASS no secret patterns anywhere in history"; fi

say "== 5. Optional: gitleaks"
if command -v gitleaks >/dev/null 2>&1; then gitleaks detect --redact --no-banner || fail=1
else say "SKIP gitleaks not installed (brew install gitleaks)"; fi

say ""
if [ "$fail" -eq 0 ]; then say "RESULT: PASS"; else say "RESULT: FAIL — rotate any exposed key in Supabase, then clean history"; fi
exit "$fail"
