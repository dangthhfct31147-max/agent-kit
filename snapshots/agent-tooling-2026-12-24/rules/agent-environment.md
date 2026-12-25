# Rules: Agent Environment Maintenance, MCP, Skills & 3-Client Sync

Open this file when editing rules, skills, hooks, MCP configs, client settings, or looking up library APIs via Context7.

## Agent Environment Audit Lessons — Nov 10, 2026

- For configs, backups, or logs that may contain credentials, use readers that emit only key names, present/missing status, paths, and counts. Reports, plans, and follow-up guides record only secret names or environment variable names.
- Before modifying shared resources across clients, identify the owning client, where configuration actually loads, process environment source, and blast radius.
- Structural checks, mock runs, and live client/provider checks are three separate evidence levels. Hook `exit=0` does not prove it worked; verify actual effect inside the client.
- For config or rule edits, distinguish write confirmation, re-read verification, and live client loading/execution. If a write reports success but re-read returns empty or different content, mark unverified; do not add duplicates or edit databases directly.
- If credentials or external actions are missing, record a pending checkpoint and launch impact. State an API/config is unsupported only after verifying the exact version docs or reproducing the behavior.

## Skill Selection and Verification

- When a skill example differs from the currently loaded tool schema, follow the live contract and pass only supported parameters.
- Choose skills whose workflow matches the task and whose tools are actually available; open reference files only when needed.
- Check upstream sources before updating; preserve a restore path (private backup + SHA-256 + `restore.mjs`) before pruning skills or rules.
- Look up library versions, APIs, and usage through **Context7 MCP** by default. Use `context7-cli` when configuring the CLI or when MCP fails.

## Shared Core Across Clients

- Single source of rules: `C:/Users/LEGION/.agent-tooling/AGENTS.md`. Edit the source and run `node C:/Users/LEGION/.agent-tooling/sync-policy.mjs` to regenerate Codex's file. Cursor uses native User Rules + `sessionStart` hook. Antigravity uses file includes + separate `skills.json` files for Windows/WSL.
- When maintaining agent environments, read `C:/Users/LEGION/.agent-tooling/README.md` and `REQUIREMENTS.md`. After changing the skill catalog, run `node sync-shared-guidance.mjs`, `--check`, and `node tools/verify-ecosystem.mjs`.
- Before writing to a skill/rule through a symlink, junction, or hardlink, resolve the real target and assigned scope. Never write across links into another client out of scope.
- Portable skills live in `C:/Users/LEGION/.agents/skills`. Open the source `SKILL.md` listed in [shared-skills.md](../shared-skills.md). Plugin caches are managed by plugin managers; never edit them directly.
- AgentMemory uses the declared local daemon/store; report unavailable if the daemon is down, and never treat an in-memory fallback as persistent. Write memories only on explicit user request or approval.
- Cursor accesses Codex apps through the `codex-apps/` bridge, restricted to allowlisted read-only tools. Credentials and approvals remain in Codex.

## Learning from Chat History (Build Partner — 3 Clients)

- When asked to learn from Codex chat history (in **Codex, Cursor, or Antigravity**), use the single shared source: `C:/Users/LEGION/.codex/skills/build-partner/SKILL.md` (WSL: `/mnt/c/Users/LEGION/.codex/skills/build-partner/SKILL.md`) and its history reference guide (`../../.codex/skills/build-partner/references/history.md`).
- Use `scripts/session-history.mjs` (reads both `.jsonl` and `.jsonl.zst` via Node `createZstdDecompress` without unpacking to disk; tested on Windows Node 26 and WSL Node 24). Always set `--since`/`--until`, pass `--exclude <current_chat_id>` when known, merge by chat ID, check `readErrors` before claiming coverage, and never scan history unprompted.
