# Nghiệm thu nâng cấp Agentic Harness (4 bước) — 24/12/2026

## 1. Tóm tắt thay đổi & số đo trước/sau

| Hạng mục | Trước | Sau | Thay đổi |
|---|---:|---:|---:|
| `humanizer/SKILL.md` (Tầng 2) | 504 dòng / 33.628 B | **87 dòng / 8.651 B** | **-74,3%** (tách 2 file `references/patterns-*.md`) |
| `emil-design-eng/SKILL.md` (Tầng 2) | 678 dòng / 27.918 B | **83 dòng / 5.893 B** | **-78,9%** (tách 3 file `references/*.md`) |
| `diagram-design/SKILL.md` (Tầng 2) | 407 dòng / 38.362 B | **127 dòng / 9.365 B** | **-75,6%** (tách 2 file `references/*.md`) |
| `ag-wsl-budget` (Tầng 1 Antigravity WSL) | `enabledPluginSkills=36`, `~7.139/20.000 tok` | **`enabledPluginSkills=14`, `~4.685/20.000 tok`** | **-22 plugin skills / -34,4% tokens** (tắt mềm `clerk`, `railway`) |
| `AGENTS.md` (lõi mỏng toàn cục) | 3.946 B | **4.208 B** | +262 B (thêm 1 câu Fresh-Context Evaluator) |
| `~/.codex/AGENTS.md` (bản sinh) | 10.128 B | **10.390 B** | Đồng bộ qua `sync-policy.mjs` (`policyHash=true`) |
| `templates/project-harness/` | chưa có | **9 file + 3 bộ test (0 dep)** | Mới (`AGENTS.md.template`, `feature_list.example.json`, `init.sh`, `validate-feature-list.mjs`, `post-edit-check.mjs`, `ralph-runner.sh`) |

## 2. Kết quả kiểm chứng theo thang bằng chứng M1–M4

| Hạng mục | Mức | Bằng chứng thực tế |
|---|---|---|
| Bảo toàn 3 skill sau khi tách `references/` | **M2** | `fm_exact=True`, `missing_headings=0`, `broken_links=0` cho cả 3 skill (`humanizer`, `emil-design-eng`, `diagram-design`). Đã chuẩn hóa link tương đối `assets/...` → `../assets/...` trong 2 file mới của `diagram-design/references/`. |
| Tắt mềm plugin `clerk`, `railway` (WSL) | **M2** | `~/.gemini/config/config.json`: `clerk.enabled=false`, `railway.enabled=false`; `ag-wsl-budget` giảm `~7.139 → ~4.685/20.000 tok`. |
| Fresh-Context Evaluator + đồng bộ lõi chung | **M2** | `sync-policy.mjs` (`sourceHash=7fca119d...`), `sync-shared-guidance.mjs --check` (`sharedSkills=43, current=true, pending=[]`). |
| Bộ test `templates/project-harness/` & lõi chung | **M2** | `node --test`: **34/34 PASS** (13 test mới cho `validate-feature-list`, `post-edit-check`, `ralph-runner` + 21 test lõi chung `managed-rule-block`, `route-hybrid-workflow`, `validate-handoff`). |
| Bộ mẫu 24 ca Codex regression | **M2** | `tools/codex-regression/check.mjs --list`: đủ **24** ca (không chỉnh sửa bất kỳ file bất biến nào của Codex). |
| `tools/verify-ecosystem.mjs` | **M2 (10/11 PASS)** | `skill-pool`, `ag-wsl-budget`, `policy-sync`, `ref-integrity`, `ag-wsl`, `ag-win`, `codex-config`, `cursor-config`, `project-agents-md`, `mcp-hygiene`: **PASS**. Riêng `rollback-check` (backup cũ `2026-12-24-ecosystem-overhaul`) báo lệch hash ở 2 mục `archived-skills/cursor/diagram-design` và `archived-skills/cursor/humanizer` (đã fail sẵn ở baseline trước khi sửa vì cả 2 là symlink từ 11/12 trỏ thẳng về `.agents/skills/`). |
| Backup riêng đợt này | **M2** | `backups/2026-12-24-agentic-harness-upgrade/restore.mjs --check`: **`ok: true`, `checkedFiles: 11`, `errors: []`**. |
| Nghiệm thu M3 xuyên 3 client | **M3 một phần** | - **Cursor hook:** `cursor-policy-hook.mjs` trả JSON sạch.<br>- **Antigravity WSL:** nạp `AGENTS.md` mới ở lượt chat kế tiếp.<br>- **WSL Codex CLI (`/home/legion/.local/bin/codex`):** `codex-cli 0.169.0` chạy được `debug prompt-input`, nhưng `/home/legion/.codex/AGENTS.md` vẫn là file cũ `1.086 B` (16/11) tách biệt với `/mnt/c/Users/LEGION/.codex/AGENTS.md` (`10.390 B`).<br>- **Chưa chạy được từ WSL sandbox:** `install-cursor-bootstrap.mjs --status` (SQLite DB Windows) và `cmd.exe /c codex` (binfmt MZ). Cần mở chat mới trên Cursor Desktop / Codex Windows để xác nhận M3 runtime. |

## 3. Lệnh rollback

```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/restore.mjs --restore
```
