# Đại tu đồng bộ 3 client, tinh gọn kho skill & kiểm chứng tự động — 24/12/2026

## 1. Vì sao Antigravity trước đây KHÔNG dùng chung pool skill với Codex & Cursor?

Qua đối chiếu tài liệu chính thức của Antigravity (`rules.md`, `skills.md`, `customization-discovery.md`) và kiểm tra trực tiếp trên máy:

1. **Antigravity WSL hoàn toàn trống cấu hình global:** Không tồn tại `/home/legion/.gemini/config/AGENTS.md` (hoặc `GEMINI.md`), không tồn tại `/home/legion/.gemini/config/skills.json`, và `/home/legion/.gemini/config/mcp_config.json` = 0 byte. File `skills.json` ngày 05/12 trước đó bị cài sang Windows (`/mnt/c/Users/LEGION/.gemini/config/skills.json`) thay vì WSL — nơi chạy toàn bộ 36 phiên Antigravity gần nhất.
2. **Nhầm thư mục legacy:** Antigravity App **không đọc** `~/.gemini/skills/` hay `~/.gemini/antigravity/skills/` (hai thư mục này chứa 11–14 bản sao `hyperframes*`/`media-use` trùng lặp). Antigravity App chỉ đọc `~/.gemini/config/skills/`, `~/.gemini/config/skills.json`, và `~/.agents/skills/` (ở WSL `~` là `/home/legion`, không phải `/mnt/c/Users/LEGION`).
3. **Vượt trần ngân sách customization (20.000 token):** Bật quá nhiều plugin (trước đây >180 skill từ plugin) khiến hệ thống cắt bỏ mô tả skill trong prompt, làm model gần như không tự kích hoạt được skill.
4. **Script đồng bộ `sync-shared-guidance.mjs` chỉ hỗ trợ đường dẫn Windows:** Chạy từ WSL bị lỗi cứng do so sánh `C:/...` với `/mnt/c/...`, và chỉ khai báo tĩnh 12 skill cũ.

**Cách đã xử lý:** Sửa [sync-shared-guidance.mjs](../sync-shared-guidance.mjs) hỗ trợ đa nền tảng (`C:/...` ↔ `/mnt/c/...`) và tự quét pool chung (`41` portable + `6` Codex chọn lọc = **47 skill**). Cài đồng bộ `AGENTS.md` + `skills.json` cho cả Antigravity WSL (`/home/legion/.gemini/config/`) và Windows (`/mnt/c/Users/LEGION/.gemini/config/`). Tắt mềm thêm 3 plugin ít dùng ở WSL (`firebase`, `google-antigravity-sdk`, `linear`), giữ tổng ước lượng metadata ~**13.373 / 20.000 token** (an toàn dưới ngưỡng cắt).

---

## 2. So sánh trước / sau

| Chỉ số | Trước (24/12) | Sau (24/12) | Thay đổi |
| --- | ---: | ---: | --- |
| Tổng manifest (`inventory.mjs`, 6 root) | 420 | 116 | **-72%** |
| Số tên duy nhất (`uniqueNames`) | 252 | 115 | **-54%** |
| Nhóm trùng tên (`duplicateGroups`) | 122 | 1* | **-99%** *(chỉ còn `canvas` nội bộ trong `.cursor/skills-cursor`)* |
| `metadataChars` toàn bộ 6 root | 138.465 | 27.879 | **-80%** |
| Portable pool (`~/.agents/skills`) | 183 | 41 | Tinh gọn + thêm `handoff-checkpoint` |
| Codex skills (`~/.codex/skills`, trừ `.system`) | 42 | 15 | Chỉ giữ native/macro/web-ref |
| Cursor skills (`~/.cursor/skills`) | 65 | 10** | Chỉ giữ Cursor-native được tham chiếu |
| Legacy `win_gemini` / `win_ag` | 11 / 11 | 0 / 0 | Đã archive toàn bộ bản trùng |
| Codex `[[skills.config]]` disabled rác | 103 | 0 | Gỡ sạch (gồm 8 mục chặn nhầm pool chung!) |
| Codex plugins bật / tắt | 36 / 1 | 24 / 13 | Tắt 12 plugin không thuộc stack |
| Cursor MCP bật / tổng | 23 / 23 | 7 / 23 | Giữ 7 MCP cốt lõi (`agentmemory`, `chrome-devtools`, `codegraph`, `codex-apps`, `cua-driver`, `github`, `railway`) |
| Cursor `AppData/User/rules` `alwaysApply: true` | 15 (38,8 KB) | 0 | Loại bỏ xung đột rule di sản |
| Antigravity WSL `AGENTS.md` + `skills.json` | Không có | Có (47 skill) | Đồng bộ cùng nguồn với Codex & Cursor |
| Repo chính có `AGENTS.md` | 3 / 5 | 5 / 5 | Bổ sung `kali-ai/AGENTS.md` & `FolderFlow/AGENTS.md` |

