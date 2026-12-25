# Syncing 3 New Codex Additions to Cursor & Antigravity (Win/WSL) — Dec 24, 2026

## Scope & 3 Synced Items

From the Codex update (08:08–08:15 on Dec 24, 2026; see [codex-regression-2026-12-24.md](codex-regression-2026-12-24.md)):

1. **Auto-create regression + control tests and follow the `M1–M4` evidence ladder:** added to the shared core [AGENTS.md](../AGENTS.md) (`3,946 B`) and detailed in [rules/evidence-and-reports.md](../rules/evidence-and-reports.md) + [rules/coding-and-python.md](../rules/coding-and-python.md).
2. **24-case catalog & `tools/codex-regression/check.mjs` scorer:** added commands for both Windows (`C:/...`) and WSL/Antigravity (`/mnt/c/...`).
3. **`build-partner` support for `.jsonl.zst`, thread-ID merging, `readErrors` checks, and replay filtering:** added explicit pointer in [rules/agent-environment.md](../rules/agent-environment.md) targeting the single shared source `.codex/skills/build-partner` (no duplicate skill copy).

**Immutable Codex originals preserved:** `11/11` immutable files in `backups/2026-12-24-codex-regression-0808/after.json` (`codex-macros.md`, `tools/codex-regression/*`, `.codex/skills/build-partner/*`) kept **100% identical SHA-256 hashes** (`mismatches: []`).

## Evidence Levels Achieved

| Item | Level | Evidence |
|---|---|---|
| Source & 3-client sync | **M2** | `sync-policy.mjs` (`changed: true`, `AGENTS.md = 3,946 B`); `sync-shared-guidance.mjs --check` (`sharedSkills: 43, current: true`); `cursor-policy-hook.mjs` JSON OK; `restore.mjs --check` (`8/8` files SHA-256 OK). |
| Regression & shared-core tests (WSL Node v24) | **M2** | `node --test`: **118/118 PASS** (`97` new Codex tests + `21` shared-core tests). |
| Rule-pointer routing from `AGENTS.md` | **M2** | BM25 check **12/12 PASS** (including both new queries for `M1–M4 / check.mjs` and `build-partner .jsonl.zst`). |
| Self-check with `tools/codex-regression/check.mjs` | **M2** | `reuse`, `docs`, `routing`: **PASS** (`level: 2, target: 2`); `--list` returned all **24 cases**. |
| Live model runs in fresh Cursor Desktop / Codex Windows / Antigravity chats | **Not yet M3** | No new chats opened across the 3 apps after writing; `codex.cmd debug prompt-input` could not run inside the WSL sandbox. |

## Rollback

```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-sync-codex-3items-to-3clients/restore.mjs --restore
```
