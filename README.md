<p align="center">
  <img src="assets/hero-banner.svg" alt="agent-kit — Agentic Coding architecture, routing, and benchmarks for Antigravity, Codex, and Cursor" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml"><img src="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-v24%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js v24+" />
  <img src="https://img.shields.io/badge/Dependencies-0-0EA5E9?style=flat-square" alt="0 Dependencies" />
  <img src="https://img.shields.io/badge/Clients-Antigravity%20%7C%20Codex%20%7C%20Cursor-1E293B?style=flat-square" alt="Clients: Antigravity | Codex | Cursor" />
  <img src="https://img.shields.io/badge/Evidence-M1--M4-10B981?style=flat-square" alt="Evidence M1-M4" />
  <img src="https://img.shields.io/badge/Archive-9%20Runs%20%C2%B7%209%20Reports-6366F1?style=flat-square" alt="Archive: 9 Runs · 9 Reports" />
</p>

<p align="center">
  <a href="#standout-capabilities">Standout Capabilities</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#measured-results">Measured Results</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#repository-structure">Repository Structure</a> ·
  <a href="#safety-and-reproducibility">Safety</a> ·
  <a href="#contributing-and-license">License</a>
</p>

---

**`agent-kit`** (originating from the `optimizing-agentic-coding` workspace) archives, standardizes, and empirically verifies agentic coding optimization runs from **Dec 19–24, 2026** across **Codex**, **Antigravity**, and **Cursor**. It packages four artifacts AI Engineers can put to work immediately: a field playbook, zero-dependency Node.js CLI tools, a reproducible benchmark suite, and a redacted configuration snapshot.

## Standout Capabilities

| Capability | Problem Addressed | Key Measured Outcome | Tool / Reference |
|---|---|---|---|
| 3-Tier Context Architecture | Token budget truncation and diluted skill selection | `AGENTS.md` `-66.1%`, `workflows.md` `-94.7%`, Top-1 skill `40/40` | [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) |
| Self-Measuring Multi-Client Router | Over-fragmented folders or conflicting parallel edits | `-50.0%` tokens, `-93.0%` expected defects, `3/3` risky runs blocked | [`route-hybrid-workflow.mjs`](snapshots/agent-tooling-2026-12-24/tools/route-hybrid-workflow.mjs) |
| Unified `agent-ops.mjs` Entrypoint | Scattered scripts across WSL and Windows | 9 commands in 1 CLI; dry-run by default for writes | [`agent-ops.mjs`](snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs) |
| Contract-First & 2-Phase Orchestrator | Silent integration bugs slipping past local unit tests | `contracts.mjs` blocks `6/6` cross-module faults (`5/6` silent) | [`benchmark`](benchmarks/workflow-verification-benchmark/results/summary.md) |
| Regression Loop & M1–M4 Verification | Blind retry loops and mock-based false PASS reports | Technical vs. human triage, 24 regression cases, read-only gate | [`auto-regression-loop.mjs`](snapshots/agent-tooling-2026-12-24/tools/auto-regression-loop.mjs) |
| Handoff & Zero-Dep Project Harness | Single-client lock-in on quota limits or long runs | Role + `fallback` handoff, fail-closed `feature_list.json`, 3-strike | [`project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) |

### 1. 3-Tier Context Architecture (Progressive Disclosure)
- The global core `AGENTS.md` holds only invariants and on-demand pointers (`10,342 B → 3,507 B`, `-66.1%`). `workflows.md` dropped from `22,799 B → 1,209 B` (`-94.7%`).
- Heavy rules and `SKILL.md` files split detailed material into `references/` (`-74.3%` to `-78.9%` tier-2 size reduction).
- Skill manifests across 6 roots dropped from `420 → 116 → 114` (`-72%`), and `duplicateGroups` dropped from `122 → 1` (`-99%`).
- Post-adoption evaluation (`exp7`) kept Top-1 skill selection at `40/40 (100%)` and rule routing at `10/10 (100%)`, bringing Antigravity WSL plugin budget down to `~4,685 / 20,000 tok`.

### 2. Self-Measuring Multi-Client Router (`route-hybrid-workflow.mjs`)
- Measures 14-day `gitChurn`, builds a static JS/TS + Python dependency graph (Tarjan SCC cycle detection and `dagWidth`), runs contract tests fail-closed, and reads telemetry from `state/telemetry.jsonl`.
- Selects between `hybrid-seq` (default, cohesive 4–8 file modules), `single-client-subagent` (`> 6` modules, `churn < 15%`, `dagWidth >= 2`), and `multi-client-parallel-worktree` (enforcing 4 hard locks: frozen contracts, separate git worktree per client, disjoint file ownership, and a single Integrator).
- Handles unavailable clients via `--available-clients` and `--exclude-clients`. Across 12 portfolio scenarios, the router achieved `12/12` accuracy and blocked `3/3` unsafe parallel configurations.

### 3. Unified Entrypoint (`agent-ops.mjs`)
- Consolidates 9 operations (`status`, `route`, `handoff`, `loop`, `rollback`, `profile`, `sync-telemetry`, `log-run`, `list-backups`) into a single Node.js script that runs on both WSL and Windows.
- Read-only commands execute immediately. Mutating commands (`rollback --apply`, `profile --apply`) default to dry-run / `--check` and require explicit confirmation.

### 4. Contract-First, 2-Phase Orchestrator & Model Tiering
- In the fault-injection benchmark, `6/6` cross-module faults passed local unit tests while failing integration tests (`5/6` silently with no runtime crash). Compact changelogs caught only `1/6` faults; locking `contracts/contracts.mjs` first blocked `6/6`.
- Tasks touching 3+ files or carrying cross-module risk split into **Phase 1: Plan (read-only) → Phase 2: Execute**, paired with model tiering (`Scout` for search/lint, `Builder` for locked modules, `Architect` for design/contracts/review) to preserve Prompt Cache stability.

### 5. Automated Regression Loop & M1–M4 Verification
- `auto-regression-loop.mjs` combines repeated `fix`/`revert` commits (`>= 2`), Git hunk-overlap (`>= 3` edits to the same 15-line region), and repeated user revisions (`> 2`) to halt blind retries. It separates `agent_regression` (drafting test stubs mapped to 24 `codex-regression` cases) from `human_collaboration_needed` (for example, UI aesthetics requiring reference images or URLs).
- The **M1–M4** evidence ladder ([`check.mjs`](snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs)) prevents mock runs from reporting a live PASS (mocks cap at M2). Changes affecting `>= 10` files, UI, or releases require a **Fresh-Context Read-Only Evaluator** defaulting to `FAIL`.

### 6. Client-Agnostic Handoff & Zero-Dependency Project Harness
- `.agent-handoff.md` (`<= 60` lines) assigns steps by role and `fallback` chain rather than hard-pinning one client, supporting clean takeovers across Antigravity, Codex, and Cursor.
- [`templates/project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) provides `AGENTS.md.template`, fail-closed `feature_list.json`, `init.sh`, `post-edit-check.mjs`, and `ralph-runner.sh` with `main`-branch protection, tamper guards, and a 3-strike circuit breaker.

