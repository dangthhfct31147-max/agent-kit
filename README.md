<p align="center">
  <img src="assets/hero-banner.svg" alt="agent-kit — Contract-first routing, fail-closed harness, M1–M4 QA, and reproducible benchmarks for AI coding agents" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml"><img src="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-v20%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js v20+" />
  <img src="https://img.shields.io/badge/Dependencies-0-0EA5E9?style=flat-square" alt="0 Dependencies" />
  <img src="https://img.shields.io/badge/Clients-Antigravity%20%7C%20Codex%20%7C%20Cursor-1E293B?style=flat-square" alt="Clients: Antigravity | Codex | Cursor" />
  <img src="https://img.shields.io/badge/Evidence-M1--M4-10B981?style=flat-square" alt="Evidence M1-M4" />
</p>

<p align="center">
  <a href="#auto-deploy-with-one-prompt">Auto-Deploy Prompt</a> ·
  <a href="#why-agent-kit">Why agent-kit</a> ·
  <a href="#3-minute-quick-start">Quick Start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#reproducible-benchmarks">Benchmarks</a> ·
  <a href="#repository-structure">Structure</a> ·
  <a href="#contributing-and-license">License</a>
</p>

---

**`agent-kit`** is a **zero-dependency Node.js v20+ toolkit, rule set, skill pack, project harness, and empirical benchmark suite** for developers running AI coding agents across **Codex**, **Cursor**, **Claude Code**, and **Antigravity**. It replaces ad-hoc prompting with deterministic engineering guardrails that work identically on Linux, WSL, and Windows.

## Run One Now (30 Seconds)

Install a skill directly into Claude Code, Codex, Cursor, or Antigravity:

```bash
npx skills add https://github.com/dangthhfct31147-max/agent-kit/tree/main/skills/agent-kit-router
```

Or run the zero-dep CLI straight on this repo:

```bash
node tools/agent-ops.mjs route --repo .
node tools/agent-ops.mjs scope --repo . --scope "tools/**" --out-of-scope "benchmarks/**/webapp-*"
node tools/eval-skills.mjs
```

<p align="center">
  <img src="assets/terminal-demo.svg" alt="Real CLI output from agent-ops route, agent-ops scope, and eval-skills on agent-kit" width="100%" />
</p>

## Auto-Deploy with One Prompt

> [!TIP]
> **Let your agent configure `agent-kit` for you.** Paste the prompt below into **Claude Code**, **Codex**, **Cursor**, or **Antigravity** inside your target repository. It audits what you already have first, proposes a minimal non-destructive setup plan, and verifies the result with `agent-kit`'s built-in CLIs.

```text
Set up agent-kit (local path: <AGENT_KIT_DIR>, or inspect/clone https://github.com/dangthhfct31147-max/agent-kit) optimally for this repository based on what already exists here.

Phase 1 — Read-only audit (do not edit files yet):
1. Inspect this repo's layout, Node.js version (requires v20+), build/lint/test commands, and any existing agent instructions (AGENTS.md, CLAUDE.md, .cursor/rules, skills/).
2. Run:
   - node <AGENT_KIT_DIR>/tools/agent-ops.mjs status --repo .
   - node <AGENT_KIT_DIR>/tools/agent-ops.mjs route --repo .
3. Propose a minimal, non-destructive setup plan tailored to this repo and wait for my confirmation:
   - Thin core rules: merge rules/AGENTS.core.template.md (< 2,500 B) into existing repo instructions without deleting current project rules; link rules/*.md on demand.
   - Code-backed skills: install only the matching skills from skills/ (agent-kit-router, agent-kit-scope-guard, agent-kit-evidence-check, agent-kit-loop-breaker, agent-kit-handoff) for my active client.
   - Fail-closed project harness: scaffold templates/project-harness/ (scripts/init.sh, validate-feature-list.mjs, post-edit-check.mjs, ralph-runner.sh, feature_list.json) wired to this repo's real test/lint commands only if this repo has multi-feature or long-running work.

Phase 2 — Apply & verify (after I approve the plan):
1. Apply only the approved files; never touch unrelated source code, existing tests, or secrets.
2. Verify and report M1–M3 evidence (use N/A for anything unmeasured, never 0):
   - node <AGENT_KIT_DIR>/tools/agent-ops.mjs scope --repo . --scope "<approved-paths>"
   - bash scripts/init.sh && node scripts/validate-feature-list.mjs feature_list.json --summary (if harness installed)
   - node <AGENT_KIT_DIR>/tools/eval-skills.mjs (if verifying skills in agent-kit)
3. Summarize exact files changed, verification output, and the next command to run.
```

