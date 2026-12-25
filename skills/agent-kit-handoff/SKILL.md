---
name: agent-kit-handoff
description: Validate and resolve client-agnostic .agent-handoff.md checkpoints across Codex, Cursor, and Antigravity using role and fallback chains. Detects leaked secrets, hardcoded personal or machine paths, missing parallel worktree locks, missing runnable cold-start commands, and unresolved template placeholders. Use when pausing a session, switching AI coding clients on quota limits, or verifying another agent can cold-start cleanly from a handoff file. Not for scanning git hunk retry loops or calculating DAG routing.
license: MIT
compatibility: Node.js v24+ built-ins only, offline, zero external dependencies. Read-only checkpoint validation via tools/validate-handoff.mjs and tools/agent-ops.mjs handoff.
metadata:
  author: agent-kit
  version: "1.0.0"
  source: https://github.com/dangthhfct31147-max/agent-kit
---

# agent-kit-handoff

Ensure any available coding client can cold-start from `.agent-handoff.md` without leaked secrets, personal paths, or missing acceptance commands.

## Workflow

1. Validate the checkpoint strictly for cold-start takeover:
   ```bash
   node tools/validate-handoff.mjs .agent-handoff.md --strict-cold-start --resolve-for cursor
   ```
   Or via the unified dispatcher:
   ```bash
   node tools/agent-ops.mjs handoff .agent-handoff.md --exclude-clients codex --resolve-for antigravity
   ```
2. Fix every reported error before handing off:
   - `SECRET_DETECTED`: remove tokens/keys immediately.
   - `MACHINE_PATH_DETECTED`: replace user-specific Windows/WSL/Linux/macOS paths with repo-relative paths.
   - `PARALLEL_LOCK_MISSING`: specify an active `integrator` and `Worktrees:` line for parallel mode.
   - `COLD_START_NO_RUNNABLE_COMMAND` / `COLD_START_PLACEHOLDER`: include an exact runnable command and remove template placeholders.

## Backing Script

- `tools/validate-handoff.mjs` (also dispatched via `node tools/agent-ops.mjs handoff`)
