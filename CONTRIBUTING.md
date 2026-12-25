# Contributing Guide

This document describes the contribution workflow and required checks for submitting changes to `agent-kit`.

## Workflow

1. Fork the repository or create a dedicated branch from `main`.
2. Keep changes scoped to the task. Leave benchmark fixtures under `benchmarks/workflow-verification-benchmark/webapp-*` unchanged so published token and BM25 measurements remain reproducible.
3. Keep all tools and templates **zero-dependency** (Node.js v24+ built-ins only).
4. Run the required local checks below before opening a Pull Request.

## Required Checks Before Opening a PR

```bash
# 1. Validate SVG assets
python3 -c "import xml.etree.ElementTree as ET; ET.parse('assets/hero-banner.svg'); ET.parse('assets/social-preview.svg')"

# 2. Run tool parity, enhancement & harness tests
node --test tools/workflow-perf.test.mjs
node --test tools/enhancements.test.mjs
node --test templates/project-harness/scripts/*.test.mjs

# 3. Run 4-tier skill & marketplace eval gate
node tools/eval-skills.mjs

# 4. Run empirical benchmark suite
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs && node experiments/exp5-router-portfolio-eval.mjs

# 5. Smoke check CLI tools
node tools/agent-ops.mjs --help
node tools/scope-guard.mjs --help
node tools/validate-handoff.mjs --help
node tools/codex-regression/check.mjs --list > /dev/null
```

## Data and Security Rules

- Do not commit API keys, tokens, private keys, `.env` files, or hardcoded personal paths.
- Keep `LF` line endings and `UTF-8` encoding per `.gitattributes` and `.editorconfig`.
