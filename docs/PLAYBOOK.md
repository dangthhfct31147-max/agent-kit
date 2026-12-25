# Agentic Coding Playbook (AI Engineer Field Guide)

Practical engineering patterns for getting predictable, verifiable output from AI coding agents (**Codex**, **Cursor**, and **Antigravity**). Every quantitative claim maps to a reproducible experiment under [`benchmarks/workflow-verification-benchmark/`](../benchmarks/workflow-verification-benchmark/README.md).

---

## 1. 3-Tier Context Architecture (Progressive Disclosure)

Stuffing every rule, checklist, and MCP schema into every chat turn wastes tokens, pushes prompts past customization budgets, and dilutes instruction adherence.

**3-tier pattern:**
1. **Tier 1 — Thin core (`AGENTS.md`):** invariants, hard thresholds, and on-demand links only (target `< 2,500 B`). Start from [`rules/AGENTS.core.template.md`](../rules/AGENTS.core.template.md).
2. **Tier 2 — On-demand rule docs (`rules/*.md`):** loaded only when the task matches (routing, coding/Python, or QA/evidence).
3. **Tier 3 — Minimal active tools & MCPs:** keep only core MCP servers enabled by default; switch profiles via `agent-ops.mjs profile` when doing UI or deploy work.

---

## 2. Empirical Findings on Module Granularity & Contracts

From [`benchmarks/workflow-verification-benchmark/results/summary.md`](../benchmarks/workflow-verification-benchmark/results/summary.md):

### 2.1. Folder Cohesion (`webapp-micro` vs. `webapp-cohesive`)
| Metric | `webapp-micro` (8 folders × 2 files) | `webapp-cohesive` (3 folders) |
|---|---:|---:|
| Cross-folder dependency edges | 8 / 10 (**80.0%**) | 2 / 7 (**28.6%**) |
| Cross-module Recall@3 (local BM25 RAG) | 36.1% | **66.7%** |
| Cross-module Precision@3 (with contract + deps) | 33.3% | **61.1%** |

### 2.2. Fault Injection (6 Cross-Module Integration Faults)
- **Local unit tests PASS: 6/6**, yet **integration tests FAIL: 6/6** (**5/6 silent failures** with no runtime crash).
- `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY` caught only **1/6 faults** (**83.3%** blind spot).
- `GLOBAL_RULES + CHANGELOG_DETAILED` caught **6/6**, at nearly 3× the context cost (`187` vs. `71` tokens/module).
- **Locking `contracts/contracts.mjs` before coding blocked 6/6 faults immediately.**

### 2.3. Scale `N` & Folder Granularity (Exp3)
- At `N = 64` modules (80% cache hit), `Single-Context` consumes `409,434 tok`, `Seq-Reset (Compact)` consumes `116,364 tok`, and `Subagent (Contract+DAG)` consumes **`99,429 tok`** in `19` rounds instead of `65`.
- For `N <= 16`, `Seq-Reset` stays simpler with lower overhead. At 64 fixed files, **2 files/folder** incurs `6.65x` overhead (`85.0%` cross-edges), whereas **8 files/folder** drops overhead to **`1.28x`** (`44.7%` cross-edges).

> **Core takeaway:** Avoid both 2-file micro-folders and unbounded single-context chats. Default to **cohesive 4–8 file modules + locked `contracts/` and tests first + context reset per module**.

---

## 3. Multi-Client Hybrid Orchestration

From [`benchmarks/workflow-verification-benchmark/results/router-portfolio-eval.md`](../benchmarks/workflow-verification-benchmark/results/router-portfolio-eval.md):

| Policy (12 Portfolio Scenarios) | Total Tokens | Wait Rounds | Expected Defects | File Collision Risk |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 files/folder) | 1,106,433 | 624 | 71.94 | 0 |
| Baseline B: 3 Clients always parallel on shared tree | 689,682 | 140 | 17.50 | 5 |
| **`agent-kit` Router (`route-hybrid-workflow.mjs`)** | **553,689** | **152** | **5.03** | **0** |

- Saves **`-50.0%` tokens**, **`-75.6%` wait rounds**, and **`-93.0%` expected defects** vs. Micro Seq-Reset.
- Routes **`12/12`** scenarios accurately and blocks **`3/3`** unsafe parallel runs.

