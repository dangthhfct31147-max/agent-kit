# Security Policy

## Safety Principles for This Public Repository

- This repository contains documentation, zero-dependency Node.js scripts, empirical benchmarks, and a redacted configuration snapshot.
- `scripts/export-runs.mjs` reads source histories strictly read-only and replaces API keys, tokens, private keys, and CSRF tokens with `[REDACTED]` before writing output.
- Mutating operations in `agent-ops.mjs` (`rollback`, `profile`) default to read-only (`--check` / dry-run) and require explicit confirmation before passing `--apply`.

## Reporting Vulnerabilities or Data Leaks

If you discover a security issue or accidentally exposed sensitive data in this repository:

1. **Do not** post secrets or exploit details in a public GitHub Issue.
2. Submit a private report via **Security → Advisories → Report a vulnerability** on `dangthhfct31147-max/agent-kit`, or email the maintainer at `dangthhfct31147@gmail.com`.
3. Include the file path, line number, and type of exposure so the maintainer can rotate affected credentials (if any) and remediate promptly.
