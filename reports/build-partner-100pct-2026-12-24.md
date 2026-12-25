# Hoàn tất 100% cả 5 đề xuất từ `build-partner` — 24/12/2026

## Tóm tắt kết quả

| # | Đề xuất `build-partner` | Trạng thái | Bằng chứng xác minh |
| --- | --- | :---: | --- |
| 1 | Chống quên ghi `README.md` & script ở `kali-ai` | **100%** | `kali-ai/AGENTS.md`, thêm `[switch]$Verify` trong `reload-kali-services.ps1`, cập nhật `README.md`. `verify-kali.mjs --audit-latest`: **`docs-script-drift PASS`** (5/5 PASS). |
| 2 | Skill `handoff-checkpoint` xuyên 3 client | **100%** | Tạo validator `scripts/validate-handoff.mjs` + `validate-handoff.test.mjs` (**3/3 PASS**). Ghi & xác minh checkpoint thật đầu tiên tại `kali-ai/.agent-handoff.md` (**PASS**, 21 dòng). |
| 3 | Lắp ghép Antigravity WSL vào lõi chung & hết cắt budget | **100%** | Tắt mềm 3 plugin 0 lần dùng trong 36 chat WSL (`canva`, `cloudflare`, `gemini-api`). `ag-wsl-budget`: `sharedSkills=47, enabledPluginSkills=36,` **`estTokens≈8183/20000`**. Đã nối `agentmemory` (8 tool) & `chrome-devtools` (37 tool). |
| 4 | Dọn "nợ cấu hình" Cursor & Codex + nghiệm thu mức 3 | **100%** | Gỡ an toàn 8 junction `agentmemory/0.9.33` chết (`[System.IO.Directory]::Delete($p, $false)`), cập nhật `_JUNCTION-WARNING.md`. `inventory.mjs`: **`issues: 0`**. Codex Windows `debug prompt-input` xác nhận nạp đủ `AGENTS.md`, macros & 6 skill chính (`true`). Hook `session-start.mjs` (`0.9.40`) trả `exitCode: 0`, `stderrLen: 0`. *(Giữ nguyên `sandbox_mode` hiện có theo nguyên tắc không tự đổi quyền.)* |
| 5 | Headless Batch Lab Runner cho `kali-ai` | **100%** | Tạo `batch-eval-runner.mjs`, `batch-labs.example.json`, `tests/batch-eval-runner.test.mjs`. `--dry-run` PASS (`1/2` clean, phân loại đúng `duplicate_probe_loop`, `http_504_streak`, `raw_control_token_leak`, `solved_signal_missing`). Tổng `kali-ai` tests: **25 file, pass=127, fail=0**. |

## Số liệu kiểm chứng cuối

- **`inventory.mjs` (6 root):** `manifests: 420 → 114`, `uniqueNames: 252 → 113`, `duplicateGroups: 122 → 1`, `metadataChars: 138.465 → 27.625` (**-80%**), **`issues: 16 → 0`**.
- **`tools/verify-ecosystem.mjs`:** **11/11 PASS** (`OVERALL: PASS`).
- **`kali-ai/verify-kali.mjs --audit-latest`:** **5/5 PASS** (`unit-tests 25 files pass=127 fail=0`, `behavior-dry-run 5/5`, `scorecard 57.8/100`, `docs-script-drift PASS`, `log-audit PASS`).
- **Backup bổ sung:** `backups/2026-12-24-proposal-closure/` (`wsl-gemini-config.json`, `removed-junctions.json`).

## Ghi chú trung thực về phạm vi ngoài máy

- **Chưa chạy batch live với GPU/`:8092` thật** (đã nghiệm thu end-to-end bằng loopback mock server trong `--dry-run` và unit/integration test).
- **Cursor CLI** vẫn cần người dùng tự đăng nhập lại khi muốn chạy headless; **Cursor Desktop** sẽ nạp cấu hình MCP/rule mới ở chat mới.
- **Lượt chat Antigravity kế tiếp** sẽ áp dụng ngân sách `~8.183/20.000 token` (0 skill bị cắt).