**4 orchestration principles:**
1. **Default to `hybrid-seq`:** one primary agent works through 4–8 file modules and resets context between modules.
2. **Self-measuring router (`tools/route-hybrid-workflow.mjs`):** inspects `gitChurn`, JS/TS + Python import graphs (Tarjan SCC), contract tests, and telemetry before allowing `single-client-subagent` or `3-client-parallel-worktree`.
3. **Client-agnostic handoff (`tools/validate-handoff.mjs`):** assign steps by **role + `fallback` chain** so any available client can take over seamlessly.
4. **2-phase orchestrator & model tiering:** Plan (read-only) → Execute; `Scout` (fast/cheap) → `Builder` (locked modules) → `Architect` (plan/contracts/review).

---

## 4. Verification Discipline & Closed Loops

- **M1–M4 evidence ladder (`tools/codex-regression/check.mjs`):**
  - `M1`: valid diff or re-read output.
  - `M2`: unit, integration, or contract tests PASS (mocks cap at M2).
  - `M3`: verified live on the actual target runtime/environment.
  - `M4`: before/after measurement under identical conditions (`sameConditions: true`, `representative: true`).
  - Optional `receipts` (`file`, `cmd`, `calc`, `na`) verify verbatim quotes, expire stale `sha256`/`mtimeMs` proofs, and enforce `N/A` (never `0`) for unmeasured metrics.
- **Automated 4-Line DoD scope guard (`tools/scope-guard.mjs`):** checks changed files against `Scope` / `Out of scope` globs, flags sensitive side changes, and surfaces `evaluatorGateRequired` at `>= 10` changed files.
- **4-tier skill & manifest gate (`tools/eval-skills.mjs`):** enforces code-backed `SKILL.md` lint, security scan, BM25 trigger/collision eval, and read-only CLI smoke checks across `skills/` and marketplace manifests.
- **Fresh-Context Read-Only Evaluator (fail-closed):** for `>= 10` files, UI changes, or releases, isolate a read-only reviewer in a clean context that defaults to `FAIL` when concrete evidence is missing.
- **Closed failure loop (`tools/auto-regression-loop.mjs`):** detects repeated `fix`/`revert` commits (`>= 2`), Git hunk-overlap hotspots (`>= 3` commits in the same 15-line region), and repeated user revisions (`> 2`), separating `agent_regression` (emits repro + control test stubs) from `human_collaboration_needed` (stops blind retries and asks for missing taste/context/inputs).
- **Fail-closed project harness (`templates/project-harness/`):** enforces `passes: false` defaults, `verificationCmd` tamper protection, `main`-branch lock, and a 3-strike circuit breaker.

---

## 5. Cost, Speed & Cache Levers

1. **Preserve Prompt Cache:** keep static rules and `contracts/` at the prompt head.
2. **Trim heavy MCP schemas:** disable infrequently used MCP servers by default and enable per profile (`coding`, `ui`, `deploy`, `full`).
3. **Model tiering (`modelTierPlan`):** reserve expensive reasoning models for planning, contracts, and critical review.
4. **Fast local tooling (`tools/fast-git.mjs`):** pure Node.js loose-Git acceleration cuts CLI routing and loop checks by `3.65x–10.41x` without persistent on-disk caches.
5. **Anonymized telemetry (`tools/telemetry-store.mjs`):** store outcome counts only (no prompts or secrets) in `.agent-telemetry.jsonl` so routing adapts empirically.

---

## 6. Anti-Patterns to Avoid

1. **Parallel bots without locked contracts or isolated worktrees:** causes silent integration debt and file-overwrite races.
2. **2-file micro-folders with compact changelogs:** drives cross-folder edges to `80%` and blinds the agent to `5/6` silent integration failures.
3. **Loading every tool, rule, and MCP into every turn:** inflates token cost and dilutes instruction following.
4. **Treating `exit=0` or mock PASS as M3:** always verify on the actual target environment.
5. **Blind retries on non-deterministic complaints:** stop after 2–3 attempts and request reference inputs, samples, or a tighter 4-line DoD.