## Architecture

```mermaid
flowchart LR
    DoD["Request & 4-Line DoD"] --> Plan["Phase 1: Read-Only Plan + agent-ops route"]
    Plan --> Contract["Lock contracts/ & Tests"]
    Contract --> Exec["Phase 2: Execute (hybrid-seq 4-8 files)"]
    Exec --> Verify["M1-M4 Checks & Read-Only Evaluator"]
    Verify --> Handoff["Handoff / Telemetry"]
    Exec -->|"Stuck >= 2x / Repeated Fix"| Loop["Re-plan or agent-ops loop"]
    Loop --> Plan
```

## Measured Results

Figures taken directly from the Dec 22–24, 2026 acceptance reports and [`benchmarks/workflow-verification-benchmark/results/summary.md`](benchmarks/workflow-verification-benchmark/results/summary.md):

| Metric | Before | After | Change |
|---|---:|---:|---:|
| Skill manifests (6 roots, `inventory.mjs`) | 420 | 116 → 114 | **-72%** |
| Duplicate skill groups (`duplicateGroups`) | 122 | 1 | **-99%** |
| Skill metadata (`metadataChars`) | 138,465 | 27,625 | **-80%** |
| `AGENTS.md` (always-loaded core) | 10,342 B | 3,507 B | **-66.1%** |
| `workflows.md` | 22,799 B | 1,209 B | **-94.7%** |
| Antigravity WSL plugin budget | >20,000 tok (truncated) | ~4,685 / 20,000 tok | **No truncation** |
| `route-hybrid-workflow.mjs` (12 scenarios) | 1,106,433 tok (Micro) | **553,689 tok** | **-50.0% tok, -93.0% defects** |
| Config issues (`inventory.mjs`) | 16 | **0** | **Dead junctions removed** |
| Fault injection (6 cross-module bugs) | 1/6 (Compact log) | **6/6** (`contracts.mjs`) | **0% blind spots** |

## Usage

**Prerequisites:** Node.js `v24+` and Git (0 external dependencies). Commands work identically on WSL/Linux and Windows PowerShell.

### 1. Reproduce the Empirical Benchmark

Run all unit/integration tests and the 3 experiments (Exp1 token/DAG/BM25 RAG, Exp2 fault injection, Exp3 scale and granularity sweep):

```bash
cd benchmarks/workflow-verification-benchmark
node --test tests/webapp.test.mjs && node run-all.mjs
```

