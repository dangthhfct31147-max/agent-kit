# Verification of the Hybrid Approach for 3-Agent Systems

- Integration tests (`webapp-micro`, `webapp-cohesive`, `webapp-hybrid`): **PASS**

## Exp4A — Direct Metrics: `webapp-hybrid` vs. `webapp-micro`
| Metric | `webapp-micro` (2 files/folder) | `webapp-hybrid` (4 files/folder + contracts) |
|---|---:|---:|
| Module folders | 8 | 3 |
| Cross-folder module edge ratio | 80.0% | 66.7% |
| Overall Recall@3 (BM25) | 68.1% | 95.8% |
| Overall Precision@3 (BM25) | 44.4% | 55.6% |
| Cross Recall@3 (BM25) | 36.1% | 91.7% |
| Cross Precision@3 (BM25) | 33.3% | 66.7% |

## Exp4B — Fault Injection on `webapp-hybrid`
- Structurally eliminated faults (same cohesive module): **3/6** (`F4`, `F5`, `F6`)
- Faults blocked immediately by `contracts/contracts.mjs`: **6/6**

## Exp4C — Fair Benchmark at Equal Code File Count (6 files/cohesive module)
| Files | Modules (Coh) | Micro Seq Compact (tok / rounds / def) | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) | Adaptive 3A |
|---:|---:|---|---|---|---|---|
| 16 | 3 | 10892 / 9 / 0.99 | 9371 / 4 / 0.06 | 10455 / 5 / 0.07 | 10239 / 5 / 0.07 | hybrid-seq (9371 / 4) |
| 32 | 6 | 22142 / 17 / 1.98 | 16846 / 7 / 0.1 | 18238 / 6 / 0.11 | 17806 / 6 / 0.11 | hybrid-seq (16846 / 7) |
| 64 | 11 | 48460 / 33 / 3.96 | 29802 / 12 / 0.2 | 31345 / 8 / 0.22 | 30553 / 8 / 0.22 | 3-agent-parallel (3W) (30553 / 8) |
| 128 | 22 | 116364 / 65 / 7.92 | 59995 / 23 / 0.4 | 60112 / 14 / 0.44 | 58528 / 10 / 0.44 | 3-agent-parallel (3W) (58528 / 10) |
| 256 | 43 | 313245 / 129 / 15.84 | 124309 / 44 / 0.78 | 115031 / 25 / 0.86 | 111935 / 17 / 0.86 | 3-agent-parallel (3W) (111935 / 17) |

## Exp4D — Stress Tests at F = 128 files
### Contract Churn (share of modules changing spec mid-run)
| Churn | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) |
|---:|---|---|---|
| 0% | 59995 / 23 / 0.4 | 60112 / 14 / 0.44 | 58528 / 10 / 0.44 |
| 15% | 64197 / 25 / 0.52 | 72455 / 17 / 0.9 | 72622 / 12 / 0.9 |
| 30% | 69799 / 27 / 0.68 | 84798 / 19 / 1.36 | 88826 / 15 / 1.36 |
| 50% | 75402 / 29 / 0.84 | 99821 / 22 / 1.98 | 107638 / 17 / 1.98 |

### Narrow DAG (effective parallel width cap)
| Max Parallel Width | Hybrid Seq rounds | 3A 1O+2W rounds | 3A 3W rounds | Speedup 3W vs Hybrid Seq |
|---:|---:|---:|---:|---:|
| 1 | 23 | 24 | 24 | 0.96x |
| 2 | 23 | 14 | 14 | 1.64x |
| 3 | 23 | 14 | 10 | 2.3x |

