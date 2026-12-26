#!/usr/bin/env bash
# 四态实跑：build → 逐 target 跑 04_verifier → evidence/；再跑参考解 Playwright 与 rubric 校验。
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export HOME=/home/ubuntuuser
LOG="$ROOT/_build/run.log"
: > "$LOG"
{
  echo "== build $(date -Is)"
  python3 _build/build_four_states.py || { echo "BUILD_FAILED"; exit 1; }
  mkdir -p evidence
  declare -a T=(02_starter 03_reference variants/alt_1 variants/alt_2 mutants/m1_no_invalid_guard mutants/m2_no_reignite_event_merge)
  for t in "${T[@]}"; do
    slug="${t//\//_}"
    out="$ROOT/evidence/verifier_${slug}.txt"
    {
      echo "# target=${t}"
      echo "# date=$(date -Is)"
      echo "# cmd: cd 03_reference && TARGET=${t} npx tsx ../04_verifier/verify.ts"
    } > "$out"
    ( cd "$ROOT/03_reference" && TARGET="$t" npx --no-install tsx ../04_verifier/verify.ts ) >> "$out" 2>&1
    rc=$?
    echo "# exit=${rc}" >> "$out"
    echo "target=${t} exit=${rc}" >> "$LOG"
  done

  echo "== playwright $(date -Is)" >> "$LOG"
  pw="$ROOT/evidence/playwright_03_reference.txt"
  { echo "# cmd: cd 03_reference && npx playwright test --reporter=line"; echo "# date=$(date -Is)"; } > "$pw"
  ( cd "$ROOT/03_reference" && npx --no-install playwright test --reporter=line ) >> "$pw" 2>&1
  echo "# exit=$?" >> "$pw"

  echo "== rubric $(date -Is)" >> "$LOG"
  ( cd "$ROOT/03_reference" && npx --no-install tsx tools/check_rubric.ts ) >> "$LOG" 2>&1
  echo "== done $(date -Is)" >> "$LOG"
} >> "$LOG" 2>&1
echo DONE >> "$LOG"
