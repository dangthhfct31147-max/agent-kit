---
name: agent-kit-evidence-check
description: Grade engineering verification claims on the M1-M4 evidence ladder (diff, tests, live target, before/after metric) and verify stamped numeric receipts with SHA-256 staleness expiry, exact file/log quotes, safe arithmetic checks, and strict N/A-never-0 enforcement for unmeasured metrics. Use when reporting bug-fix verification, benchmark gains, test counts, or production live checks where mocks must cap at M2 and stale numbers must be rejected. Not for detecting git commit retry loops or packaging handoff checkpoints.
license: MIT
compatibility: Node.js v24+ built-ins only, offline, zero external dependencies. Reads stdin JSON and verifies cited local files via tools/codex-regression/check.mjs.
metadata:
  author: agent-kit
  version: "1.0.0"
  source: https://github.com/dangthhfct31147-max/agent-kit
---

# agent-kit-evidence-check

Replace self-reported pass claims and stale numbers with deterministic M1–M4 scoring and checkable receipts.

## Workflow

1. List the 24 reusable verification catalog cases:
   ```bash
   node tools/codex-regression/check.mjs --list
   ```
2. Stamp a fresh file receipt with SHA-256 and `mtimeMs` before citing a figure:
   ```bash
   node tools/codex-regression/check.mjs --stamp README.md --quote "0 Dependencies" --id r1 --value "0"
   ```
3. Pipe your verification payload (with optional `receipts` array of `file`, `cmd`, `calc`, or `na` entries) into the scorer:
   ```bash
   node tools/codex-regression/check.mjs < evidence.json
   ```
4. Never report `0` for unmeasured, skipped, or crashed runs — use `kind: "na"` and `value: "N/A"`. Mocks (`live.kind: "mock"`) cap strictly at **M2**.

## Backing Script

- `tools/codex-regression/check.mjs`
