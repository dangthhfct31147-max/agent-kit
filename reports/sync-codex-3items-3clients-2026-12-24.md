# Đồng bộ 3 mục mới từ Codex sang Cursor & Antigravity (Win/WSL) — 24/12/2026

## Phạm vi & 3 mục đã áp dụng

Xem từ đợt cập nhật của Codex (08:08–08:15 ngày 24/12/2026, tham khảo [codex-regression-2026-12-24.md](codex-regression-2026-12-24.md)):

1. **Quy tắc tự tạo ca hồi quy + đối chứng và thang bằng chứng `M1–M4`:** đưa vào lõi chung [AGENTS.md](../AGENTS.md) (`3,946 B`) và chi tiết tại [rules/evidence-and-reports.md](../rules/evidence-and-reports.md) + [rules/coding-and-python.md](../rules/coding-and-python.md).
2. **Bộ 24 ca mẫu & trình chấm `tools/codex-regression/check.mjs`:** bổ sung đường dẫn/lệnh chạy cho cả Windows (`C:/...`) và WSL/Antigravity (`/mnt/c/...`).
3. **`build-partner` hỗ trợ `.jsonl.zst`, hợp nhất chat ID, kiểm `readErrors` & lọc replay:** bổ sung con trỏ tường minh trong [rules/agent-environment.md](../rules/agent-environment.md) trỏ về đúng nguồn chung `.codex/skills/build-partner` (không nhân bản skill).

**Bảo toàn nguyên trạng bản gốc của Codex:** `11/11` file bất biến trong `backups/2026-12-24-codex-regression-0808/after.json` (`codex-macros.md`, `tools/codex-regression/*`, `.codex/skills/build-partner/*`) giữ nguyên **100% SHA-256** (`mismatches: []`).

## Mức bằng chứng thực đạt

| Hạng mục | Mức | Bằng chứng |
|---|---|---|
| Đồng bộ nguồn & 3 client | **M2** | `sync-policy.mjs` (`changed: true`, `AGENTS.md = 3,946 B`); `sync-shared-guidance.mjs --check` (`sharedSkills: 43, current: true`); `cursor-policy-hook.mjs` JSON OK; `restore.mjs --check` (`8/8` file SHA-256 OK). |
| Bộ test hồi quy & lõi chung (WSL Node v24) | **M2** | `node --test`: **118/118 PASS** (`97` tests Codex mới + `21` tests lõi chung). |
| Định tuyến rule pointer từ `AGENTS.md` | **M2** | BM25 check **12/12 PASS** (gồm cả 2 truy vấn mới về `M1–M4 / check.mjs` và `build-partner .jsonl.zst`). |
| Tự chấm bằng `tools/codex-regression/check.mjs` | **M2** | `reuse`, `docs`, `routing`: **PASS** (`level: 2, target: 2`); `--list` trả đúng **24 ca**. |
| Lượt model thực tế trên Cursor Desktop / Codex Windows / Antigravity chat mới | **Chưa đạt M3** | Chưa mở chat mới trên cả 3 app sau khi ghi; `codex.cmd debug prompt-input` chưa chạy được trong WSL sandbox. |

## Rollback

```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-sync-codex-3items-to-3clients/restore.mjs --restore
```
