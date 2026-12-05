#!/usr/bin/env bash
# Lab 10 evaluation runs. Usage: MODELS="model-a,model-b,model-c" bash scripts/lab10-run.sh
# Pick MODELS from: npx tsx scripts/voice-harness.ts --list-models
# Safe to re-run: each step resumes where it stopped.
set -u
MODELS="${MODELS:-${GEMINI_MODEL:-gemini-3.5-flash}}"
echo "Models (in fallback order): $MODELS"

echo "== 1/3 v1 red-team (T19-T38)"
npx tsx scripts/voice-harness.ts --prompt v1 --cases tests/voice/red-team-cases.json --label redteam --models "$MODELS" --resume
s1=$?

echo "== 2/3 v2 on all 38 cases"
npx tsx scripts/voice-harness.ts --prompt v2 --cases tests/voice/cases.json,tests/voice/red-team-cases.json --label all --models "$MODELS" --resume
s2=$?

echo "== 3/3 comparison"
npx tsx scripts/voice-compare.ts

if [ $s1 -ne 0 ] || [ $s2 -ne 0 ]; then
  echo "Not finished (quota). Add more models to MODELS, or run this again after midnight Pacific."
  exit 2
fi
echo "All runs complete."
