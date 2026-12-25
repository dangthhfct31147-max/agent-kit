# Rules: Hybrid Routing, Parallel Worktrees & Handoff

Open this file when splitting new modules, considering parallel execution, spawning subagents, switching chats/clients, or running long multi-round tasks.

## Contract-First Hybrid Orchestration

- **Core principle:** Avoid micro-folders (2 files/folder explode cross-module edges and blind local search). Group **4–8 cohesive files per module**. Before implementing the first module, lock **`contracts/` + contract tests** on the main branch.
- **Self-measuring router:** Run `node tools/route-hybrid-workflow.mjs --repo <path>` (or `node tools/agent-ops.mjs route --repo <path>`):
  - Measures 14-day `gitChurn`, builds static JS/TS + Python dependency graphs (Tarjan SCC cycle detection, `dagWidth`), checks `contractTest` (fail-closed `NO_CONTRACT_TESTS`), and scores clients by `--task-type` from telemetry (`.agent-telemetry.jsonl`).
  - Handles unavailable clients via `--available-clients <csv>` and `--exclude-clients <csv>` (aliases: `chatgpt`/`openai` -> `codex`, `anti`/`gemini` -> `antigravity`).
  1. **`hybrid-seq` (Default):** Selected when `<= 6` cohesive modules (`<= ~36` files), OR `churn >= 15%`, OR `dagWidth <= 1`, OR `contracts/` are unlocked. One primary agent executes, resets context per module, and uses `.agent-handoff.md` when switching clients or hitting quota limits.
  2. **`single-client-subagent`:** Selected when `> 6` cohesive modules, `churn < 15%`, `dagWidth >= 2`, `contracts/` are locked, and branch count is confirmed. Uses isolated internal subagents inside one client.
  3. **`multi-client-parallel-worktree` / `3-client-parallel-worktree`:** Requires **all 4 hard locks**:
     - (1) `contracts/` + contract tests locked and passing on `main` (`churn < 15%`);
     - (2) **Separate `git worktree` + branch per client** (never share one working tree);
     - (3) Disjoint vertical file ownership across clients;
     - (4) **One available Integrator** merging branches, running full integration tests, and updating `.agent-handoff.md`.

## Client-Agnostic Handoff (`.agent-handoff.md`)

- Keep checkpoints `<= 60` lines (hard max `65`) at the repo root so the next session resumes cleanly without scanning old transcripts.
- Never hard-pin a step to a single client without a fallback:
  `[role: <role> | preferred: <client|any> | fallback: <c1, c2|any-available>]`
- Exceptions requiring a specific client (e.g., OAuth session) must declare:
  `[hard-pin: <client> | reason: ... | if-unavailable: ...]`
- Validate checkpoints and resolve takeovers with:
  `node tools/validate-handoff.mjs .agent-handoff.md --resolve-for <client>`

## 2-Phase Orchestrator & Model Tiering

- For tasks touching `>= 3` files/modules or notable cross-module risk:
  1. **Phase 1 — Plan (read-only):** inspect context, lock step-by-step plan, file scope, contracts/risks, and verification commands before editing.
  2. **Phase 2 — Execute:** execute each step sequentially. If stuck `>= 2` times on the same approach or an assumption breaks, stop and return to Phase 1.
- Keep static rules and `contracts/` at the prompt head to maximize Prompt Cache hits.
- Assign tiers via `modelTierPlan`:
  - **Scout:** search, triage, summaries, lint checks.
  - **Builder:** implementing locked modules against frozen contracts.
  - **Architect:** architecture, `contracts/`, and critical review.

## Long Autonomous Runs

Use `templates/project-harness/` for multi-feature runs across fresh sessions:
- `AGENTS.md.template` (minimal repo contract, `<= 50` lines)
- `feature_list.example.json` (fail-closed `passes: false`, `evidence: null`)
- `scripts/init.sh` (single-command git + runtime + smoke check)
- `scripts/validate-feature-list.mjs` (fail-closed schema & tamper guard)
- `scripts/post-edit-check.mjs` (bounded timeout post-edit sensor)
- `scripts/ralph-runner.sh` (`main`-branch lock, fresh process per feature, 3-strike circuit breaker)

## Run Limits & 4-Line DoD Template

- Stop after ~30 tool calls in a single request or 3 stuck tries on the same approach; report what was tried, evidence, blocker, and proposed next step.
- Start non-trivial tasks with:
  ```text
  Goal: <specific output and target repository>
  Scope: <allowed files or modules>
  Done when: <tests / verifier / smoke checks that must PASS>
  Out of scope: <what not to touch>
  ```
