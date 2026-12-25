# Contributing Guide

This document describes the contribution workflow and required checks for submitting changes to `agent-kit` (`optimizing-agentic-coding`).

## Workflow

1. Fork the repository or create a dedicated branch from `main`.
2. Keep changes scoped to the task. Leave historical measurements in `runs/`, `reports/`, `benchmarks/`, and `snapshots/` unchanged unless explicitly updating them.
3. Run the required local checks listed below before committing.
4. Open a Pull Request summarizing the goal, touched files, and verification output.

## Required Checks Before Opening a PR

```bash
# 1. Run the empirical benchmark test suite
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs

# 2. Smoke check snapshot CLI tools
node snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs --help
node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs --list > /dev/null

# 3. Validate SVG banner XML
python3 -c "import xml.etree.ElementTree as ET; ET.parse('assets/hero-banner.svg')"
```

## Data and Security Rules

- Do not commit API keys, tokens, private keys, `.env` files, or private paths containing secrets.
- Any new run or report registered in `manifest.json` must be exported via `node scripts/export-runs.mjs` so secret redaction (`[REDACTED]`) runs automatically.
- Keep `LF` line endings and `UTF-8` encoding per `.gitattributes` and `.editorconfig`.
