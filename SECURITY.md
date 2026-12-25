# Security Policy

## Safety Principles for This Public Repository

- This repository contains documentation, portable rule templates, zero-dependency Node.js scripts, and reproducible benchmarks.
- `tools/auto-regression-loop.mjs`, `tools/agent-ops.mjs`, and `tools/validate-handoff.mjs` detect and redact common secret patterns (`sk-`, `ghp_`, `Bearer`, etc.) automatically.
- Mutating operations in `tools/agent-ops.mjs` (`rollback`, `profile`) default to read-only (`--check` / dry-run) and require explicit confirmation before passing `--apply`.
- `templates/project-harness/scripts/ralph-runner.sh` refuses to run on `main`/`master` unless `--allow-main` is explicitly passed.

## Reporting Vulnerabilities or Data Leaks

If you discover a security issue or accidentally exposed sensitive data in this repository:

1. **Do not** post secrets or exploit details in a public GitHub Issue.
2. Submit a private report via **Security → Advisories → Report a vulnerability** on `dangthhfct31147-max/agent-kit`, or email the maintainer at `dangthhfct31147@gmail.com`.
3. Include the file path, line number, and type of exposure so the maintainer can remediate promptly.
