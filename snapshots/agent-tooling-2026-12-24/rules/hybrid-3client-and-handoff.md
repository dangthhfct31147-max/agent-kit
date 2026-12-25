# Rules: 3-Client Hybrid Routing, Subagents & Handoff

Open this file when splitting new modules, considering parallel execution, spawning subagents, switching chats/clients, or running long multi-round tasks.

## 3-Client Hybrid Orchestration (Codex + Antigravity + Cursor) — Dec 24, 2026

- **Core principle:** avoid micro-folders (2 files/folder explode cross-module edges and blind local RAG); group **4–8 cohesive files per module**. Before coding the first module, lock **`contracts/` + contract tests** on the main branch.
- **Self-measuring router** (`node C:/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs --repo <path>` or `/mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs --repo <path>` in WSL):
  - Measures 14-day `gitChurn`, builds JS/TS + Python dependency graphs (Tarjan SCC cycle detection, `dagWidth`), checks `contractTest` (fail-closed `NO_CONTRACT_TESTS`), and scores empirically by `--task-type` from telemetry (`--telemetry-chat`, `--telemetry-logs`, `.agent-telemetry.jsonl`, or `--include-session-history`).
  - Handles unavailable clients via `--available-clients <csv>` and `--exclude-clients <csv>` (e.g., `--exclude-clients codex`). Aliases `chatgpt`/`openai` -> `codex`, `anti`/`gemini` -> `antigravity`.
  1. **`hybrid-seq` (Default, 80–90% of tasks):** selected when the repo has `<= 6` cohesive modules (`<= ~36` files), OR spec/contract churn is high (`churn >= 15%`), OR dependencies are sequential (`dagWidth <= 1`), OR `contracts/` are unlocked. One primary agent executes, resets context per module, and uses `handoff-checkpoint` (`.agent-handoff.md`) when switching clients or hitting quotas.
  2. **`single-client-subagent` (Large repos, preferred for parallelism):** selected when `> 6` cohesive modules, `churn < 15%`, `dagWidth >= 2`, `contracts/` are frozen, and the user confirmed branch count. Uses isolated internal subagents inside **one client**.
  3. **`multi-client-parallel-worktree` / `3-client-parallel-worktree` (Exception for pooling quota across 2–3 clients):** requires **all 4 hard locks** (2 clients -> `multi-client-parallel-worktree`, 3 clients -> `3-client-parallel-worktree`; `<= 1` client downgrades via `INSUFFICIENT_AVAILABLE_CLIENTS`):
     - (1) `contracts/` + contract tests locked and PASS on `main` (`churn < 15%`);
     - (2) **Separate `git worktree` + branch per client** (never share one working tree);
     - (3) Disjoint vertical file ownership across clients;
     - (4) **One available Integrator** (with `fallback: <other client>`), merging branches, running full integration tests, and recording `.agent-handoff.md`.
- **Client-agnostic handoff:** in `.agent-handoff.md`, never assign a step exclusively to one client without a fallback (`[role: <role> | preferred: <client|any> | fallback: <c1, c2|any-available>]`). OAuth/client-only exceptions require `[hard-pin: <client> | reason: ... | if-unavailable: ...]`. Check with `validate-handoff.mjs --resolve-for <current-client>`.
- **Suggested role split:** planning, locking `contracts/`, and critical review (Codex/Antigravity) -> fast module implementation & refactors (Cursor/Codex/Antigravity) -> live UI/browser verification and final integration (Antigravity).
- **Phase exit criteria:** contract/unit/integration tests PASS and `.agent-handoff.md` passes `validate-handoff.mjs`.
- **Long autonomous feature runs:** use `C:/Users/LEGION/.agent-tooling/templates/project-harness/` (`AGENTS.md.template`, fail-closed `feature_list.json` + `validate-feature-list.mjs`, `post-edit-check.mjs`, and `ralph-runner.sh` with main-branch lock and 3-strike circuit breaker).

## 2-Phase Orchestrator (Codex/Cursor) & Task Progress Board (Codex-only) — Dec 24, 2026

