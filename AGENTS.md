# AGENTS.md — agent-kit (optimizing-agentic-coding)

Archive and engineering reference for agentic coding optimization runs (Dec 19–24, 2026) across Antigravity, Codex, and Cursor.

## Directory Layout
- `assets/` — Self-contained SVG banner (`hero-banner.svg`) and GitHub social preview (`social-preview.svg`, `social-preview.png`).
- `README.md` — Project homepage, measured metrics table, capabilities, and usage guide.
- `docs/TIMELINE.md` — Timeline linking Codex sessions, Antigravity sessions, reports, and benchmarks.
- `docs/PLAYBOOK.md` — AI Engineer playbook (context, workflow, routing, M1–M4, anti-patterns).
- `runs/antigravity/` — 4 exported Antigravity sessions in Markdown.
- `runs/codex/` — 5 exported Codex sessions in Markdown (merged multi-file rollouts).
- `reports/` — 9 acceptance reports from `.agent-tooling/reports/` (Dec 22–24, 2026).
- `benchmarks/workflow-verification-benchmark/` — Reproducible empirical benchmark suite.
- `snapshots/agent-tooling-2026-12-24/` — Selective snapshot of rules, tools, templates, and telemetry as of Dec 24, 2026.
- `scripts/export-runs.mjs` — Export script driven by `manifest.json` (Node.js v24, 0 dependencies).
- `manifest.json` — Source manifest for export.
- `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md` — MIT license, contribution guide, and security policy.
- `.github/workflows/ci.yml` — CI workflow for SVG validation, benchmark tests, CLI smoke checks, and secret scanning.

## Common Commands
```bash
# Re-export runs, reports, benchmark, and snapshot (with secret redaction)
node scripts/export-runs.mjs

# Run the empirical benchmark suite
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs && node run-all.mjs
```

## Invariants
- Read-only against source directories (`~/.gemini/antigravity/brain/`, `~/.codex/sessions/`, `~/.agent-tooling/`, `~/.gemini/antigravity/scratch/`). Never modify, delete, or move source files.
- Every exported file and snapshot must pass secret redaction (`[REDACTED]`). Never store API keys, tokens, private keys, or CSRF tokens.
- Never modify internal Antigravity databases or protobuf files directly.
