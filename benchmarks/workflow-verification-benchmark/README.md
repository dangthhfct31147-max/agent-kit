# Workflow Verification Benchmark

Reproducible empirical benchmark suite (pure Node.js v20+ built-ins, zero external dependencies) comparing:

1. **Micro-folder (2 files/folder) + Scoped RAG + Sequential Context Reset + Changelog/Memory (`Seq-Reset`)**
2. **Parallel Subagents** — both variants:
   - `Subagent (Loose / No-Contract)`
   - `Subagent (Contract-First + DAG)`
3. **Baseline `Single-Context (No Reset)`** and folder granularity sweep (`2`, `4`, `8`, `16` files/folder).

> **Fixture note:** Source fixtures under `webapp-micro/`, `webapp-cohesive/`, and `webapp-hybrid/` keep their original text unchanged to preserve exact published token and BM25 measurements.

## Directory Structure

- `webapp-micro/`: Mini Storefront & Cart Checkout app split into 8 folders × 2 code files plus `rag-skill.md`, `GLOBAL_RULES.md`, `contracts/contracts.mjs`, `CHANGELOG_COMPACT.md`, `MEMORY_NOTES.md`, and `CHANGELOG_DETAILED.md`.
- `webapp-cohesive/`: Same functionality grouped into 3 cohesive modules (`01-commerce-core`, `02-auth-session`, `03-storefront-ui`).
- `webapp-hybrid/`: Same functionality grouped into 4-file cohesive modules paired with locked `contracts/`.
- `tests/webapp.test.mjs`: Shared unit and integration test suite run across all three layouts.
- `experiments/exp1-codebase-metrics.mjs`: Measures exact tokens (BPE-like regex + `chars/4`), static `import` graph, DAG depth, and BM25 Scoped RAG (`Recall@3`, `Precision@3`) on 12 real queries.
- `experiments/exp2-fault-injection.mjs`: Executes 6 real cross-module integration faults (`F1..F6`) to measure local unit pass, integration fail, silent failures, changelog sufficiency, and `contracts/contracts.mjs` catch rate.
- `experiments/exp3-scale-and-granularity.mjs`: Calibrated model using Exp1 & Exp2 measurements to sweep scale `N in {4, 8, 16, 32, 64}`, folder granularity (64 fixed files), and parameter sensitivity.
- `experiments/exp4-hybrid-3agent-test.mjs`: Evaluates cohesive hybrid modules + contracts across fair file counts, churn stress, and narrow DAG caps.
- `experiments/exp5-router-portfolio-eval.mjs`: Runs the 12-scenario portfolio A/B evaluation directly against `tools/route-hybrid-workflow.mjs` and `tools/validate-handoff.mjs`, plus an E2E Git worktree safety-gate dry run.
- `bench-workflow-speed.mjs`: Interleaved A/B CLI speed benchmark runner (pure Node.js, zero dependencies).
- `run-all.mjs`: Runs tests and Exp1–Exp4, validates sanity checks, and writes `results/report.json`, `results/summary.md`, and `results/hybrid-3agent-summary.md`.

## How to Run

```bash
node --test tests/webapp.test.mjs && node run-all.mjs
node experiments/exp5-router-portfolio-eval.mjs
node bench-workflow-speed.mjs --runs 5
```

## Methodological Limits

- **Exp1** and **Exp2** measure source files and execute real tests directly.
- **Exp3** is a mathematical model calibrated from Exp1/Exp2 constants (it does not launch live multi-LLM subagent calls).
