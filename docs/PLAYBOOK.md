# Agentic Coding Playbook (AI Engineer Field Guide)

Distilled from real optimization runs across **Codex**, **Antigravity**, and **Cursor** from Dec 19–24, 2026. Every recommendation is backed by numbers recorded in the reports and benchmark suite in this repository.

---

## 1. 3-Tier Context Architecture & Progressive Disclosure

Loading every rule, skill, and MCP schema into every chat turn dilutes context, overflows customization budgets (20,000 tokens in Antigravity), and degrades skill selection accuracy.

**Verified 3-tier model:**
1. **Tier 1 — Thin global core (`AGENTS.md`):** keeps only invariants, hard thresholds, and on-demand pointers.
   - Reduced from `10,342 B (~4,478 tok)` → **`3,507 B (~1,562 tok)`** (`-66.1%`), then further compressed into a thin DSL with a warning threshold at `2,500 B`.
   - `workflows.md` dropped from `22,799 B` → **`1,209 B`** (`-94.7%`).
   - `exp7` verification kept Top-1 skill selection at **`40/40 (100%)`** and rule-pointer routing at **`10/10 (100%)`**.
2. **Tier 2 — On-demand rules and skills (`rules/*.md`, `SKILL.md`):** opened only when the task matches.
   - Split `references/` out of 3 heavy skills: `humanizer` (`-74.3%`), `emil-design-eng` (`-78.9%`), `diagram-design` (`-75.6%`).
   - Kept **1 canonical skill owner** per major process to eliminate conflicts (`duplicateGroups: 122 → 1`).
3. **Tier 3 — Trim plugin and MCP bloat:**
   - Soft-disabled unused plugins in Antigravity WSL (`canva`, `cloudflare`, `gemini-api`, `clerk`, `railway`, etc.), lowering the budget from over 20k to **`~4,685 / 20,000 tok`** (`enabledPluginSkills: 36 → 14`).
   - Cursor enables only **7–8 core MCP servers** (down from `23/23`), disabling heavy unused schemas by default.

---

## 2. Empirical Agentic Workflow Findings

From the reproducible suite [`benchmarks/workflow-verification-benchmark/`](../benchmarks/workflow-verification-benchmark/results/summary.md):

### 2.1. Folder Cohesion (`webapp-micro` 2 files/folder vs. `webapp-cohesive` 3 folders)
| Metric | `webapp-micro` (8 folders × 2 files) | `webapp-cohesive` (3 folders) |
|---|---:|---:|
| Cross-folder dependency edges | 8 / 10 (**80.0%**) | 2 / 7 (**28.6%**) |
| Cross-module Recall@3 (local BM25 RAG) | 36.1% | **66.7%** |
| Cross-module Precision@3 (with contract + deps) | 33.3% | **61.1%** |

### 2.2. Fault Injection (6 real cross-module integration faults)
- **Local unit tests PASS: 6/6**, yet **integration tests FAIL: 6/6** (**5/6 silent failures** with no runtime crash).
- `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY` caught only **1/6 faults** (**83.3%** blind spot).
- `GLOBAL_RULES + CHANGELOG_DETAILED` caught **6/6**, at nearly 3× the context cost (`187` vs. `71` tokens/module).
- **Locking `contracts/contracts.mjs` before coding blocked 6/6 faults immediately.**

### 2.3. Scale `N` & Folder Granularity (Exp3 calibrated from Exp1–Exp2)
- At `N = 64` modules (80% cache hit), `Single-Context` consumes `409,434 tok`, `Seq-Reset (Compact)` consumes `116,364 tok`, and `Subagent (Contract+DAG)` consumes **`99,429 tok`** in `19` rounds instead of `65`.
- For `N <= 16`, `Seq-Reset` stays simpler with lower overhead. At a fixed 64 files, **2 files/folder** incurs `6.65x` overhead (`85.0%` cross-edges), whereas **8 files/folder** drops overhead to **`1.28x`** (`44.7%` cross-edges).

> **Core takeaway:** Avoid both micro-folders (2 files/folder) and unbounded single-context chats. The default sweet spot is **cohesive 4–8 file modules + locked `contracts/` and tests first + context reset per module**.

---

## 3. Multi-Client Orchestration (Codex + Antigravity + Cursor)

From [`hybrid-3client-adoption-2026-12-24.md`](../reports/hybrid-3client-adoption-2026-12-24.md):