*\* `inventory.mjs` vẫn báo `issues: 8` là **8 junction `agentmemory/0.9.33` đã chết từ trước** trong `.cursor/skills/` (Codex đã nâng cache lên `0.9.40`). Giữ nguyên theo cảnh báo `_JUNCTION-WARNING.md`, chỉ gỡ 1 symlink chết `strix-ai-testing` trỏ tới skill vừa archive.*
*\*\* Gồm 9 thư mục thật + symlink `verification-before-completion` trỏ tới `.superpowers/repo/skills/`.*

---

## 3. Cập nhật skill từ GitHub (10/10 khả dụng)

Tất cả bản cũ đều được lưu tại `backups/2026-12-24-ecosystem-overhaul/archived-skills/pre-update/` trước khi ghi đè:

| Skill | Repo GitHub | Commit mới | Trạng thái |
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
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | `18e8440` | UPDATED (chuẩn hóa `description: >-`) |

**Giữ nguyên bản cục bộ (upstream đã gỡ/gộp):** `high-end-visual-design`, `redesign-existing-projects` (`Leonxlnx/taste-skill` v2.6), và `autoresearch` (`mxyhi/ok-skills`).

---

## 4. Kỷ luật Workspace, DoD & Deterministic Verifiers

- **Tạo skill portable mới:** `C:/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md` (ghi/đọc `.agent-handoff.md` gọn ≤ 60 dòng khi chuyển client).
- **Cập nhật [AGENTS.md](../AGENTS.md) (9.943 byte) & [workflows.md](../workflows.md):** thêm Kỷ luật Workspace, Tiêu chí xong (DoD) 4 dòng, quy tắc xác minh `git push` (`remote + branch + SHA + git ls-remote`).
- **Tạo `AGENTS.md` cấp dự án:** `E:/Work/Local/Projects/kali-ai/AGENTS.md` và `E:/Work/Local/Projects/FolderFlow/AGENTS.md`.
- **Verifier 1 — [verify-ecosystem.mjs](../tools/verify-ecosystem.mjs):** kiểm pool skill, ngân sách token Antigravity WSL, hash đồng bộ `AGENTS.md`, liên kết `SKILL.md`/macro, cấu hình 3 client, 5 repo `AGENTS.md`, và `restore.mjs --check`.
- **Verifier 2 — `E:/Work/Local/Projects/kali-ai/verify-kali.mjs`:** chạy 24 file unit test (`pass=124, fail=0`), `benchmark-behavior.mjs --dry-run` (`5/5`), `benchmark-score.mjs` (`57.8/100`), kiểm drift `README.md`/`reload-kali-services.ps1` (phát hiện cảnh báo thật: `reload-kali-services.ps1` cũ hơn `context-compressor.mjs`), và `--audit-latest` quét tự động log mới nhất (`tokens=0 loops=0 timeouts=0 504=0 ctxOverflow=0 failed=0`).

---

## 5. Giới hạn nghiệm thu mức 3 & Lệnh kiểm tra / khôi phục

- **Antigravity WSL:** File cấu hình đã đọc lại & qua `verify-ecosystem.mjs`. Theo cơ chế Antigravity, global `AGENTS.md` và `skills.json` mới sẽ tự nạp ở **lượt chat kế tiếp / chat mới** (chưa khẳng định phiên hiện tại đã nạp lại).
- **Codex Windows:** `sync-policy.mjs` đã đồng bộ. Từ WSL interop, `powershell.exe` không thấy `C:\Program Files\WindowsApps\OpenAI.Codex*\app\resources\codex.exe` (giới hạn quyền MSIX), nên chạy lệnh sau trực tiếp trên PowerShell Windows để nghiệm thu mức 3:
  ```powershell
  codex debug prompt-input "Kiểm tra chức năng lưu sau khi mở lại ứng dụng" | node C:\Users\LEGION\.agent-tooling\tools\check-codex-macros.mjs
  ```
- **Cursor Windows:** `cursor-policy-hook.mjs` smoke test đạt JSON hợp lệ (`echo '{}' | node cursor-policy-hook.mjs`). Cursor CLI hiện vẫn báo `Authentication required`, cần đăng nhập lại CLI hoặc mở chat Cursor Desktop mới để kiểm nạp 7 MCP & rule mới.
- **Khôi phục (rollback) nếu cần:** Toàn bộ **38 cấu hình + 291 thư mục skill đã archive/pre-update** nằm tại `backups/2026-12-24-ecosystem-overhaul/`:
  ```bash
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --check
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --rehearse
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs --restore
  ```
