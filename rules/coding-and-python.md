# Rules: Coding, APIs, Python & Diff Hygiene

Open this file when editing source code, designing APIs/contracts, working in Python, or initializing a new repository.

## Engineering Discipline

- **Lock contracts first:** Define or update API schemas, shared types, and contract tests before editing dependent modules.
- **Keep edits scoped:** Change only the files required by the task. Avoid opportunistic refactors outside the locked scope.
- **Verify at module boundaries:** For multi-layer changes, run at least one integration or boundary test consuming the exact output passed to the next layer.
- **Product bug workflow:** Reproduce first (confirm failure on old code), add a regression test plus a nearby control test, fix the root cause, and rerun the suite.
- **Review along the real execution path:** Re-read your diff from entrypoint to output before handing off.
- **Zero hidden passes:** Never claim a task passed based on mocks alone when live verification is required.

## Python Environments

When a repository uses Python:
1. Reuse an existing `.venv`, `venv`, or `uv` environment if present.
2. Otherwise follow the project's declared tool (`uv.lock`, Poetry, Conda), or create `.venv` via `uv venv .venv` / `python -m venv .venv`.
3. Activate inside the command session before running commands or installing dependencies.
4. Never install packages globally, with `pip install --user`, or with `sudo pip install`.
5. Ensure `.venv/` and `venv/` are listed in `.gitignore`.

## Orientation Docs

When starting a new project or making a significant architectural change:
- Keep `README.md` aligned with goals, install/run commands, and directory layout.
- Keep `AGENTS.md` concise (`<= 50` lines) with build/test/lint commands and key invariants.
- Sync docs and scripts in the same change whenever CLI flags, paths, or runtime behavior change.
