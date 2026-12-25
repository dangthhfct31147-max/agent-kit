# Minimal Project Harness (Anthropic Harness + OpenAI Sensors + Ralph Loop)

Lightweight zero-dependency starter kit for new repos or multi-feature work running across fresh sessions. Do not stuff this workflow into global `AGENTS.md`.

## File Roles

| File | Purpose | Reference |
|---|---|---|
| `AGENTS.md.template` | Minimal repo contract (<= 50 lines): build/lint/test/smoke commands, directory boundaries, fail-closed & Evaluator rules. | ETH Zurich *Evaluating AGENTS.md* (2026) |
| `feature_list.example.json` | JSON feature checklist defaulting to `"passes": false` and `"evidence": null`. | Anthropic *Effective Harnesses* (Nov 2025) |
| `scripts/init.sh` | Checks git branch/status, runtime, and runs session-start smoke check before coding. | Anthropic *Initializer Agent* |
| `scripts/validate-feature-list.mjs` | Validates schema, enforces **fail-closed** (`passes: true` requires `evidence`), guards `verificationCmd` via `--check-diff`. | Anthropic *Default-FAIL Contracts* (Mar 2026) |
| `scripts/post-edit-check.mjs` | Deterministic post-edit sensor (runs lint/typecheck/tests with timeout, emits compact JSON/stderr). | OpenAI Codex *Harness Engineering* (2026) |
| `scripts/ralph-runner.sh` | Outer loop launching each feature in a clean process with `main`-branch lock, tamper guard, and 3-strike circuit breaker. | Geoffrey Huntley *Ralph Wiggum Loop* (2026) |

## Applying to a New Repository

```bash
TARGET_REPO=/path/to/your-repo
cp -r /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/scripts "$TARGET_REPO/"
cp /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/AGENTS.md.template "$TARGET_REPO/AGENTS.md"
cp /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/feature_list.example.json "$TARGET_REPO/feature_list.json"
chmod +x "$TARGET_REPO/scripts/init.sh" "$TARGET_REPO/scripts/ralph-runner.sh"
```

Customize the build/lint/test commands in `AGENTS.md` and real feature entries in `feature_list.json`.

## Running & Checking

```bash
# 1. Session-start smoke check
bash scripts/init.sh

# 2. Show feature_list.json progress (fail-closed)
node scripts/validate-feature-list.mjs feature_list.json --summary

# 3. Post-edit sensor
node scripts/post-edit-check.mjs --cmd "npm test" -- src/index.js

# 4. Dry-run outer loop (safe, does not invoke an agent)
bash scripts/ralph-runner.sh --feature-file feature_list.json --dry-run
```

## Autonomous Outer Loop (Optional — Requires 3 Safety Locks)

1. **Dedicated branch (never run directly on `main`/`master`).**
2. **Appropriate sandbox/permissions + loop cap (`--max-iters`) + circuit breaker (`--max-consecutive-fails 3`).**
3. **Fresh-Context Evaluator:** pass `--evaluator-cmd "<read-only evaluator command>"` so a clean context cross-checks before marking complete.

Example:

```bash
bash scripts/ralph-runner.sh \
  --feature-file feature_list.json \
  --agent-cmd "your-cli-agent --prompt-file PROMPT.md" \
  --evaluator-cmd "your-readonly-evaluator" \
  --max-iters 5 \
  --max-consecutive-fails 3
```

Each agent invocation receives `HARNESS_FEATURE_ID`, `HARNESS_ITERATION`, and `HARNESS_FEATURE_FILE`. It must complete **exactly 1 feature**, run `verificationCmd`, attach `evidence` in `feature_list.json`, commit cleanly, and exit.

## Testing This Template

```bash
node --test /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/scripts/*.test.mjs
```
