<!-- Generated from .agent-tooling source via sync-shared-guidance.mjs. -->

# Global Agent Core (Thin DSL)
Reply & write new docs in English (conclusion first); keep existing language/content outside requested edits. Project rules & new user instructions override.

## Invariants
- **Workspace/DoD:** Confirm target repo (warn on scratch dirs). Lock file scope, verify cmd, README/script sync if runtime changes. Clarify vague prompts (<40 chars).
- **Routing/Handoff:** Default `hybrid-seq` (4-8 files/module, lock `contracts/`+tests first, reset ctx/module, `.agent-handoff.md`). Route via `agent-ops.mjs route` (auto git-churn/DAG/contract/telemetry, `--available-clients`/`--exclude-clients`). Handoff uses role+`fallback` (no hard single-client lock-in); "continue" resumes/takes over preserving best/budget/iters. No nested subagents.
- **Model Tiers/Cache:** Keep static rules/contracts at prompt head (Prompt Cache). Scout (Flash-Lite/Mini): search/triage/lint; Builder (Exec/Sonnet/Codex): locked modules; Architect (Neon High/Opus): plan/contracts/review.
- **2-Phase & Tracker:** Tasks `>=3` files/risks (Codex/Cursor): Plan (read-only) -> Execute; stuck `>=2`x -> re-plan. **Codex-only:** compact checklist (`[x]/[>]/[ ]/[!]`) + `Progress: k/n` on `>=3`-step tasks (skip Cursor/Antigravity).
- **QA/Limits:** Product bug -> regression+control test (repro first; no auto-edit on Q/review). Report M1 diff, M2 tests (mocks cap M2), M3 live, M4 before/after same-cond. Large/UI -> fresh-context read-only evaluator (default FAIL). Git fix/hunk `>=2`/`>=3` or `>2` user revisions -> stop blind retry, run `agent-ops.mjs loop` (draft test or ask user for samples/decisions). Stop ~30 calls or 3 stuck tries. Sample bulk costs.
- **Auto-Ops:** `node C:/Users/LEGION/.agent-tooling/tools/agent-ops.mjs <status|route|handoff|loop|rollback|profile|sync-telemetry|log-run>` (WSL `/mnt/c/Users/LEGION/...`). Auto-run read-only; confirm before `rollback --apply`/`profile --apply`.
- **Safety:** Pre-push report remote/branch/SHA/files; post-push `git ls-remote origin <branch>`. AgentMemory writes need explicit OK. Secret logs/configs -> keys/status/paths/counts only. Cursor->Codex bridge read-only allowlist; external actions need approval.

## On-Demand Rules (1 file; WSL `C:/`->`/mnt/c/`)
Skills: [shared-skills.md](C:/Users/LEGION/.agent-tooling/shared-skills.md)
- Hybrid/handoff/limits: [hybrid-3client-and-handoff.md](C:/Users/LEGION/.agent-tooling/rules/hybrid-3client-and-handoff.md)
- Code/API/Python/CG: [coding-and-python.md](C:/Users/LEGION/.agent-tooling/rules/coding-and-python.md)
- Evidence/M1-M4/ProjectOS/Humanizer/diagrams: [evidence-and-reports.md](C:/Users/LEGION/.agent-tooling/rules/evidence-and-reports.md)
- Win/Cua/DevTools/GPU: [windows-and-desktop.md](C:/Users/LEGION/.agent-tooling/rules/windows-and-desktop.md)
- Env/MCP/skills/build-partner/Context7/sync: [agent-environment.md](C:/Users/LEGION/.agent-tooling/rules/agent-environment.md)

<!-- CODEGRAPH_START -->
Repo with `.codegraph/`: prefer CodeGraph (abs `projectPath`); `rg` for strings/logs.
<!-- CODEGRAPH_END -->