<details>
<summary><strong>Prompt template for daily coding tasks (4-Line DoD + full guardrail loop)</strong></summary>

```text
Goal: <specific output and target repository>
Scope: <allowed files or modules>
Out of scope: <files or behavior not to touch>
Done when: <exact test, verifier command, or live flow that must PASS>

Workflow (use installed agent-kit tools):
1. Run `node <AGENT_KIT_DIR>/tools/agent-ops.mjs route --repo .` and give a read-only plan first (>= 3 files or cross-module).
2. Lock contracts and contract tests before editing; execute in 4–8 file cohesive modules (`hybrid-seq` unless router approves parallel worktrees).
3. If stuck >= 2 attempts or touching the same code repeatedly, stop blind retries and run `node <AGENT_KIT_DIR>/tools/agent-ops.mjs loop --repo .`.
4. Before finishing, run `node <AGENT_KIT_DIR>/tools/agent-ops.mjs scope --repo . --scope "<Scope>" --out-of-scope "<Out of scope>"` and report M1–M4 evidence (mocks cap at M2; stamp numeric claims via `tools/codex-regression/check.mjs`).
5. If switching clients or pausing, write `.agent-handoff.md` (role + fallback) and validate with `node <AGENT_KIT_DIR>/tools/agent-ops.mjs handoff .agent-handoff.md`.
```

</details>

**Quick one-line prompts for built-in tools:**

| When you want to... | Add this line to your prompt | Backing CLI |
|---|---|---|
| Decide sequential vs. parallel + model tiers | *"Measure churn & DAG with `agent-ops route` before editing."* | `tools/agent-ops.mjs route` |
| Catch scope creep before commit/PR | *"Audit the diff against my Scope / Out of scope using `agent-ops scope`."* | `tools/agent-ops.mjs scope` |
| Break a repeated bug/retry loop | *"Stop retrying and classify this hotspot with `agent-ops loop`."* | `tools/agent-ops.mjs loop` |
| Hand off cleanly to another AI client | *"Create & validate `.agent-handoff.md` with `agent-ops handoff`."* | `tools/agent-ops.mjs handoff` |
| Verify numbers & live proof strictly | *"Score M1–M4 and stamp file receipts via `check.mjs` (`N/A` if unmeasured)."* | `tools/codex-regression/check.mjs` |

## Why `agent-kit`?

Here is what changes when you install `agent-kit` compared to using a default AI coding agent out of the box:

| Failure Mode (Default Agent) | What `agent-kit` Changes | Verified Evidence (Reproducible) |
|---|---|---|
| **Silent cross-module bugs:** local unit tests pass, yet integrated code breaks | **Contract-first cohesive modules (4–8 files):** locks `contracts/` and contract tests before coding, resets context per module | Blocks **6/6** cross-module faults (`5/6` silent with no runtime crash); **-93.0%** expected defects |
| **Guessing when to parallelize:** subagents overwrite files or waste tokens on shifting specs | **Self-measuring router (`agent-ops route`):** computes `gitChurn`, static JS/TS + Python DAG (`dagWidth`, Tarjan SCC), contract status, and model tiers (`Scout`/`Builder`/`Architect`) | **12/12** accurate routes, **3/3** unsafe parallel configs blocked, **-50.0%** tokens, **-75.6%** wait rounds |
| **Blind retry loops & test tampering:** agent edits failing assertions or loops on subjective feedback | **Fail-closed harness + loop detector (`ralph-runner.sh` + `agent-ops loop`):** locks `main`, rejects `verificationCmd` edits, trips 3-strike breaker, separates `agent_regression` vs. `human_collaboration_needed` | Enforced by automated regression tests; hunk-overlap + anti-FP gate stops blind retries |
| **False PASS reports from mocks:** simulator runs reported as live verification | **M1–M4 evidence ladder (`check.mjs`) + Fresh-Context Read-Only Evaluator:** caps mocks at `M2` and defaults large/UI/release reviews to `FAIL` | 24-case verification catalog with deterministic exit codes |
| **Single-client lock-in on quota limits:** switching tools forces manual chat recaps | **Client-agnostic handoff (`.agent-handoff.md` role + `fallback`) + fast 0-dep CLI:** seamless takeover across clients with built-in loose-Git acceleration | **3.65x–10.41x** faster CLI checks via [`fast-git.mjs`](tools/fast-git.mjs) (SHA-1 & SHA-256) |

