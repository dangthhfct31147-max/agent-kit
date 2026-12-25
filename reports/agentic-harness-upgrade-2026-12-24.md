# Agentic Harness Upgrade Acceptance (4 Steps) — Dec 24, 2026

## 1. Summary of Changes & Before/After Metrics

| Item | Before | After | Change |
|---|---:|---:|---:|
| `humanizer/SKILL.md` (Tier 2) | 504 lines / 33,628 B | **87 lines / 8,651 B** | **-74.3%** (split 2 `references/patterns-*.md` files) |
| `emil-design-eng/SKILL.md` (Tier 2) | 678 lines / 27,918 B | **83 lines / 5,893 B** | **-78.9%** (split 3 `references/*.md` files) |
| `diagram-design/SKILL.md` (Tier 2) | 407 lines / 38,362 B | **127 lines / 9,365 B** | **-75.6%** (split 2 `references/*.md` files) |
| `ag-wsl-budget` (Tier 1 Antigravity WSL) | `enabledPluginSkills=36`, `~7,139/20,000 tok` | **`enabledPluginSkills=14`, `~4,685/20,000 tok`** | **-22 plugin skills / -34.4% tokens** (soft-disabled `clerk`, `railway`) |
| `AGENTS.md` (thin global core) | 3,946 B | **4,208 B** | +262 B (added 1 Fresh-Context Evaluator sentence) |
| `~/.codex/AGENTS.md` (generated) | 10,128 B | **10,390 B** | Synced via `sync-policy.mjs` (`policyHash=true`) |
| `templates/project-harness/` | none | **9 files + 3 test suites (0 dep)** | New (`AGENTS.md.template`, `feature_list.example.json`, `init.sh`, `validate-feature-list.mjs`, `post-edit-check.mjs`, `ralph-runner.sh`) |

## 2. Verification Results (M1–M4 Evidence Ladder)

| Item | Level | Real Evidence |
|---|---|---|
| Preservation of 3 skills after `references/` split | **M2** | `fm_exact=True`, `missing_headings=0`, `broken_links=0` for all 3 skills (`humanizer`, `emil-design-eng`, `diagram-design`). Normalized relative links `assets/...` → `../assets/...` in 2 new files under `diagram-design/references/`. |
| Soft-disable `clerk`, `railway` plugins (WSL) | **M2** | `~/.gemini/config/config.json`: `clerk.enabled=false`, `railway.enabled=false`; `ag-wsl-budget` dropped `~7,139 → ~4,685/20,000 tok`. |
| Fresh-Context Evaluator + shared core sync | **M2** | `sync-policy.mjs` (`sourceHash=7fca119d...`), `sync-shared-guidance.mjs --check` (`sharedSkills=43, current=true, pending=[]`). |
| `templates/project-harness/` & shared core tests | **M2** | `node --test`: **34/34 PASS** (13 new tests for `validate-feature-list`, `post-edit-check`, `ralph-runner` + 21 shared core tests for `managed-rule-block`, `route-hybrid-workflow`, `validate-handoff`). |
| 24-case Codex regression catalog | **M2** | `tools/codex-regression/check.mjs --list`: all **24** cases present (no immutable Codex files modified). |
| `tools/verify-ecosystem.mjs` | **M2 (10/11 PASS)** | `skill-pool`, `ag-wsl-budget`, `policy-sync`, `ref-integrity`, `ag-wsl`, `ag-win`, `codex-config`, `cursor-config`, `project-agents-md`, `mcp-hygiene`: **PASS**. Only `rollback-check` (older backup `2026-12-24-ecosystem-overhaul`) flagged hash drift on `archived-skills/cursor/diagram-design` and `archived-skills/cursor/humanizer` (pre-existing baseline failure because both have been symlinks pointing to `.agents/skills/` since Dec 11). |
| Dedicated backup for this run | **M2** | `backups/2026-12-24-agentic-harness-upgrade/restore.mjs --check`: **`ok: true`, `checkedFiles: 11`, `errors: []`**. |
| Cross-client M3 acceptance | **Partial M3** | - **Cursor hook:** `cursor-policy-hook.mjs` returns clean JSON.<br>- **Antigravity WSL:** loads the updated `AGENTS.md` on the next chat turn.<br>- **WSL Codex CLI (`/home/legion/.local/bin/codex`):** `codex-cli 0.169.0` runs `debug prompt-input`, but `/home/legion/.codex/AGENTS.md` is still the older `1,086 B` file (Nov 16), separate from `/mnt/c/Users/LEGION/.codex/AGENTS.md` (`10,390 B`).<br>- **Unavailable from WSL sandbox:** `install-cursor-bootstrap.mjs --status` (Windows SQLite DB) and `cmd.exe /c codex` (binfmt MZ). Open a new chat in Cursor Desktop / Codex Windows to confirm runtime M3. |

## 3. Rollback Command

```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/restore.mjs --restore
```
