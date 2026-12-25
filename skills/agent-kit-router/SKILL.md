---
name: agent-kit-router
description: Route coding agent work across sequential modules, subagents, or parallel git worktrees by measuring git churn, import DAG width, Tarjan SCC cycles, and contract lock status before editing. Assigns Scout, Builder, and Architect model tiers based on active client availability. Use when planning multi-file changes, deciding whether to parallelize subagents, or choosing model tiers across Codex, Cursor, and Antigravity. Not for single-line edits, diff scope auditing, or receipt verification.
license: MIT
compatibility: Node.js v20+ built-ins only, offline, zero external dependencies. Runs read-only git and import-graph inspection via tools/agent-ops.mjs.
metadata:
  author: agent-kit
  version: "1.0.0"
  source: https://github.com/dangthhfct31147-max/agent-kit
---

# agent-kit-router

Measure before parallelizing. Run the zero-dependency router on the target repository instead of guessing whether subagents or multiple worktrees are safe.

## Workflow

1. Run the router in read-only mode:
   ```bash
   node tools/agent-ops.mjs route --repo .
   ```
   Optionally exclude unavailable clients:
   ```bash
   node tools/agent-ops.mjs route --repo . --exclude-clients codex
   ```
2. Follow the emitted mode:
   - `hybrid-seq`: default for cohesive 4–8 file modules; lock `contracts/` + contract tests first and reset context between modules.
   - `single-client-subagent` or `3-client-parallel-worktree`: allowed only when contracts are locked, DAG width supports parallelism, and churn is below threshold.
3. Apply the emitted `modelTierPlan` (`Scout` for search/triage, `Builder` for locked module edits, `Architect` for planning/contracts/critical review).

## Backing Script

- `tools/agent-ops.mjs` (dispatches to `tools/route-hybrid-workflow.mjs`)
