#!/usr/bin/env bash
# 干净目录复跑：在交付目录里 npm ci → build → verify → check_rubric → playwright，
# 逐条命令、退出码、末行结论写入 05_license/verify_log.txt
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/05_license/verify_log.txt"
: > "$LOG"
run() {
  local desc="$1"; shift
  echo "### $desc" >> "$LOG"
  echo "\$ $*" >> "$LOG"
  local out rc
  out="$(cd "$ROOT/03_reference" && "$@" 2>&1)"
  rc=$?
  echo "$out" | tail -n 25 >> "$LOG"
  echo "exit=$rc" >> "$LOG"
  echo "" >> "$LOG"
  echo "$desc -> exit=$rc"
  return 0
}
{
  echo "# 10716 干净目录复跑日志"
  echo "# date=$(date -Is)  host=$(uname -sr)  node=$(node -v)  npm=$(npm -v)  python=$(python3 --version 2>&1)"
  echo "# 目录：$(basename "$ROOT")（不含 node_modules / dist，npm ci 现装）"
  echo ""
} >> "$LOG"
run "1) npm ci" npm ci --no-audit --no-fund
run "2) npm run build" npm run build
run "3) 验收器 03_reference（应 exit 0）" env TARGET=03_reference npx tsx ../04_verifier/verify.ts
run "4) rubric 结构校验" npx tsx tools/check_rubric.ts
run "5) Playwright 18 用例" npx playwright test --reporter=line
run "6) 验收器 02_starter（应 exit 1）" env TARGET=02_starter npx tsx ../04_verifier/verify.ts
echo "ALL DONE" >> "$LOG"