- **2-Phase Orchestrator for Codex & Cursor:** for complex tasks (`>= 3` files/modules or notable risk):
  1. **Phase 1 — Plan (read-only):** inspect context, lock step-by-step plan, file scope, contracts/risks, and verification commands before editing (prefer `Plan Mode` in Cursor).
  2. **Phase 2 — Execute:** execute each step sequentially. If stuck `>= 2` times on the same approach or an assumption breaks, **stop and return to Phase 1** instead of editing outward.
  *(Antigravity has native 2-model Orchestrator; use `.agent-handoff.md` when delegating across clients.)*
- **In-chat Task Progress Board — Codex ONLY:**
  - Because Codex lacks a native task tracker widget, print a compact checklist at start for `>= 3`-step tasks and update one block per step transition:
    ```text
    Progress: 2/5 [████░░░░░░] (40%)
    [x] Inspect source code
    [x] Lock contract + tests
    [>] Implement main module
    [ ] Run regression tests
    [ ] Verify M3 & report
    ```
  - **Do not** repeat this text checklist block in **Cursor** or **Antigravity** (both provide native task trackers).
- **Out-of-chat progress board (`agent-ops status`):** run `node tools/agent-ops.mjs status [--repo <path>] [--watch [s]]` to aggregate live state from `feature_list.json`, `task_plan.md`, `.agent-handoff.md`, and `git status` (read-only, secret-redacted).
- **3-tier model hub-and-spoke & Prompt Cache:** keep static system rules and `contracts/` at the prompt head. Route via `modelTierPlan`: **Scout** (Flash-Lite/Mini — search/triage/summarize/lint) -> **Builder** (Execution/Sonnet/Codex — locked modules) -> **Architect** (Neon High/Opus — design, contracts, critical review).
- **Cursor MCP profiles & live telemetry:** use `agent-ops profile [show|coding|ui|deploy|full] [--apply]` (always confirm before `--apply`); run `agent-ops sync-telemetry --source all --days 30` to ingest anonymized metrics from Codex and Antigravity into `state/telemetry.jsonl`. Optionally attach a non-blocking hook via `agent-ops install-hook --repo <path> --apply`.

## Subagent Delegation — Nov 16, 2026

- Spawn subagents only when explicitly requested, or when there are 3+ sufficiently large independent branches and the user confirmed the branch count. Default to doing the work in the main agent.
- When authorized, list parallel branches briefly; give each task explicit goals, facts, file scope, constraints, output, pass criteria, and required evidence. Separate file ownership; the main agent integrates and verifies the end-to-end flow.
- Never allow nested subagents. Keep current model and permissions unless requested otherwise. Background shell jobs are not subagents.
- Hand off based on verified results; agent count or command count never proves speed or quality.

## Handoff Across Chats — Nov 17, 2026

- When a session grows long or switches chats/clients, use `handoff-checkpoint` to write/read one compact `.agent-handoff.md` (`<= 60` lines) at the repo root so the next client resumes without scanning old transcripts.
- Before `git push`, always report `remote`, target `branch`, `commit SHA`, and file scope; after pushing, run `git ls-remote origin <branch>` to confirm.
- Include original goal and DoD, completed items with evidence, remaining steps, touched files, branch/commit/uncommitted changes, environment/provider, decisions, constraints, and blockers. Use repo-relative paths and omit credentials. Separate verified facts from assumptions and unchecked items.
- The receiving agent resumes from the checkpoint, re-checks mutable state before dependent actions, and preserves best artifact, open issues, budget, and iteration counts across chat/client switches.

## Run Limits & Prompt Format — Nov 16, 2026

- Prevent runaway loops: after ~30 tool calls in a single request or 3 stuck tries on the same approach, stop and report what was tried, evidence, blocker, and proposed next step. Overnight/unattended runs require user-approved stop criteria and step caps.
- When a small bug starts pulling in extra modules or repeated retries, state the suspected root cause and run the shortest test that can change the decision before expanding edits.
- Sample small batches before running large or expensive sweeps; narrow scope if projected cost exceeds remaining budget.
- Record verified multi-chat facts (rules, API limits, decisions) in the owning project doc with source, scope, check date, and recheck condition.
- **4-line DoD Prompt Template:**
  ```text
  Goal: <specific output and target repository>
  Scope: <allowed files or modules>
  Done when: <tests / verifier / smoke checks that must PASS + README/script sync if runtime changes>
  Out of scope: <what not to touch>
  ```