## 3-Minute Quick Start

**Prerequisites:** Node.js `v20+` and Git (zero external packages).

### 1. Run the Unified CLI (`agent-ops.mjs`)

```bash
# Show all commands and flags
node tools/agent-ops.mjs --help

# Summarize repo progress (feature_list.json / task_plan.md / .agent-handoff.md / git)
node tools/agent-ops.mjs status --repo .

# Measure git churn, DAG width, and contracts -> recommend mode & model tier
node tools/agent-ops.mjs route --repo . --exclude-clients codex

# Detect repeated git fix/revert commits and hunk-overlap hotspots
node tools/agent-ops.mjs loop --repo . --days 30

# Validate a handoff checkpoint and resolve takeover for the active client
node tools/agent-ops.mjs handoff .agent-handoff.md --resolve-for cursor
```

| Command | Purpose | Default Mode |
|---|---|---|
| `status` | Aggregate live state from `feature_list.json`, `task_plan.md`, `.agent-handoff.md`, and Git | Read-only |
| `route` | Measure `gitChurn`, DAG, and contract tests; recommend `hybrid-seq` / `subagent` / `worktree` + model tiers | Read-only |
| `scope` | Audit changed files against 4-Line DoD `Scope` / `Out of scope` globs and sensitive side changes | Read-only |
| `handoff` | Validate `.agent-handoff.md` (schema, secrets, machine paths, cold-start commands, parallel locks, role + `fallback`) | Read-only |
| `loop` | Scan repeated commits & hunk-overlap; draft regression test stubs or request human input | Read-only |
| `eval-skills` | Run 4-tier skill gate (structural lint, security scan, BM25 trigger/collision eval, smoke checks) | Read-only |
| `rollback` | Inspect or restore a backup containing `restore.mjs` | Dry-check (`--apply` confirms) |
| `profile` | View or switch Cursor MCP profiles (`coding`, `ui`, `deploy`, `full`) | Dry-run (`--apply` confirms) |
| `sync-telemetry` | Sync anonymized session metrics into `.agent-telemetry.jsonl` | Writes telemetry |
| `log-run` | Record one run outcome into telemetry | Writes telemetry |
| `list-backups` | List available backups containing `restore.mjs` | Read-only |

### 2. Add the Fail-Closed Project Harness to Any Repo

```bash
AGENT_KIT_DIR=/path/to/agent-kit
TARGET_REPO=/path/to/your-repo
cp -r "$AGENT_KIT_DIR/templates/project-harness/scripts" "$TARGET_REPO/"
cp "$AGENT_KIT_DIR/templates/project-harness/AGENTS.md.template" "$TARGET_REPO/AGENTS.md"
cp "$AGENT_KIT_DIR/templates/project-harness/feature_list.example.json" "$TARGET_REPO/feature_list.json"
chmod +x "$TARGET_REPO/scripts/init.sh" "$TARGET_REPO/scripts/ralph-runner.sh"
```

```bash
bash scripts/init.sh
node scripts/validate-feature-list.mjs feature_list.json --summary
node scripts/post-edit-check.mjs --cmd "npm test" -- src/index.js
bash scripts/ralph-runner.sh --feature-file feature_list.json --dry-run
```

### 3. Drop In the Thin Rule Core

