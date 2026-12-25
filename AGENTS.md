# AGENTS.md — agent-kit

Zero-dependency Node.js v20+ toolkit, rule templates, project harness, and reproducible benchmarks for AI coding agents across Codex, Cursor, and Antigravity.

## Directory Layout
- `assets/` — Self-contained SVG banner (`hero-banner.svg`), GitHub social preview (`social-preview.svg`), and real CLI output showcase (`terminal-demo.svg`).
- `README.md` — Product overview, comparison vs. default agents, quick start, and reproducible metrics.
- `docs/PLAYBOOK.md` — AI Engineer field guide (context, routing, M1–M4, anti-patterns); `docs/sessions/` archives translated engineering session transcripts.
- `rules/` — Portable Tier-1 core template (`AGENTS.core.template.md`) and 3 on-demand rule docs.
- `skills/` — 5 code-backed `SKILL.md` wrappers + `registry.json`, paired with `.claude-plugin/`, `.cursor-plugin/`, and `.agents/plugins/` marketplace manifests.
- `tools/` — Zero-dependency CLIs (`agent-ops.mjs`, `route-hybrid-workflow.mjs`, `scope-guard.mjs`, `auto-regression-loop.mjs`, `validate-handoff.mjs`, `eval-skills.mjs`, `telemetry-store.mjs`, `fast-git.mjs`, `codex-regression/`) and tests (`workflow-perf.test.mjs`, `enhancements.test.mjs`).
- `templates/project-harness/` — Fail-closed `feature_list.json`, `init.sh`, `validate-feature-list.mjs`, `post-edit-check.mjs`, and `ralph-runner.sh`.
- `benchmarks/workflow-verification-benchmark/` — Reproducible empirical benchmark suite (Exp1–Exp5 + CLI speed runner).
- `.github/workflows/ci.yml` — CI workflow for SVG validation, unit/parity tests, CLI smoke checks, and secret scanning.

## Common Commands
```bash
# Parity, enhancement & regression tests for tools/
node --test tools/workflow-perf.test.mjs
node --test tools/enhancements.test.mjs

# 4-tier skill & marketplace eval gate
node tools/eval-skills.mjs

# Project harness template tests
node --test templates/project-harness/scripts/*.test.mjs

# Empirical benchmark suite (Exp1-Exp4 + Exp5)
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs && node run-all.mjs && node experiments/exp5-router-portfolio-eval.mjs
```

## Invariants
- Zero external dependencies (pure Node.js v20+ built-ins only).
- Never modify test fixtures under `benchmarks/workflow-verification-benchmark/webapp-*` (preserves exact published token and BM25 measurements).
- Never commit personal paths, private logs, API keys, tokens, or private keys.
- All mutating CLI operations (`rollback --apply`, `profile --apply`) default to dry-run/read-only.
