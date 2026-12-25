# Hybrid Multi-Client Router — 12-Scenario Portfolio Evaluation

- Generated at: `2026-12-25T02:51:40.593Z`
- Sources tested directly: `tools/route-hybrid-workflow.mjs` and `tools/validate-handoff.mjs`

## 1. Portfolio Totals (12 Scenarios)
| Policy | Total Tokens | Wait Rounds | Expected Defects | File Collision Risk |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 files/folder) | 1106433 | 624 | 71.94 | 0 |
| Baseline B: 3 Clients always parallel on shared tree | 689682 | 140 | 17.5 | 5 |
| **`agent-kit` Router (`route-hybrid-workflow.mjs`)** | **553689** | **152** | **5.03** | **0** |

- Routing accuracy: **12/12** scenarios.
- Unsafe parallel configs blocked: **3/3**.
- Savings vs. Micro Seq-Reset: **-50.0% tokens**, **-75.6% wait rounds**, **-93.0% expected defects**.
- Savings vs. naive parallel 3-client: **-19.7% tokens**, **-71.3% expected defects**, collision incidents **5 → 0**.

## 2. Scenario Breakdown
| ID | Scenario | Expected | Actual | Match | Micro (tok) | Naive 3C (tok) | Router (tok) |
|---|---|---|---|---|---:|---:|---:|
| S01 | Small landing page (12 files) | `hybrid-seq` | `hybrid-seq` | PASS | 8311 | 10258 | 6898 |
| S02 | Medium feature (24 files) | `hybrid-seq` | `hybrid-seq` | PASS | 17144 | 18025 | 11863 |
| S03 | Medium CRUD app (36 files, 6 mod) | `hybrid-seq` | `hybrid-seq` | PASS | 25120 | 18718 | 16846 |
| S04 | Prototype (80 files, churn 30%) | `hybrid-seq` | `hybrid-seq` | PASS | 77879 | 60258 | 43416 |
| S05 | Refactor (96 files, churn 20%) | `hybrid-seq` | `hybrid-seq` | PASS | 91348 | 78850 | 47397 |
| S06 | Sequential pipeline (72 files, w=1) | `hybrid-seq` | `hybrid-seq` | PASS | 55903 | 34926 | 32453 |
| S07 | Large app (96 files, unlocked contracts) | `hybrid-seq` | `hybrid-seq` | PASS | 79866 | 53498 | 44852 |
| S08 | Large app (120 files, 1-client mode) | `single-client-subagent` | `single-client-subagent` | PASS | 110419 | 84202 | 57487 |
| S09 | Large app (128 files, missing worktrees) | `single-client-subagent` | `single-client-subagent` | PASS | 116363 | 86922 | 60112 |
| S10 | Large app (128 files, missing integrator) | `single-client-subagent` | `single-client-subagent` | PASS | 116363 | 61872 | 60112 |
| S11 | Monorepo (128 files, stable, 4 locks) | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 116363 | 61872 | 58572 |
| S12 | Platform (240 files, stable, 4 locks) | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 291354 | 120281 | 113681 |

## 3. E2E Git Handoff & 3-Worktree Safety Gate
- Flow 1 (`hybrid-seq` Codex → Cursor → Antigravity): Codex handoff **PASS**, Cursor handoff **PASS**, app integration test **PASS**.
- Flow 2 (`3-client-parallel-worktree` safety gate): blocked without 3 worktrees **PASS**, validator blocked missing locks **PASS**, detected worktrees = **3**, allowed with 4 locks **PASS**, validator passed complete parallel handoff **PASS**.
