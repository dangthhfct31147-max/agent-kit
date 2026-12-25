# 3-Client Sync Overhaul, Skill Cleanup & Automated Verification — Dec 24, 2026

## 1. Why Antigravity Previously Missed the Shared Skill Pool

Checking official Antigravity docs (`rules.md`, `skills.md`, `customization-discovery.md`) and inspecting the live machine surfaced four root causes:

1. **Antigravity WSL had empty global config:** `/home/legion/.gemini/config/AGENTS.md` (and `GEMINI.md`) did not exist, `/home/legion/.gemini/config/skills.json` did not exist, and `/home/legion/.gemini/config/mcp_config.json` was 0 bytes. The Dec 5 `skills.json` had been written to Windows (`/mnt/c/Users/LEGION/.gemini/config/skills.json`) instead of WSL, where all 36 recent Antigravity sessions ran.
2. **Wrong legacy directory:** Antigravity App **does not read** `~/.gemini/skills/` or `~/.gemini/antigravity/skills/` (which held 11–14 duplicate `hyperframes*`/`media-use` copies). It reads `~/.gemini/config/skills/`, `~/.gemini/config/skills.json`, and `~/.agents/skills/` (where `~` in WSL is `/home/legion`, not `/mnt/c/Users/LEGION`).
3. **Customization budget overflow (20,000 tokens):** Enabling too many plugins (>180 plugin skills) caused Antigravity to truncate skill descriptions from prompts, preventing automatic skill triggering.
4. **Windows-only paths in `sync-shared-guidance.mjs`:** Running from WSL failed on hardcoded `C:/...` vs. `/mnt/c/...` comparisons, and the script statically listed only 12 old skills.

**Resolution:** Updated [sync-shared-guidance.mjs](../sync-shared-guidance.mjs) for cross-platform paths (`C:/...` ↔ `/mnt/c/...`) and automatic scanning of the shared pool (`41` portable + `6` selected Codex skills = **47 skills**). Installed synced `AGENTS.md` + `skills.json` for both Antigravity WSL (`/home/legion/.gemini/config/`) and Windows (`/mnt/c/Users/LEGION/.gemini/config/`). Soft-disabled 3 rarely used WSL plugins (`firebase`, `google-antigravity-sdk`, `linear`), keeping estimated metadata around **~13,373 / 20,000 tokens** (below truncation).

---

## 2. Before / After Comparison

| Metric | Before (Dec 24) | After (Dec 24) | Change |
| --- | ---: | ---: | --- |
| Total manifests (`inventory.mjs`, 6 roots) | 420 | 116 | **-72%** |
| Unique names (`uniqueNames`) | 252 | 115 | **-54%** |
| Duplicate groups (`duplicateGroups`) | 122 | 1* | **-99%** *(only internal `canvas` in `.cursor/skills-cursor`)* |
| `metadataChars` across 6 roots | 138,465 | 27,879 | **-80%** |
| Portable pool (`~/.agents/skills`) | 183 | 41 | Trimmed + added `handoff-checkpoint` |
| Codex skills (`~/.codex/skills`, excl. `.system`) | 42 | 15 | Kept native/macro/web-ref only |
| Cursor skills (`~/.cursor/skills`) | 65 | 10** | Kept referenced Cursor-native only |
| Legacy `win_gemini` / `win_ag` | 11 / 11 | 0 / 0 | Archived all duplicates |
| Stale Codex `[[skills.config]]` disables | 103 | 0 | Removed (including 8 blocking the shared pool) |
| Codex plugins enabled / disabled | 36 / 1 | 24 / 13 | Disabled 12 off-stack plugins |
| Cursor MCP enabled / total | 23 / 23 | 7 / 23 | Kept 7 core MCPs (`agentmemory`, `chrome-devtools`, `codegraph`, `codex-apps`, `cua-driver`, `github`, `railway`) |
| Cursor `AppData/User/rules` `alwaysApply: true` | 15 (38.8 KB) | 0 | Eliminated legacy rule conflicts |
| Antigravity WSL `AGENTS.md` + `skills.json` | Missing | Present (47 skills) | Synced to same source as Codex & Cursor |
| Primary repos with `AGENTS.md` | 3 / 5 | 5 / 5 | Added `kali-ai/AGENTS.md` & `FolderFlow/AGENTS.md` |