Copy [`rules/AGENTS.core.template.md`](rules/AGENTS.core.template.md) (`< 2,500 B`) into your agent's global or project instructions and keep the three detailed guides under [`rules/`](rules/) on demand.

### 4. Score Verification Evidence on M1–M4

```bash
# List all 24 verification catalog cases
node tools/codex-regression/check.mjs --list

# Stamp a fresh SHA-256 file receipt before citing a number
node tools/codex-regression/check.mjs --stamp README.md --quote "0 Dependencies" --id r1 --value "0"

# Mock live verification caps at M2 and exits 1
echo '{"cases":[{"id":"media","target":3,"facts":{"playedMs":3000,"seek":true},"evidence":{"change":"diff video","test":{"pass":true,"ref":"fixture media"},"live":{"kind":"mock","pass":true,"ref":"simulator"}}}]}' \
  | node tools/codex-regression/check.mjs
```

Optional `receipts` (`file`, `cmd`, `calc`, `na`) verify verbatim quotes, expire stale `sha256`/`mtimeMs` proofs, evaluate pure arithmetic formulas safely, and enforce `N/A` (never `0`) for unmeasured values.

### 5. Start Non-Trivial Tasks with a 4-Line DoD

```text
Goal: <specific output and target repository>
Scope: <allowed files or modules>
Done when: <tests, verifier command, or UI flow that must PASS>
Out of scope: <files or behavior not to touch>
```

