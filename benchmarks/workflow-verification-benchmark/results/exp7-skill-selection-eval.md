# Canonical Skill Owners + Thin `AGENTS.md` + On-Demand `rules/<task>.md` Acceptance (`exp7`)

- Run timestamp: `2026-12-24T01:26:22.780Z`
- Method: direct comparison between the **BEFORE** snapshot (backup `2026-12-24-canonical-skills-thin-rules`) and **AFTER** (live system) across **40 real-world prompts** + **10 rule-pointer scenarios**.

## 1. Measured Context Load Reduction
| Component | Before | After | Reduction |
|---|---:|---:|---:|
| `AGENTS.md` (always loaded every turn) | 10,342 B (~4,478 tok) | **3,507 B (~1,562 tok)** | **-66.1%** |
| `workflows.md` | 22,799 B | **1,209 B** | **-94.7%** |
| Shared skill pool | 47 skills | **43 skills** (WSL: **42**, 0 plugin duplicates) | **-4 skills** |
| Total `description` metadata | 13,685 B (~4,783 tok) | **10,171 B (~3,705 tok)** | **-25.7%** |

## 2. Agent Skill Selection (40 prompts: A=merged, B=shortened, C=traps, D=core)
| Metric | Before (47 skills) | After (43 canonical skills) | Change |
|---|---:|---:|---|
| Top-1 Accuracy | 40/40 (100%) | **40/40 (100%)** | +0 |
| Top-3 Recall | 40/40 (100%) | **40/40 (100%)** | +0 |
| Collision (top2 >= 0.75 * top1) | 0/40 (0%) | **0/40 (0%)** | +0 |
| False-positive traps (Top-1/Top-2) | 1/8 | **1/8** | +0 |

### Top-1 Misses in AFTER (0)
- No Top-1 misses.

### Near-Collision Pairs (margin >= 0.75) in AFTER (0)
- No near-collision pairs.

## 3. Routing Accuracy for `rules/<task>.md` from Thin `AGENTS.md`
- Correct rule-file routing: **10/10 (100%)**
- Average `rules/<task>.md` size: **4,035 B** (instead of reading `workflows.md` at 22,799 B).
