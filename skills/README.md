# agent-kit Skills

Drop-in `SKILL.md` wrappers for the zero-dependency Node.js v24+ CLIs in `agent-kit`. Works across **Claude Code**, **Codex**, **Cursor**, **Antigravity**, and any `SKILL.md`-compatible coding agent.

## Quality Bar

Every skill in this directory is enforced by `node tools/eval-skills.mjs` in CI:

- **Code-backed:** every `SKILL.md` points to a real executable script under `tools/` (no text-only prompt dumps).
- **Zero-dependency & local:** pure Node.js v24+ built-ins; offline by default.
- **Security scanned:** no leaked secrets, hardcoded personal paths, or pipe-to-shell install lures.
- **Trigger tested:** positive prompts rank their own skill #1 and outscore near-miss negative prompts; pairwise description overlap stays `< 0.65`.

## Skills

| Skill | Purpose | Backing Tool |
|---|---|---|
| [`agent-kit-router`](agent-kit-router/) | Route `hybrid-seq` vs. subagent/worktree + model tiers | `tools/agent-ops.mjs route` |
| [`agent-kit-scope-guard`](agent-kit-scope-guard/) | Check changed files against 4-Line DoD `Scope` / `Out of scope` | `tools/scope-guard.mjs` |
| [`agent-kit-evidence-check`](agent-kit-evidence-check/) | Score M1–M4 evidence, verify receipts, enforce `N/A`-never-`0` | `tools/codex-regression/check.mjs` |
| [`agent-kit-loop-breaker`](agent-kit-loop-breaker/) | Detect repeated git fixes/hunks & halt blind retries | `tools/agent-ops.mjs loop` |
| [`agent-kit-handoff`](agent-kit-handoff/) | Validate `.agent-handoff.md` cold-start & client takeover | `tools/validate-handoff.mjs` |

## Install

Install any skill in one command:

```bash
npx skills add https://github.com/dangthhfct31147-max/agent-kit/tree/main/skills/<skill-name>
```

Or copy a skill folder manually into your client's skills directory:

| Client | Skills Directory |
|---|---|
| Claude Code | `~/.claude/skills/` |
| Codex | `~/.codex/skills/` |
| Cursor | `~/.cursor/skills/` |
| GitHub Copilot / VS Code | `~/.copilot/skills/` |
| Antigravity | `.agents/skills/` |

Machine-readable catalog: [`registry.json`](registry.json).