See [Auto-Deploy with One Prompt](#auto-deploy-with-one-prompt) for the full copy-paste setup and daily-task prompts.

## Architecture

```mermaid
flowchart LR
    DoD["Request & 4-Line DoD"] --> Plan["Phase 1: Read-Only Plan + agent-ops route"]
    Plan --> Contract["Lock contracts/ & Contract Tests"]
    Contract --> Exec["Phase 2: Execute (hybrid-seq 4-8 files)"]
    Exec --> Verify["M1-M4 Checks & Read-Only Evaluator"]
    Verify --> Handoff["Handoff / Telemetry"]
    Exec -->|"Stuck >= 2x / Repeated Fix"| Loop["Re-plan or agent-ops loop"]
    Loop --> Plan
```

## Reproducible Benchmarks

Every figure below is reproducible directly from [`benchmarks/workflow-verification-benchmark/`](benchmarks/workflow-verification-benchmark/README.md):

| Benchmark | Baseline | With `agent-kit` | Change |
|---|---:|---:|---:|
| Folder cohesion (`exp1`, cross-folder edges) | 80.0% (`webapp-micro`) | **28.6%** (`webapp-cohesive`) | **-51.4 pts** |
| Local BM25 cross-module `Recall@3` (`exp1`) | 36.1% (`webapp-micro`) | **66.7%** (`webapp-cohesive`) | **+30.6 pts** |
| Fault injection (`exp2`, 6 cross-module bugs) | 1/6 (compact log) | **6/6** (`contracts.mjs`) | **0% blind spots** |
| Portfolio routing (`exp5`, 12 scenarios, tokens) | 1,106,433 (Micro) | **553,689** | **-50.0%** |
| Portfolio routing (`exp5`, wait rounds) | 624 (Micro) | **152** | **-75.6%** |
| Portfolio routing (`exp5`, expected defects) | 71.94 (Micro) | **5.03** | **-93.0%** |
| Unsafe parallel configs blocked (`exp5`) | 0/3 | **3/3** | **100% blocked** |

Run them yourself:

```bash
cd benchmarks/workflow-verification-benchmark
node --test tests/webapp.test.mjs && node run-all.mjs
node experiments/exp5-router-portfolio-eval.mjs
node bench-workflow-speed.mjs --runs 5
```

### CLI Speed Optimizations (`tools/fast-git.mjs`)

Interleaved A/B benchmarks (`N=5`, median, Node v24.22.3) using pure Node.js loose-Git acceleration, parallel async discovery, Pigeonhole hunk pre-filtering, and in-process dispatch (zero external deps, no on-disk cache):

| Command | Before (ms) | After (ms) | Speedup |
|---|---:|---:|---:|
| `agent-ops status --json` | 1,942.0 | **532.8** | **3.65x** |
| `agent-ops route --json` | 3,835.1 | **446.6** | **8.59x** |
| `route-hybrid direct --json` | 3,941.5 | **378.8** | **10.41x** |
| `agent-ops loop --summary` | 6,164.1 | **726.2** | **8.49x** |
| `auto-regression direct --summary` | 6,250.6 | **684.3** | **9.13x** |
| `telemetry` batch write (`N=200`) | 28.2 | **0.5** | **52.0x** |

## Repository Structure

```text
agent-kit/
├── .agents/plugins/marketplace.json       # Cross-agent plugin marketplace manifest
├── .claude-plugin/marketplace.json        # Claude Code plugin marketplace manifest
├── .cursor-plugin/marketplace.json        # Cursor plugin marketplace manifest
├── assets/
│   ├── hero-banner.svg                    # Adaptive Light/Dark README vector banner
│   ├── social-preview.svg                 # GitHub social preview SVG
│   └── terminal-demo.svg                  # Real CLI output terminal showcase SVG
├── docs/
│   ├── PLAYBOOK.md                        # Field guide (context, routing, M1–M4, anti-patterns)
│   └── sessions/
│       └── 2026-12-25-live-inbox-mid-turn-steering.md  # Translated Live Inbox session transcript
├── rules/
│   ├── AGENTS.core.template.md            # Thin global rule core (< 2,500 B)
│   ├── hybrid-routing-and-handoff.md      # Routing, worktree locks & handoff rules
│   ├── coding-and-python.md               # Engineering, API, Python venv & diff hygiene
│   └── evidence-and-qa.md                 # M1–M4 ladder, loop closure & evaluator gate
├── skills/
│   ├── README.md                          # Install guide & skill quality bar
│   ├── registry.json                      # Machine-readable catalog + trigger evals
│   ├── agent-kit-router/SKILL.md          # Contract-first router skill
│   ├── agent-kit-scope-guard/SKILL.md     # 4-Line DoD diff & scope guard skill
│   ├── agent-kit-evidence-check/SKILL.md  # M1–M4 receipts & N/A enforcement skill
│   ├── agent-kit-loop-breaker/SKILL.md    # Git fix/hunk loop-breaker skill
│   └── agent-kit-handoff/SKILL.md         # Cold-start handoff validator skill
├── tools/
│   ├── agent-ops.mjs                      # Single-entrypoint CLI dispatcher
│   ├── route-hybrid-workflow.mjs          # Self-measuring Git/DAG/contract/telemetry router
│   ├── scope-guard.mjs                    # Deterministic 4-Line DoD diff & scope guard
│   ├── auto-regression-loop.mjs           # Repeated-fix / hunk-overlap loop detector
│   ├── validate-handoff.mjs               # Client-agnostic .agent-handoff.md validator
│   ├── eval-skills.mjs                    # 4-tier skill lint, security, trigger & smoke gate
│   ├── telemetry-store.mjs                # Cross-OS anonymized telemetry store
│   ├── fast-git.mjs                       # Pure Node.js loose-Git accelerator (SHA-1/SHA-256)
│   ├── workflow-perf.test.mjs             # Parity & regression test suite
│   ├── enhancements.test.mjs              # Receipts, scope-guard, cold-start & skills tests
│   └── codex-regression/                  # 24-case M1–M4 verification catalog & scorer
├── templates/
│   └── project-harness/                   # Fail-closed feature list, init, sensor & Ralph loop
├── benchmarks/
│   └── workflow-verification-benchmark/   # Exp1–Exp5 + CLI speed benchmark suite
├── .github/workflows/ci.yml               # CI: SVG, tests, CLI smoke checks, secret guard
├── AGENTS.md                              # Repo-level agent instructions
├── CONTRIBUTING.md                        # Contribution workflow & local checks
├── SECURITY.md                            # Security policy & disclosure process
└── LICENSE                                # MIT License
```

## Contributing and License

- Read [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) for the engineering methodology behind the tools.
- Contribution guide and required checks: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Security policy: [`SECURITY.md`](SECURITY.md).
- License: [`MIT License`](LICENSE).
