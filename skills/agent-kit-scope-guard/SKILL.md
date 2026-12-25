---
name: agent-kit-scope-guard
description: Audit git diff and changed files against a 4-Line DoD (Scope and Out of scope globs) to catch scope creep, forbidden edits, sensitive side changes in CI workflows or lockfiles, and diffs requiring the fresh-context evaluator gate (>= 10 files). Use when reviewing a pull request diff, verifying changes stay inside stated task boundaries, or checking whether a commit touched unrelated files before merging. Not for choosing parallel subagent routing or verifying benchmark receipts.
license: MIT
compatibility: Node.js v20+ built-ins only, offline, zero external dependencies. Read-only check via tools/scope-guard.mjs and tools/agent-ops.mjs scope.
metadata:
  author: agent-kit
  version: "1.0.0"
  source: https://github.com/dangthhfct31147-max/agent-kit
---

# agent-kit-scope-guard

Turn the 4-Line DoD into an automated pre-commit and PR diff gate.

## Workflow

1. Run against working tree changes with explicit scope rules:
   ```bash
   node tools/agent-ops.mjs scope --repo . --scope "src/**" --out-of-scope "benchmarks/**/webapp-*"
   ```
   Or parse directly from a 4-Line DoD markdown file:
   ```bash
   node tools/scope-guard.mjs --repo . --dod task_dod.md --json
   ```
2. Interpret the exit code and action labels:
   - `0` (`PASS`): all changed files are in scope and no forbidden pattern matched.
   - `1` (`FAIL`): `revert_or_split` forbidden edits or `split_or_justify` out-of-scope files.
3. Honor emitted signals:
   - `evaluatorGateRequired`: run a fresh-context read-only evaluator when `>= 10` files changed.
   - `sensitiveSideChanges`: explicitly confirm workflow, lockfile, fixture, or `.env*` edits.

## Backing Script

- `tools/scope-guard.mjs` (also dispatched via `node tools/agent-ops.mjs scope`)
