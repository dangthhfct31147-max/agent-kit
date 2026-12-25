# Rules: Coding, Python, CodeGraph & Project Docs

Open this file when editing source code, designing APIs/architecture, running Python, querying CodeGraph, or initializing a new project.

## Skill Selection and Diff Review

- **Before locking important designs**, use `technical-design-review` (`C:/Users/LEGION/.agents/skills/technical-design-review/SKILL.md`) for new software projects, architecture plans, or high-risk multi-system changes. For small edits, run only the relevant steps.
- **Before editing**, read project guidance and pick skills matching the change: `api-and-interface-design` for API contract edits, `python-patterns` for Python logic, and `karpathy-guidelines` for multi-touchpoint or scope-sensitive changes.
- **Frontend / UI**: use canonical owner `design-taste-frontend` (including `references/high-end-visual.md` for visual craft and `references/redesign-audit.md` when upgrading existing UI).
- **Browser automation**: use canonical owner `playwright` (CLI or `references/interactive-js-repl.md` for Electron/`js_repl`), or `agent-browser` for `agent-browser` CLI/cloud browsers.
- **Architecture & module maps**: use canonical owner `improve-codebase-architecture` (including Zoom-out map mode).
- **Before handing off**, re-read the diff along the real user execution flow. Use `code-simplifier` when a diff introduces duplication, deep nesting, or tangled responsibilities. Keep edits scoped to the request.
- **For multi-layer changes**, include at least one check at the exact boundary output consumed by the next layer.
- **For product bug fixes**, turn the bug into a regression test plus a control test in the project's suite and map against `M1–M4` / 24 catalog cases in [evidence-and-reports.md](evidence-and-reports.md) (`tools/codex-regression/check.mjs`).
- **Fresh-Context Evaluator (large multi-layer or UI edits):** do not let the implementing agent self-certify `PASS` inside the same long context. Split final review (M3/review) to a fresh session or read-only subagent, grading each criterion from default `FAIL` and flipping to `PASS` only after opening concrete evidence (test output, screenshot, DOM, or diff). For new repos or long multi-session builds, reuse `C:/Users/LEGION/.agent-tooling/templates/project-harness/README.md`.

## Python: Always Use a Virtual Environment

When a repository uses Python, before running scripts or installing packages:

1. Check `.venv`, `venv`, `.uv`, or the project's configured environment and reuse it if present.
2. If missing, follow the project's declared tool (`uv.lock`, Poetry, Conda). Otherwise prefer `uv venv .venv`, falling back to `python -m venv .venv`.
3. Activate before every command session: PowerShell `. .\.venv\Scripts\Activate.ps1`; bash `source .venv/bin/activate`; cmd `.venv\Scripts\activate.bat`. Stop if activation fails.
4. Never install packages globally, with `pip install --user`, or with `sudo pip install`. Prefer existing Makefile/tox/nox/pyproject workflows.
5. Add `.venv/`, `venv/`, and `.uv/` to `.gitignore` when missing. Document commands with venv activation explicitly.

## CodeGraph

When a repository contains a CodeGraph index, prefer it for structural questions and edit scoping:

- Call the tool actually loaded in the session (`codegraph_explore`) with an absolute `projectPath` and descriptive `query`.
- Returned source counts as read. Re-open files only for missing ranges or when the index appears stale.
- Use the CodeGraph CLI (after checking `--help`) when symbol, caller/callee, impact, file list, or status tools are absent from MCP.
- Use `rg` for literal strings, comments, logs, or when no index is available.
- Initialize or refresh an index only when needed for the task scope and with write permission.

## Orientation Docs

When starting a new project or making a major direction/scope change, update orientation docs before writing feature code:

- Review `README.md`, `docs/`, architecture/requirements/roadmap files, and agent guidance. Create if missing; append if existing while preserving decision history.
- `README.md` covers goals, key features, install/run instructions, and directory structure. `ROADMAP.md` or `REQUIREMENTS.md` records goals, scope, decisions, and rationale.
- Log direction changes with dates in `CHANGELOG.md` or a Decisions section using UTF-8 Markdown and standard links.
