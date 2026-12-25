# Shared Tooling for Codex, Cursor, and Antigravity

Local source of truth for rules and adapters shared across all three clients. Portable skills live in `C:/Users/LEGION/.agents/skills`; plugin runtimes, caches, and native configs remain owned by each client.

## Scope
Requested Nov 11, 2026: share knowledge/workflows, the AgentMemory daemon/store, and reusable logic while keeping MCP formats, hooks, and permissions separate per client. Never copy OAuth tokens from Codex to Cursor.

## Structure
- `AGENTS.md` is the thin core (invariants + 5 on-demand pointers to `rules/*.md`). `workflows.md` keeps a backward-compatible index. `sync-policy.mjs` generates `~/.codex/AGENTS.md`; Cursor native User Rules and Antigravity Win/WSL includes point to the same source.
- `cursor-bootstrap.md`, `install-cursor-bootstrap.mjs`: bootstraps User Rules at key `aicontext.personalContext` in Cursor 3.29.15. Only writes that key when Cursor is closed, keeps content outside the managed block, creates a private backup, and never touches chat history.
- `cursor-policy-hook.mjs`: global `sessionStart` hook directing sessions to the shared source if unread and forwarding AgentMemory context. Async hooks supplement; never rely on them alone to claim policy loaded on turn 1.
- `agentmemory/`: runs the local daemon and adapter against one persistent store; never treat an in-memory fallback as durable persistence.
- `codex-apps/`: bridge through supported Codex APIs, constrained by current policy and permissions.
- `backups/`: private restore points and manifests, kept outside skill auto-discovery roots.

## Syncing Guidance Across Clients

- **Rules and Markdown** use [AGENTS.md](AGENTS.md) and [workflows.md](workflows.md). Repositories keep their own `AGENTS.md`, `.agents/skills/`, and docs. When switching clients, exchange checkpoints in the target repo per the [handoff workflow](rules/hybrid-3client-and-handoff.md).
- **3-client hybrid orchestration (Codex + Antigravity + Cursor):** default to `hybrid-seq` (one primary agent on cohesive 4–8 file modules, locked `contracts/` + tests first, context reset per module, handoff via `handoff-checkpoint`). Run `node tools/route-hybrid-workflow.mjs --repo <path>` before considering `single-client-subagent` or `3-client-parallel-worktree`. Thresholds and the 4 hard locks live in [rules/hybrid-3client-and-handoff.md](rules/hybrid-3client-and-handoff.md).
- **Shared skills** are listed in [shared-skills.md](shared-skills.md). Managed manifest lives in `antigravity/skills.json.example`. Primary packages sit in `~/.agents/skills` on Windows (or `/mnt/c/Users/LEGION/.agents/skills` in WSL).
- **Codex and Cursor** consume the generated Codex file and Cursor bootstrap from the same source. After editing rules, run `node sync-policy.mjs` and verify with `codex debug prompt-input` in a target repo.
- **Antigravity** maintains separate Windows and WSL rule/manifest templates matching the workspace OS. Account eligibility is governed by [Google Antigravity](https://antigravity.google/docs/faq/) and [Cursor](https://cursor.com/terms-of-service).
- After modifying the skill catalog, run `node sync-shared-guidance.mjs` followed by `--check`. The script validates the source manifest and refuses to overwrite manually edited generated files. Verify rule loading, skill discovery, and invocation separately on the actual target client.

### Web Reference Patterns for Codex

When building or significantly updating web UI, Codex opens a reference skill matched to the user's screen goal across five groups: landing page, form, dashboard, store, and docs. `sync-policy.mjs` injects routing from `codex-web-references.md`.

On Dec 19, 2026, `codex debug prompt-input` on Windows CLI `0.179.0-alpha.5.1` confirmed the rule and all five packages loaded. Five independent Vietnamese UI prompts opened the right skill and cited the matching pattern; an API-contract control task followed the normal backend flow. Recheck after runtime upgrades, skill moves, or instruction-loading changes.

## Ecosystem Verification & Sync (Dec 24, 2026)

- Shared pool contained **47 skills** at initial overhaul (`41` portable + `6` selected Codex skills), later consolidated to **43 canonical owners**. Both Antigravity WSL (`/home/legion/.gemini/config/`) and Windows (`/mnt/c/Users/LEGION/.gemini/config/`) have `AGENTS.md` and `skills.json` pointing to the same source.
- Run automated cross-platform verification: `node tools/verify-ecosystem.mjs`.
- Before/after metrics, GitHub skill updates, and rollback commands are documented in the Dec 24 ecosystem overhaul report.

## Operations
WSL2 setup for Codex/Cursor was prepared on Nov 16, 2026. Keep Linux home separate; never copy Windows credentials/configs into Ubuntu.

After editing sources, run `node C:/Users/LEGION/.agent-tooling/sync-policy.mjs`. The script refuses to write if the Codex output was altered externally or redirected via links.

Inspect Cursor bootstrap with `node C:/Users/LEGION/.agent-tooling/install-cursor-bootstrap.mjs --status`. `--install` and `--remove` require Cursor to be closed.

AgentMemory runs via `agentmemory/start-daemon.mjs` against `~/.agentmemory`. Cursor uses a fail-closed adapter; the native Codex plugin remains untouched.

The Cursor `codex-apps` bridge exposes list/search/call_read tools scoped to Context7, Gmail, Calendar, Contacts, and Drive read-only allowlisted tools. Tokens and approvals stay in Codex.

## Evidence & Limits
Codex `debug prompt-input` loaded the policy. Cursor CLI loaded 3 bridge tools, 1 CodeGraph tool, and all 8 AgentMemory tools via the shared adapter. Live bridge checks passed 9/9, with real Context7 and Google Calendar reads. Persistence passed across restart on a separate fixture.

The old Cursor CLI `2026.04.17` reported authentication errors on inference and updates; re-authenticate before running headless checks. Open a new chat or reconnect MCP servers after configuration updates.

## Regression Checks, Project Harness & Auto-Ops (Dec 24, 2026)

- **M1–M4 regression ladder & 24 catalog cases:** see [tools/codex-regression/README.md](tools/codex-regression/README.md) and `tools/check-codex-macros.mjs`.
- **Minimal Project Harness template:** [templates/project-harness/](templates/project-harness/README.md) provides a zero-dependency kit (`AGENTS.md.template`, fail-closed `feature_list.example.json`, `init.sh`, `validate-feature-list.mjs`, `post-edit-check.mjs`, `ralph-runner.sh`).
- **Single-entrypoint dispatcher:** `node tools/agent-ops.mjs <status|route|handoff|loop|rollback|profile|sync-telemetry|log-run|list-backups>` (read-only commands auto-run; `--apply` requires confirmation).
- **5 logistics levers:** compressed English DSL `AGENTS.md` (warn >2,500 B), `railway` disabled by default in Cursor (~55k tok schema), `route-hybrid-workflow.mjs` using `git ls-files` + `modelTierPlan`, `auto-regression-loop.mjs` with hunk-overlap + anti-FP + `--judge-cmd`, and `tools/telemetry-store.mjs` bridging WSL/Windows into `state/telemetry.jsonl`.
- **2-phase orchestrator & progress board:** Plan -> Execute for Codex/Cursor (Antigravity uses native Orchestrator). **Codex-only** prints a compact chat checklist for `>= 3`-step tasks; Cursor and Antigravity use native task trackers.
- **Closed error loop & client-agnostic handoff:** `auto-regression-loop.mjs` separates `agent_regression` from `human_collaboration_needed` and `mixed`; `handoff-checkpoint` uses role + `fallback` chains with `--resolve-for <client>`.
