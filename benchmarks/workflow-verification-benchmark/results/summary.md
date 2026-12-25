# Verification Report: Micro-folder Sequential Context Reset vs. Subagent

- Run timestamp: `2026-12-25T02:51:39.522Z`
- Node.js: `v24.22.3`
- Integration tests (`tests/webapp.test.mjs`): **PASS**

## 1. Exp1 — Direct Source Metrics, Dependency Graph, and BM25 Scoped RAG

### Measured Token Constants (BPE-like regex tokenizer)
| Component | Tokens |
|---|---:|
| `GLOBAL_RULES.md` | 698 |
| `contracts/contracts.mjs` | 1316 |
| Average 1 code file (`webapp-micro`) | 249 |
| Average 1 `rag-skill.md` file | 128 |
| `CHANGELOG_COMPACT.md` (total / per module) | 567 / 71 |
| `MEMORY_NOTES.md` | 215 |
| `CHANGELOG_DETAILED.md` (total / per module) | 1495 / 187 |
| Total code tokens (`webapp-micro` / `webapp-cohesive`) | 3990 / 3279 |

### Static Dependency Graph (static `import`)
| Metric | `webapp-micro` (8 folders x 2 files) | `webapp-cohesive` (3 folders) |
|---|---:|---:|
| Module folders | 8 | 3 |
| Code files | 16 | 10 |
| Total module edges (intra + cross) | 10 | 7 |
| Cross-folder edges | 8 | 2 |
| Cross-folder ratio | 80.0% | 28.6% |
| DAG critical path depth | 3 | 3 |
| Max parallel width | 5 | 1 |

### Scoped RAG Retrieval (real BM25, 12 queries: 6 intra + 6 cross)
| Retrieval mode | Overall Recall@3 | Overall Precision@3 | Intra Recall@3 | Cross Recall@3 | Cross Precision@3 |
|---|---:|---:|---:|---:|---:|
| Micro-folder local RAG | 68.1% | 44.4% | 100.0% | 36.1% | 33.3% |
| Cohesive-module local RAG | 83.3% | 44.4% | 100.0% | 66.7% | 50.0% |
| Contract + deps augmented RAG | 83.3% | 58.3% | 100.0% | 66.7% | 61.1% |

## 2. Exp2 — Fault Injection (6 Real Cross-Module Integration Faults)

- Local unit tests PASS: **6/6**
- Full-app integration tests FAIL: **6/6**
- Silent failures (no runtime crash): **5/6**
- Detectable from `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY`: **1/6** (blind rate: 83.3%)
- Detectable from `GLOBAL_RULES + CHANGELOG_DETAILED`: **6/6** (blind rate: 0.0%)
- Caught immediately by `contracts/contracts.mjs`: **6/6**

| Fault | Unit Pass | Integration Pass | Silent | Compact Log Enough? | Detailed Log Enough? | Contract Catches? |
|---|---|---|---|---|---|---|
| `F1_UNIT_MISMATCH` | YES | FAIL | YES | NO | YES | YES |
| `F2_SCHEMA_DRIFT` | YES | FAIL | NO | NO | YES | YES |
| `F3_EVENT_MISMATCH` | YES | FAIL | YES | YES | YES | YES |
| `F4_CROSS_CUTTING_TAX_ORDER` | YES | FAIL | YES | NO | YES | YES |
| `F5_CSS_ZINDEX_DOM_COLLISION` | YES | FAIL | YES | NO | YES | YES |
| `F6_RAG_LOCAL_BLINDNESS` | YES | FAIL | YES | NO | YES | YES |

## 3. Exp3 — Calibrated Model: Scale Sweep, Granularity Sweep & Sensitivity

### Scale Sweep (Total Effective Tokens = Effective Cost + Rework, Base cache 80%)
| N modules | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) | Rounds Seq vs DAG |
|---:|---:|---:|---:|---:|---:|---|
| 4 | 4590 | 5812 | 6043 | 6620 | 8636 | 5 vs 5 |
| 8 | 11926 | 10892 | 12176 | 12618 | 14694 | 9 vs 5 |
| 16 | 35051 | 22142 | 27004 | 25041 | 26791 | 17 vs 7 |
| 32 | 114974 | 48460 | 66716 | 49888 | 51003 | 33 vs 11 |
| 64 | 409434 | 116364 | 186350 | 99580 | 99429 | 65 vs 19 |

### Expected Integration Defects by Scale N
| N modules | Cross edges | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) |
|---:|---:|---:|---:|---:|---:|---:|
| 4 | 5 | 0.13 | 0.55 | 0.2 | 1.1 | 0.07 |
| 8 | 9 | 0.23 | 0.99 | 0.36 | 1.98 | 0.14 |
| 16 | 18 | 0.45 | 1.98 | 0.72 | 3.96 | 0.27 |
| 32 | 36 | 0.9 | 3.96 | 1.44 | 7.92 | 0.54 |
| 64 | 72 | 1.8 | 7.92 | 2.88 | 15.84 | 1.08 |

### Granularity Sweep (fixed 64 code files)
| Files/folder | Folders | Cross-edge ratio | Peak context (tok) | Gross input (tok) | Overhead ratio | Effective cost (tok) | Seq rounds |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | 32 | 85.0% | 4912 | 121968 | 6.65x | 50210 | 32 |
| 4 | 16 | 64.2% | 4319 | 60584 | 2.8x | 31248 | 16 |
| 8 | 8 | 44.7% | 4792 | 36348 | 1.28x | 23316 | 8 |
| 16 | 4 | 31.2% | 6544 | 25750 | 0.62x | 19644 | 4 |

### Sensitivity Check (crossover where Subagent Contract+DAG beats Seq-Reset Compact)
| Scenario | Crossover N* | N=64 Seq Compact | N=64 Seq Detailed | N=64 Subagent Loose | N=64 Subagent Contract+DAG |
|---|---:|---:|---:|---:|---:|
| Base (cache 80%, orch 180t, fix 2.5m) | 64 | 116364 | 186350 | 99580 | 99429 |
| Favorable to Seq-Reset (cache 90%, orch 400t, fix 1.5m) | none | 94277 | 146965 | 101742 | 101744 |
| Favorable to Subagent (cache 0%, orch 80t, fix 3.5m) | 32 | 265438 | 491382 | 133763 | 187279 |

---
*Method note: Exp1 and Exp2 measure source files and execute real tests directly. Exp3 uses constants from Exp1/Exp2 to model scale N and folder granularity (no live multi-LLM subagent calls).*
