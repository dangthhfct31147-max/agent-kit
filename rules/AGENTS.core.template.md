# Global Agent Core (Template)

Copy or include this thin core (`< 2,500 B`) in your agent instructions (`AGENTS.md`, Cursor User Rules, or Antigravity config). Keep detailed procedures in on-demand `rules/*.md` files.

## Invariants
- **Workspace & DoD:** Confirm target repo (warn on scratch dirs). Lock file scope, verification command, and doc/script sync before editing. Clarify vague prompts (<40 chars).
- **Routing & Handoff:** Default to `hybrid-seq` (4–8 cohesive files/module, lock `contracts/` + contract tests first, reset context per module). Run `node tools/agent-ops.mjs route --repo .` before parallelizing. Handoff via `.agent-handoff.md` using role + `fallback` chains (never hard-pin one client). No nested subagents.
- **Model Tiers & Cache:** Keep static rules and `contracts/` at the prompt head (Prompt Cache). Scout (fast/cheap): search, triage, lint; Builder: locked module edits; Architect: planning, contracts, critical review.
- **2-Phase Workflow:** Tasks touching `>= 3` files or cross-module boundaries run **Plan (read-only) -> Execute**. If stuck `>= 2` times, stop and re-plan.
- **QA & Limits:** Product bugs require a regression test + control test (reproduce first; never auto-edit on Q&A/review). Report `M1` diff, `M2` tests (mocks cap at M2), `M3` live, `M4` before/after same conditions. Large (`>= 10` files), UI, or release edits require a fresh-context read-only evaluator (default `FAIL`). On repeated git fixes/hunks (`>= 2`/`>= 3`) or user revisions (`> 2`), stop blind retries and run `node tools/agent-ops.mjs loop --repo .`. Stop after ~30 tool calls or 3 stuck attempts.
- **CLI Entrypoint:** `node tools/agent-ops.mjs <status|route|handoff|loop|rollback|profile|sync-telemetry|log-run>`. Read-only commands auto-run; confirm before `--apply`.
- **Safety:** Never commit secrets or credentials. Confirm remote, branch, SHA, and file scope before `git push`. External writes require explicit approval.

## On-Demand Rules
- Routing, worktrees & handoff: [hybrid-routing-and-handoff.md](hybrid-routing-and-handoff.md)
- Coding, APIs & Python: [coding-and-python.md](coding-and-python.md)
- M1–M4 evidence, regression loops & evaluator gate: [evidence-and-qa.md](evidence-and-qa.md)