Outputs are written to [`benchmarks/workflow-verification-benchmark/results/summary.md`](benchmarks/workflow-verification-benchmark/results/summary.md) and `results/report.json`.

### 2. Daily Operations via `agent-ops.mjs`

Run directly from the repository snapshot (or substitute `~/.agent-tooling/tools/agent-ops.mjs` if installed globally):

```bash
OPS=snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs

# Show commands and flags
node "$OPS" --help

# Summarize repo progress (feature_list / task_plan / handoff / git)
node "$OPS" status --repo .

# Route workflow & suggest model tiers (supports filtering available clients)
node "$OPS" route --repo . --exclude-clients codex

# Detect repeated git/hunk/chat loops to stop blind retries
node "$OPS" loop --repo . --days 30

# Inspect Cursor MCP profile (read-only by default)
node "$OPS" profile show

# Validate handoff checkpoint
node "$OPS" handoff .agent-handoff.md
```

| Command | Purpose | Default Mode |
|---|---|---|
| `status` | Live progress summary from `feature_list.json`, `task_plan.md`, `.agent-handoff.md`, and `git status` | Read-only |
| `route` | Measure `gitChurn`, build DAG, run contract checks, and recommend mode plus `modelTierPlan` | Read-only |
| `handoff` | Validate `.agent-handoff.md` and resolve takeover via `--resolve-for <client>` | Read-only |
| `loop` | Scan repeated `fix`/`revert` commits, hunk-overlap, and chat history; classify `agent_regression` vs. `human_collaboration_needed` | Read-only |
| `list-backups` | List available backups containing `restore.mjs` | Read-only |
| `rollback` | Restore from a backup snapshot | Dry-check (`--apply` needs confirmation) |
| `profile` | View or switch Cursor MCP profiles (`coding`, `ui`, `deploy`, `full`) | Dry-run (`--apply` needs confirmation) |
| `sync-telemetry` | Sync anonymized Codex session metrics into `state/telemetry.jsonl` | Writes telemetry |
| `log-run` | Append a single run outcome record to telemetry | Writes telemetry |

### 3. Feature Updates with the 4-Line DoD Prompt

Start large feature requests with a 4-line Definition of Done so the agent locks scope during Phase 1:

```text
Goal: <specific output and target repository>
Scope: <allowed files or modules>
Done when: <tests, verifier command, or UI flow that must PASS>
Out of scope: <files or behavior not to touch>
```

For changes spanning 3+ files, the agent plans read-only first, locks `contracts/` and tests when module boundaries change, edits in cohesive 4–8 file batches, stops to re-plan after 2 stuck attempts, and writes `.agent-handoff.md` when switching modules or clients.

### 4. Bootstrap Project Harness for a New Repository

Copy the zero-dependency template into a target repository:

```bash
TARGET_REPO=/path/to/your-repo
cp -r snapshots/agent-tooling-2026-12-24/templates/project-harness/scripts "$TARGET_REPO/"
cp snapshots/agent-tooling-2026-12-24/templates/project-harness/AGENTS.md.template "$TARGET_REPO/AGENTS.md"
cp snapshots/agent-tooling-2026-12-24/templates/project-harness/feature_list.example.json "$TARGET_REPO/feature_list.json"
chmod +x "$TARGET_REPO/scripts/init.sh" "$TARGET_REPO/scripts/ralph-runner.sh"
```

Run the standard harness checks in the target repository:

```bash
bash scripts/init.sh
node scripts/validate-feature-list.mjs feature_list.json --summary
node scripts/post-edit-check.mjs --cmd "npm test" -- src/index.js
bash scripts/ralph-runner.sh --feature-file feature_list.json --dry-run
```

### 5. Verify Regression Evidence on M1–M4

```bash
# List all 24 sample regression cases
node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs --list

# Validate JSON evidence via stdin (mock live verification caps at M2 and exits 1)
echo '{"cases":[{"id":"media","target":3,"facts":{"playedMs":3000,"seek":true},"evidence":{"change":"diff video","test":{"pass":true,"ref":"fixture media"},"live":{"kind":"mock","pass":true,"ref":"simulator"}}}]}' \
  | node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs
```

| Level | Minimum Requirement |
|---|---|
| **M1** | `change` points to a diff or re-read file output |
| **M2** | `test.pass: true` with real command and output (mocks cap at M2) |
| **M3** | `live.kind: "real"`, `live.pass: true` on the actual target environment |
| **M4** | `before`/`after` metric comparison under identical conditions (`sameConditions: true`, `representative: true`) |

### 6. Open as an Antigravity Project & Export New Runs

