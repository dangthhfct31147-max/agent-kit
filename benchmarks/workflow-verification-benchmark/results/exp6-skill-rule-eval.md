# Skill & Rule Architecture Audit Experiment (exp6)

- Run timestamp: `2026-12-24T01:12:48.498Z`
- Scope: **Read-only** audit of the live system (47 shared skills, `AGENTS.md`, `workflows.md`, WSL plugins). No system files modified.

## 1. Live System Audit
- Total shared skills: **47** (total `description`: **13,685 B**, always-loaded ~**4,783 tokens**).
- Enabled plugin skills (WSL): **36**; direct name overlap with shared pool: **use-railway (plugin: railway)**.
- `AGENTS.md`: **10,342 B** (~**4,478 tokens**), of which content **scoped to narrow single domains** occupied **3,381 B (32.7%)** across `11` lines.
- `workflows.md`: **22,799 B** (~**9,852 tokens**).

### Top Skill Pairs by Semantic/Keyword Overlap (TF-IDF Cosine on `name + desc`)
| Skill A | Skill B | Cosine Sim |
|---|---|---:|
| `industry-safety-review` | `technical-design-review` | 0.389 |
| `causal-evidence-review` | `evidence-research` | 0.365 |
| `evidence-research` | `technical-design-review` | 0.333 |
| `optimize-with-baseline` | `technical-design-review` | 0.331 |
| `analytical-report-review` | `technical-design-review` | 0.327 |
| `analytical-report-review` | `industry-safety-review` | 0.309 |
| `evidence-research` | `optimize-with-baseline` | 0.295 |
| `industry-safety-review` | `optimize-with-baseline` | 0.291 |
| `technical-design-review` | `verify-app-flow` | 0.291 |
| `analytical-report-review` | `evidence-research` | 0.271 |

### Skills with `description > 400 B` (7 skills)
- `diagram-design`: **1,002 B**
- `use-railway`: **956 B**
- `agent-browser`: **846 B**
- `planning-with-files`: **673 B**
- `winui-app`: **532 B**
- `code-review`: **419 B**
- `security-threat-model`: **412 B**

### Skills with `SKILL.md > 15 KB` (9 skills)
- `diagram-design`: **39,082 B** (~13,746 tokens)
- `humanizer`: **33,628 B** (~10,766 tokens)
- `playwright-interactive`: **31,711 B** (~10,248 tokens)
- `use-railway`: **28,726 B** (~9,369 tokens)
- `emil-design-eng`: **27,918 B** (~9,216 tokens)
- `evaluation`: **17,113 B** (~5,126 tokens)
- `planning-with-files`: **16,840 B** (~5,874 tokens)
- `redesign-existing-projects`: **15,238 B** (~5,024 tokens)
- `war-room`: **15,226 B** (~4,812 tokens)

## 2. Real BM25 Routing Benchmark on 24 Prompts (8 Task Groups)
| Architecture | Skills | Always-on meta (tok) | Top-1 Acc | Top-3 Recall | Collision (top2>=0.75*top1) | Reads/task | Body tok/task |
|---|---:|---:|---:|---:|---:|---:|---:|
| Current (47 shared skills) | 47 | 4,783 | 100.0% | 100.0% | 4.2% | 1.6 | 4,983 |
| Extreme: 1 sub-step = 1 skill | 65 | 3,847 | 58.3% | 66.7% | 33.3% | 4 | 9,254 |
| Extreme: 1 task = 1 mega-skill | 8 | 256 | 66.7% | 83.3% | 4.2% | 1 | 4,561 |
| Proposed: 1 canonical owner/process + trimmed desc | 42 | 2,972 | 100.0% | 100.0% | 0.0% | 1.25 | 2,153 |

## 3. Comparison of 3 Rule Architectures (10-Turn Session on 1 Task)
| Rule Architecture | Always-on (tok/turn) | On-demand (tok/task) | Total 10 turns (tok) | Fan-out on global edit | 3-client consistency |
|---|---:|---:|---:|---:|---:|
| Current: AGENTS.md (10.3 KB) + workflows.md (20.5 KB) | 4,478 | 4,433 | 49,213 | 1 file | 100% |
| Split: 10 independent rule files (1 task = 1 rule) | 7,827 | 2,609 | 78,270 | 10 files | 33% |
| Proposed: 1 thin AGENTS.md + on-demand `rules/<task>.md` | 3,234 | 580 | 32,920 | 1 file | 100% |
