#!/usr/bin/env bash
set -euo pipefail

# Minimal session initializer (Anthropic Harness pattern).
# Checks git state, runtime availability, feature_list.json validity, and optional SMOKE_CMD.

FEATURE_FILE="${FEATURE_FILE:-feature_list.json}"
SMOKE_CMD="${SMOKE_CMD:-}"

echo "=== harness init ==="
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  branch="$(git branch --show-current || echo 'detached')"
  dirty="$(git status --porcelain | wc -l | tr -d ' ')"
  echo "git: branch=${branch} dirty_files=${dirty}"
  git log -3 --oneline || true
else
  echo "git: not a git repository"
fi

echo "runtime: node=$(command -v node >/dev/null 2>&1 && node -v || echo missing) python3=$(command -v python3 >/dev/null 2>&1 && python3 --version 2>&1 || echo missing)"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "$FEATURE_FILE" ]; then
  node "$SCRIPT_DIR/validate-feature-list.mjs" "$FEATURE_FILE" --summary
else
  echo "feature_list: ${FEATURE_FILE} not found (skip validation)"
fi

if [ -n "$SMOKE_CMD" ]; then
  echo "smoke: running $SMOKE_CMD"
  bash -c "$SMOKE_CMD"
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  AUTO_REG="${AUTO_REGRESSION_TOOL:-}"
  if [ -z "$AUTO_REG" ]; then
    if [ -f "/mnt/c/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs" ]; then
      AUTO_REG="/mnt/c/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs"
    elif [ -f "C:/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs" ]; then
      AUTO_REG="C:/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs"
    fi
  fi
  if [ -n "$AUTO_REG" ] && [ -f "$AUTO_REG" ] && command -v node >/dev/null 2>&1; then
    node "$AUTO_REG" --repo . --days 14 --summary || true
  fi
fi

echo "=== init OK ==="
