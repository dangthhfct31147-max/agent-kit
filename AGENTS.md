# AGENTS.md — agent-kit

Zero-dependency Node.js v24+ toolkit, rule templates, project harness, and reproducible benchmarks for AI coding agents across Codex, Cursor, and Antigravity.

## Directory Layout
- `assets/` — Self-contained SVG banner (`hero-banner.svg`) and GitHub social preview (`social-preview.svg`).
- `README.md` — Product overview, comparison vs. default agents, quick start, and reproducible metrics.
- `docs/PLAYBOOK.md` — AI Engineer field guide (context, routing, M1–M4, anti-patterns).
- `rules/` — Portable Tier-1 core template (`AGENTS.core.template.md`) and 3 on-demand rule docs.
- `tools/` — Zero-dependency CLIs (`agent-ops.mjs`, `route-hybrid-workflow.mjs`, `auto-regression-loop.mjs`, `validate-handoff.mjs`, `telemetry-store.mjs`, `fast-git.mjs`, `codex-regression/`) and `workflow-perf.test.mjs`.
- `templates/project-harness/` — Fail-closed `feature_list.json`, `init.sh`, `validate-feature-list.mjs`, `post-edit-check.mjs`, and `ralph-runner.sh`.
- `benchmarks/workflow-verification-benchmark/` — Reproducible empirical benchmark suite (Exp1–Exp5 + CLI speed runner).
- `.github/workflows/ci.yml` — CI workflow for SVG validation, unit/parity tests, CLI smoke checks, and secret scanning.

## Common Commands
```bash
# Parity & regression tests for tools/
node --test tools/workflow-perf.test.mjs

# Project harness template tests
node --test templates/project-harness/scripts/*.test.mjs

# Empirical benchmark suite (Exp1-Exp4 + Exp5)
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs && node run-all.mjs && node experiments/exp5-router-portfolio-eval.mjs
```

## Invariants
- Zero external dependencies (pure Node.js v24+ built-ins only).
- Never modify test fixtures under `benchmarks/workflow-verification-benchmark/webapp-*` (preserves exact published token and BM25 measurements).
- Never commit personal paths, private logs, API keys, tokens, or private keys.
- All mutating CLI operations (`rollback --apply`, `profile --apply`) default to dry-run/read-only.