| Policy (12 portfolio scenarios) | Total Tokens | Total Wait Rounds | Expected Defects | File Collision Risk |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 files/folder) | 1,106,433 | 624 | 71.94 | 0 |
| Baseline B: 3 clients always parallel on same repo | 689,682 | 140 | 17.50 | 5 |
| **New router (`route-hybrid-workflow.mjs`)** | **553,689** | **152** | **5.03** | **0** |

- Saves **`-50.0%` tokens**, **`-75.6%` wait rounds**, and **`-93.0%` expected defects** versus Micro Seq-Reset.
- Routes **`12/12`** scenarios accurately and blocks **`3/3`** unsafe parallel runs.

**4 orchestration principles:**
1. **Default to `hybrid-seq`:** one primary agent works through 4–8 file modules and hands off via `.agent-handoff.md`.
2. **Self-measuring router (`route-hybrid-workflow.mjs`):** inspects `gitChurn`, builds JS/TS + Python import graphs (Tarjan SCC), verifies contract tests, and checks telemetry before recommending `single-client-subagent` or `3-client-parallel-worktree`.
3. **Client-agnostic handoff:** assign steps by **role + `fallback` chain** (never hard-pin a single client) so takeovers succeed when a client is unavailable.
4. **2-phase orchestrator & model tiering:** Plan (read-only) → Execute; `Scout` (light model for search/triage/lint), `Builder` (locked modules), `Architect` (plan/contracts/review).

---

## 4. Quality Discipline & Closed Feedback Loops

- **M1–M4 evidence ladder:**
  - `M1`: valid diff or re-read structure.
  - `M2`: unit, integration, or contract tests PASS (mocks cap at M2).
  - `M3`: verified live on the actual client or target runtime.
  - `M4`: before/after measurement under identical conditions (same cache state, same inputs).
- **Fresh-Context Evaluator (fail-closed):** for large changes (`>= 10` files), UI changes, or releases, isolate a read-only reviewer in a clean context that defaults to `FAIL` when evidence is missing.
- **24 regression cases & `auto-regression-loop.mjs`:**
  - Every product bug adds a regression test plus a control test (reproduce before fixing).
  - When git history repeats `fix`/`revert` `>= 2` times (verified with hunk-overlap) or the user requests revisions `> 2` times, stop blind retries and classify as `agent_regression`, `human_collaboration_needed`, or `mixed`.
- **Preventing UI AI slop:** install 5 practical web reference groups (`landing`, `form`, `dashboard`, `store`, `docs`) and request reference screenshots/URLs when visual taste is the bottleneck.
- **Single-entrypoint dispatcher (`agent-ops.mjs`):** combines `status | route | handoff | loop | rollback | profile | sync-telemetry | log-run` so agents pick the right command without requiring users to memorize separate scripts.

---

## 5. Logistics Optimization (Cost / Speed / Accuracy)

5 levers implemented in the system ([Antigravity run 04](../runs/antigravity/04-2026-12-24-agentic-coding-innovation-evaluation.md)):
1. **Preserve Prompt Cache:** keep static rules and contracts at the prompt head; warn when `AGENTS.md` exceeds `2,500 B`.
2. **Trim heavy MCP schemas:** disable infrequently used MCP servers per client by default.
3. **Model tiering (`modelTierPlan`):** avoid using the most expensive model for skimming, linting, or file searches.
4. **Hunk-overlap & anti-false-positive checks:** avoid noisy alerts when scanning git churn and regression loops.
5. **Cross-WSL/Windows telemetry (`telemetry-store.mjs`):** unify metrics in `state/telemetry.jsonl` so routing decisions use real execution data.

---

## 6. Anti-Patterns to Avoid

1. **Running 30 parallel bots overnight without locked contracts or worktrees:** creates large integration debt and file-overwrite races.
2. **2-file micro-folders with compact changelogs:** drives cross-folder edges to `80%` and blinds the agent to `5/6` silent integration failures even when unit tests pass.
3. **Installing skills and MCPs on a "more is better" mindset:** overflows metadata token budgets, degrades skill selection, and produces generic AI-slop output.
4. **Mistaking `exit=0` or a successful file write for M3:** always verify readable output and real loading behavior on the target client (lesson from writing `skills.json` to Windows while Antigravity ran in WSL).
5. **Blind edits without a baseline:** always capture a private backup + SHA-256 + `restore.mjs --check` before sweeping or syncing the ecosystem.
