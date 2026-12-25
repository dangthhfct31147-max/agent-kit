#!/usr/bin/env bash
set -euo pipefail

# Thin Ralph-style outer loop (fresh process per atomic feature).
# Safety defaults: refuses main/master unless --allow-main, fail-closed feature diff guard,
# max iteration cap, and 3-strike consecutive failure circuit breaker.

FEATURE_FILE="feature_list.json"
AGENT_CMD=""
EVALUATOR_CMD=""
MAX_ITERS=5
MAX_CONSECUTIVE_FAILS=3
ALLOW_MAIN=0
DRY_RUN=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --feature-file) FEATURE_FILE="$2"; shift 2 ;;
    --agent-cmd) AGENT_CMD="$2"; shift 2 ;;
    --evaluator-cmd) EVALUATOR_CMD="$2"; shift 2 ;;
    --max-iters) MAX_ITERS="$2"; shift 2 ;;
    --max-consecutive-fails) MAX_CONSECUTIVE_FAILS="$2"; shift 2 ;;
    --allow-main) ALLOW_MAIN=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help)
      cat <<'EOF'
Usage: ralph-runner.sh [options]
  --feature-file <path>          Default: feature_list.json
  --agent-cmd "<cmd>"            Required unless --dry-run
  --evaluator-cmd "<cmd>"        Optional fresh-context read-only evaluator command
  --max-iters <N>                Default: 5
  --max-consecutive-fails <N>    Default: 3 (circuit breaker)
  --allow-main                   Allow running on main/master branch
  --dry-run                      Validate branch & feature list, print plan, exit 0
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VALIDATOR="$SCRIPT_DIR/validate-feature-list.mjs"

if [ ! -f "$VALIDATOR" ]; then
  echo "ERROR: validator not found at $VALIDATOR" >&2
  exit 1
fi

if [ ! -f "$FEATURE_FILE" ]; then
  echo "ERROR: feature file not found: $FEATURE_FILE" >&2
  exit 1
fi

# Branch guard
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  branch="$(git branch --show-current || echo 'detached')"
  if { [ "$branch" = "main" ] || [ "$branch" = "master" ]; } && [ "$ALLOW_MAIN" -ne 1 ]; then
    echo "REFUSED: running directly on '$branch' is disabled. Switch to a feature branch or pass --allow-main." >&2
    exit 3
  fi
fi

# Initial validation (fail-closed)
SUMMARY_JSON="$(node "$VALIDATOR" "$FEATURE_FILE" --json)"
REMAINING="$(printf '%s' "$SUMMARY_JSON" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); if (!d.ok) process.exit(1); console.log(d.summary.remaining);")"
NEXT_ID="$(printf '%s' "$SUMMARY_JSON" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.summary.nextFeatureId ?? '');")"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "DRY_RUN: OK feature_file=$FEATURE_FILE remaining=$REMAINING nextFeatureId=$NEXT_ID max_iters=$MAX_ITERS max_consecutive_fails=$MAX_CONSECUTIVE_FAILS"
  echo "DRY_RUN: agent_cmd=${AGENT_CMD:-<unset>} evaluator_cmd=${EVALUATOR_CMD:-<none>}"
  exit 0
fi

if [ -z "$AGENT_CMD" ]; then
  echo "ERROR: --agent-cmd is required unless --dry-run is set" >&2
  exit 2
fi

if [ "$REMAINING" -eq 0 ]; then
  echo "DONE: all features already passing ($FEATURE_FILE)"
  exit 0
fi

TMP_SNAPSHOT="$(mktemp)"
cleanup() {
  rm -f "$TMP_SNAPSHOT"
}
trap cleanup EXIT

consec_fails=0
iter=1

while [ "$iter" -le "$MAX_ITERS" ]; do
  CUR_JSON="$(node "$VALIDATOR" "$FEATURE_FILE" --json)"
  CUR_REMAINING="$(printf '%s' "$CUR_JSON" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.summary.remaining);")"
  CUR_NEXT="$(printf '%s' "$CUR_JSON" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.summary.nextFeatureId ?? '');")"

  if [ "$CUR_REMAINING" -eq 0 ]; then
    echo "DONE: all features passed after $((iter - 1)) iteration(s)."
    exit 0
  fi

  cp "$FEATURE_FILE" "$TMP_SNAPSHOT"
  echo "=== iter $iter/$MAX_ITERS | feature=$CUR_NEXT | remaining=$CUR_REMAINING ==="

  set +e
  HARNESS_FEATURE_ID="$CUR_NEXT" HARNESS_ITERATION="$iter" HARNESS_FEATURE_FILE="$FEATURE_FILE" \
    bash -c "$AGENT_CMD"
  agent_rc=$?
  set -e

  if [ "$agent_rc" -ne 0 ]; then
    echo "ITER_FAIL: agent exited $agent_rc"
    consec_fails=$((consec_fails + 1))
  else
    set +e
    diff_out="$(node "$VALIDATOR" --check-diff "$TMP_SNAPSHOT" "$FEATURE_FILE" 2>&1)"
    diff_rc=$?
    set -e

    if [ "$diff_rc" -ne 0 ]; then
      echo "ITER_FAIL: feature_list guard rejected changes:"
      echo "$diff_out"
      # Restore snapshot so tampered criteria cannot persist silently
      cp "$TMP_SNAPSHOT" "$FEATURE_FILE"
      consec_fails=$((consec_fails + 1))
    else
      eval_rc=0
      if [ -n "$EVALUATOR_CMD" ]; then
        set +e
        HARNESS_FEATURE_ID="$CUR_NEXT" HARNESS_ITERATION="$iter" HARNESS_FEATURE_FILE="$FEATURE_FILE" \
          bash -c "$EVALUATOR_CMD"
        eval_rc=$?
        set -e
      fi

      if [ "$eval_rc" -ne 0 ]; then
        echo "ITER_FAIL: evaluator rejected feature $CUR_NEXT (exit $eval_rc)"
        cp "$TMP_SNAPSHOT" "$FEATURE_FILE"
        consec_fails=$((consec_fails + 1))
      else
        echo "ITER_PASS: $diff_out"
        consec_fails=0
      fi
    fi
  fi

  if [ "$consec_fails" -ge "$MAX_CONSECUTIVE_FAILS" ]; then
    echo "CIRCUIT_BREAKER: stopped after $consec_fails consecutive failures." >&2
    echo "HINT: run auto-regression-loop.mjs --repo . --days 14 --summary to classify agent_regression vs human_collaboration_needed." >&2
    exit 4
  fi

  iter=$((iter + 1))
done

FINAL_REM="$(node "$VALIDATOR" "$FEATURE_FILE" --json | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.summary.remaining);")"
if [ "$FINAL_REM" -eq 0 ]; then
  echo "DONE: all features passed at max_iters=$MAX_ITERS."
  exit 0
fi

echo "STOPPED: reached max_iters=$MAX_ITERS with remaining=$FINAL_REM." >&2
exit 5