*\* `inventory.mjs` still reported `issues: 8` from **8 pre-existing dead `agentmemory/0.9.33` junctions** in `.cursor/skills/` (Codex upgraded cache to `0.9.40`). Preserved per `_JUNCTION-WARNING.md`; removed only the 1 dead `strix-ai-testing` symlink pointing to a newly archived skill.*
*\*\* Includes 9 real directories + symlink `verification-before-completion` pointing to `.superpowers/repo/skills/`.*

---

## 3. GitHub Skill Updates (10/10 Available)

All previous versions were backed up to `backups/2026-12-24-ecosystem-overhaul/archived-skills/pre-update/` before overwriting:

| Skill | GitHub Repo | New Commit | Status |
| --- | --- | --- | --- |
| `emil-design-eng` | `emilkowalski/skills` | `82d613b` | UPDATED |
| `context7-cli` | `upstash/context7` | `2c64c49` | UPDATED |
| `design-taste-frontend` | `Leonxlnx/taste-skill` | `bada7b7` | UPDATED |
| `agent-browser` | `mxyhi/ok-skills` | `ebc94d8` | UPDATED |
| `planning-with-files` | `mxyhi/ok-skills` | `ebc94d8` | UPDATED |
| `playwright` | `openai/skills` | `49f948f` | UPDATED |
| `playwright-interactive` | `openai/skills` | `49f948f` | UPDATED |
| `screenshot` | `openai/skills` | `49f948f` | UPDATED |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | `18e8440` | UPDATED |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | `18e8440` | UPDATED (normalized `description: >-`) |

**Kept local versions (removed/merged upstream):** `high-end-visual-design`, `redesign-existing-projects` (`Leonxlnx/taste-skill` v2.6), and `autoresearch` (`mxyhi/ok-skills`).

---

## 4. Workspace Discipline, DoD & Deterministic Verifiers

- **New portable skill:** `C:/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md` (writes/reads compact `<= 60`-line `.agent-handoff.md` across clients).
- **Updated [AGENTS.md](../AGENTS.md) (9,943 bytes) & [workflows.md](../workflows.md):** added workspace discipline, 4-line DoD template, and `git push` verification (`remote + branch + SHA + git ls-remote`).
- **Added project-level `AGENTS.md`:** `E:/Work/Local/Projects/kali-ai/AGENTS.md` and `E:/Work/Local/Projects/FolderFlow/AGENTS.md`.
- **Verifier 1 — [verify-ecosystem.mjs](../tools/verify-ecosystem.mjs):** checks skill pool, Antigravity WSL token budget, `AGENTS.md` sync hash, `SKILL.md`/macro links, 3-client configs, 5 repo `AGENTS.md` files, and `restore.mjs --check`.
- **Verifier 2 — `E:/Work/Local/Projects/kali-ai/verify-kali.mjs`:** runs 24 unit test files (`pass=124, fail=0`), `benchmark-behavior.mjs --dry-run` (`5/5`), `benchmark-score.mjs` (`57.8/100`), checks `README.md`/`reload-kali-services.ps1` drift (caught a real warning: `reload-kali-services.ps1` was older than `context-compressor.mjs`), and runs `--audit-latest` on the newest log (`tokens=0 loops=0 timeouts=0 504=0 ctxOverflow=0 failed=0`).

---

## 5. Level-3 Acceptance Limits & Check/Rollback Commands

- **Antigravity WSL:** config files verified on disk and via `verify-ecosystem.mjs`. Global `AGENTS.md` and `skills.json` load on the **next chat turn / new chat** (not guaranteed inside the current turn).
- **Codex Windows:** synced via `sync-policy.mjs`. From WSL interop, `powershell.exe` cannot see `C:\Program Files\WindowsApps\OpenAI.Codex*\app\resources\codex.exe` (MSIX permissions), so run the following directly in Windows PowerShell for level-3 verification:
  ```powershell
  codex debug prompt-input "Verify save behavior after reopening the app" | node C:\Users\LEGION\.agent-tooling\tools\check-codex-macros.mjs
  ```
- **Cursor Windows:** `cursor-policy-hook.mjs` smoke test returned valid JSON (`echo '{}' | node cursor-policy-hook.mjs`). Cursor CLI reported `Authentication required`; re-login or open a new Cursor Desktop chat to verify loading the 7 MCPs and updated rules.
- **Rollback:** all **38 config files + 291 archived/pre-update skill directories** live at `backups/2026-12-24-ecosystem-overhaul/`:
  ```bash
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --check
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --rehearse
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --restore
  ```
