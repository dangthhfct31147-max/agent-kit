# Post-Adoption Evaluation: 3-Client Hybrid Routing

- Run timestamp: `2026-12-24T01:06:08.190Z`
- Tested directly against live `route-hybrid-workflow.mjs` and `validate-handoff.mjs`

## 1. Context Load Cost of `AGENTS.md`
| Before (backup) | After (adopted) | Delta | % of 24,000 B cap |
|---:|---:|---:|---:|
| 9,943 B (4,321 tok) | 10,342 B (4,478 tok) | +399 B (+157 tok) | 43.1% |

## 2. A/B Evaluation Across 12 Project Scenarios (Portfolio Total)
| Policy | Total Tokens | Total Wait Rounds | Expected Defects | File Collision Risk (race) |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (old 2 files/folder) | 1,106,433 | 624 | 71.94 | 0 |
| Baseline B: 3 Clients always parallel on same repo | 689,682 | 140 | 17.5 | 5 |
| **New system (`route-hybrid-workflow.mjs`)** | **553,689** | **152** | **5.03** | **0** |

- Routing accuracy: **12/12** scenarios.
- Unsafe parallel configurations blocked: **3/3**.
- Savings vs. Micro Seq-Reset: **-50.0% tokens**, **-75.6% wait rounds**, **-93.0% expected defects**.
- Savings vs. Naive 3-Client parallel: **-19.7% tokens**, **-71.3% expected defects**, race incidents **5 → 0**.

### Breakdown of 12 Scenarios
| ID | Scenario | Expected | Actual | Match | Micro (tok) | Naive 3C (tok) | Adopted (tok) |
|---|---|---|---|---|---:|---:|---:|
| S01 | Small landing page (12 files) | `hybrid-seq` | `hybrid-seq` | PASS | 8,311 | 10,258 | 6,898 |
| S02 | Medium feature (24 files) | `hybrid-seq` | `hybrid-seq` | PASS | 17,144 | 18,025 | 11,863 |
| S03 | Medium CRUD app (36 files, 6 mod) | `hybrid-seq` | `hybrid-seq` | PASS | 25,120 | 18,718 | 16,846 |
| S04 | 80-file prototype, 30% churn | `hybrid-seq` | `hybrid-seq` | PASS | 77,879 | 60,258 | 43,416 |
| S05 | 96-file refactor, 20% churn | `hybrid-seq` | `hybrid-seq` | PASS | 91,348 | 78,850 | 47,397 |
| S06 | 72-file pipeline, linear DAG (w=1) | `hybrid-seq` | `hybrid-seq` | PASS | 55,903 | 34,926 | 32,453 |
| S07 | Large 96-file app, unlocked contracts | `hybrid-seq` | `hybrid-seq` | PASS | 79,866 | 53,498 | 44,852 |
| S08 | Large 120-file app, ready, 1-client preferred | `single-client-subagent` | `single-client-subagent` | PASS | 110,419 | 84,202 | 57,487 |
| S09 | Large 128-file app, wants 3 clients, missing worktrees | `single-client-subagent` | `single-client-subagent` | PASS | 116,363 | 86,922 | 60,112 |
| S10 | Large 128-file app, wants 3 clients, missing integrator | `single-client-subagent` | `single-client-subagent` | PASS | 116,363 | 61,872 | 60,112 |
| S11 | Stable 128-file monorepo, all 4 locks satisfied | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 116,363 | 61,872 | 58,572 |
| S12 | Stable 240-file platform, all 4 locks satisfied | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 291,354 | 120,281 | 113,681 |

## 3. E2E Dry-Run on a Real Git Repo (3-Client Handoff + Worktree Gate)
- Flow 1 (`hybrid-seq` Codex → Cursor → Antigravity): Codex handoff **PASS**, Cursor handoff **PASS**, Antigravity app test **PASS**.
- Flow 2 (`3-client-parallel-worktree` safety gate): Blocked when missing 3 worktrees **PASS**, validator blocked missing locks **PASS**, detected `git worktree list` = **3**, allowed with all 4 locks **PASS**, validator passed complete checkpoint **PASS**.

## 4. Backward Compatibility on Live Project Checkpoint
- `kali-ai/.agent-handoff.md`: exists=`true`, lines=`21`, status=**PASS**.
