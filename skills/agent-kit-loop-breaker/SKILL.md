---
name: agent-kit-loop-breaker
description: Scan local git history for repeated fix or revert commits and 15-line hunk-overlap hotspots, then classify each failure cluster as agent_regression (emitting a regression and control test stub) or human_collaboration_needed (stopping blind retries to request missing inputs, taste, or rules). Use when a bug keeps coming back, an agent is stuck in repeated retry revisions, or git history shows churn on the same code region. Not for checking 4-Line DoD diff scope or validating M1-M4 receipts.
license: MIT
compatibility: Node.js v24+ built-ins only, offline, zero external dependencies. Read-only git history analysis via tools/agent-ops.mjs loop.
metadata:
  author: agent-kit
  version: "1.0.0"
  source: https://github.com/dangthhfct31147-max/agent-kit
---

# agent-kit-loop-breaker

Stop blind retries when git history or review revisions show the same region breaking repeatedly.

## Workflow

1. Scan the last 30 days of commits and hunk-overlap hotspots:
   ```bash
   node tools/agent-ops.mjs loop --repo . --days 30
   ```
   Use `--summary` for a compact view.
2. Act on the two-way classification:
   - `agent_regression`: adopt the generated `nodeTestStub` (failing repro + passing control) before applying the next fix.
   - `human_collaboration_needed`: halt retries (`stopBlindRetry: true`) and ask for the missing context, reference screenshots, credentials, or business rule.
   - `mixed`: add the regression test draft and resolve the open question before editing further.

## Backing Script

- `tools/agent-ops.mjs` (dispatches to `tools/auto-regression-loop.mjs`)