Antigravity does not allow reassigning `projectId` for older chats, so the repository is tracked as a standard workspace on disk:
1. Open **Projects → Add Project** in the Antigravity App sidebar.
2. Select **`E:\Work\Local\Projects\optimizing-agentic-coding`** (WSL: `/mnt/e/Work/Local/Projects/optimizing-agentic-coding`).
3. Related Antigravity conversations are tagged **`optimizing-agentic-coding`**.

To archive new sessions, add entries to [`manifest.json`](manifest.json) and run:

```bash
node scripts/export-runs.mjs
```

## Repository Structure

```text
agent-kit/ (workspace: optimizing-agentic-coding)
├── assets/
│   └── hero-banner.svg                     # Self-contained SVG banner for README
├── docs/
│   ├── PLAYBOOK.md                         # AI Engineer playbook (context, workflow, routing, M1-M4)
│   └── TIMELINE.md                         # Timeline linking 9 runs, 9 reports, and benchmark
├── runs/
│   ├── antigravity/                        # 4 exported Antigravity sessions (Markdown)
│   └── codex/                              # 5 exported Codex sessions (merged rollouts)
├── reports/                                # 9 acceptance reports (Dec 22-24, 2026)
├── benchmarks/
│   └── workflow-verification-benchmark/    # Reproducible benchmark suite (Node.js v24, 0 dep)
├── snapshots/
│   └── agent-tooling-2026-12-24/           # Selective snapshot: rules, tools, templates, telemetry
├── scripts/
│   └── export-runs.mjs                     # Exporter reading manifest.json with secret redaction
├── manifest.json                           # Input source manifest
├── .github/workflows/ci.yml                # GitHub Actions CI (SVG, tests, CLI, secret scan)
├── LICENSE                                 # MIT License
├── CONTRIBUTING.md                         # Contribution workflow and local checks
├── SECURITY.md                             # Data safety policy and vulnerability reporting
└── AGENTS.md                               # Repository-level agent instructions
```

| Path | Description |
|---|---|
| [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) | 3-tier context, scale `N` tradeoffs, multi-client routing, M1–M4, and anti-patterns |
| [`docs/TIMELINE.md`](docs/TIMELINE.md) | Chronological links across 4 Antigravity runs, 5 Codex runs, 9 reports, and the benchmark |
| [`runs/antigravity/`](runs/antigravity/) | 4 Antigravity sessions exported from `transcript_full.jsonl` |
| [`runs/codex/`](runs/codex/) | 5 Codex sessions exported from rollout JSONL files |
| [`reports/`](reports/) | 9 acceptance reports from `.agent-tooling/reports/` |
| [`benchmarks/workflow-verification-benchmark/`](benchmarks/workflow-verification-benchmark/) | Source code, tests, and Exp1–Exp3 results *(test fixtures under `webapp-*` remain unchanged to preserve exact token/BM25 measurements)* |
| [`snapshots/agent-tooling-2026-12-24/`](snapshots/agent-tooling-2026-12-24/) | `AGENTS.md`, `rules/`, `templates/project-harness/`, `.mjs` tools, and `telemetry.jsonl` |
| [`scripts/export-runs.mjs`](scripts/export-runs.mjs) & [`manifest.json`](manifest.json) | Automated export script and source manifest |
| [`assets/hero-banner.svg`](assets/hero-banner.svg) | Vector banner for the repository homepage |

<details>
<summary><strong>3 Quick Reading Paths</strong></summary>

1. **Apply in 10 minutes:** read [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) → copy [`templates/project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) → run `agent-ops.mjs status` and `route`.
2. **Verify the numbers:** read [`benchmarks/workflow-verification-benchmark/README.md`](benchmarks/workflow-verification-benchmark/README.md) → run `node --test tests/webapp.test.mjs && node run-all.mjs` → compare with [`reports/hybrid-3client-adoption-2026-12-24.md`](reports/hybrid-3client-adoption-2026-12-24.md).
3. **Trace Dec 19–24 decisions:** start at [`docs/TIMELINE.md`](docs/TIMELINE.md) → open the matching session under [`runs/codex/`](runs/codex/) or [`runs/antigravity/`](runs/antigravity/).

</details>

## Safety and Reproducibility

- [`scripts/export-runs.mjs`](scripts/export-runs.mjs) is **read-only** against source directories (`~/.gemini/antigravity/brain/`, `~/.codex/sessions/`, `~/.agent-tooling/`, `~/.gemini/antigravity/scratch/`). It never modifies, moves, or deletes original histories.
- Exported files and snapshots pass through automatic secret redaction (`[REDACTED]`) for API keys, tokens, private keys, and CSRF tokens.
- Internal Antigravity databases and protobuf files are never edited directly.
- All `--apply` commands in `agent-ops.mjs` and every `git push` require explicit confirmation.

## Contributing and License

- Contribution workflow and pre-PR checks: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Security policy and leak reporting: [`SECURITY.md`](SECURITY.md).
- License: [`MIT License`](LICENSE).
