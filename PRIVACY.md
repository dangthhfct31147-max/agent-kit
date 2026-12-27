# Privacy Policy — Agent Kit

**Last Updated:** 2026-12-27

## 1. Summary & No Tracking

Agent Kit does **not** collect user accounts, cookies, analytics, or telemetry, and does **not** sell, store, log, or train on your prompts or source code.

## 2. Local Skills & Offline CLI

The six bundled skills and the core CLI pack run 100% locally and offline using Node.js built-ins only. Local configuration snapshots and state live solely on your machine (for example under `~/.agent-kit/`) and can be inspected or removed at any time via `agent-kit rollback --apply` or standard file deletion.

## 3. Remote MCP Server (Stateless Processing)

When you explicitly invoke any of Agent Kit's four read-only Remote MCP tools (`compare_evidence`, `validate_handoff`, `audit_skill_md`, `check_token_budget`), only the tool input arguments you supply are sent over HTTPS to our stateless Cloudflare Worker solely to compute and return the immediate response.

- **Data retention:** None (`0` retention). Agent Kit stores no database, KV, or persistent log of tool inputs or outputs; payloads are discarded from memory once the response is returned.
- **Infrastructure:** Requests transit Cloudflare's edge network subject to Cloudflare's standard infrastructure handling.
- **Recommendation:** Do not include real secrets, passwords, or private keys in tool inputs (use redacted samples when testing secret-detection tools).

## 4. Optional Community Pack Downloads

Optional external skill packs download pinned archives directly from GitHub only when explicitly requested by you (for example, `agent-kit pack add <pack>`). GitHub's own privacy policy applies to those downloads.

## 5. Contact

Questions or privacy requests can be opened at:
https://github.com/dangthhfct31147-max/agent-kit/issues
