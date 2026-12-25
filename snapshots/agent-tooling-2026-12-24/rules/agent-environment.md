# Quy tắc: Bảo trì môi trường agent, MCP, Skill & Đồng bộ 3 client

Mở file này khi sửa rule, skill, hook, MCP, cấu hình client hoặc tra API thư viện qua Context7.

## Rút kinh nghiệm kiểm môi trường agent — 10/11/2026

- Với file cấu hình, bản sao hoặc log có thể chứa credential, dùng bộ đọc chỉ xuất tên trường, trạng thái có/thiếu, đường dẫn và số đếm. Báo cáo, kế hoạch và hướng dẫn tiếp theo chỉ ghi tên secret hoặc biến môi trường.
- Trước khi sửa tài nguyên dùng chung giữa các client, xác định client sở hữu, nơi thực sự nạp cấu hình, nguồn môi trường của tiến trình và phạm vi ảnh hưởng.
- Kiểm cấu trúc hợp lệ, chạy bằng dữ liệu giả và nghiệm thu trên client/provider thật là ba mức bằng chứng riêng. `exit=0` của hook không chứng minh đã hoạt động; phải kiểm tác dụng qua client.
- Với thay đổi cấu hình hoặc quy tắc, phân biệt xác nhận ghi, đọc lại đúng nội dung và client thực sự nạp/thực thi. Nếu báo ghi thành công nhưng đọc lại rỗng hoặc khác, ghi chưa xác minh; không thêm bản trùng hay sửa database trực tiếp để ép thành công.
- Nếu thiếu credential hay thao tác bên ngoài, ghi checkpoint đang chờ và hệ quả khi khởi chạy. Chỉ khẳng định API/config không hỗ trợ sau khi đã kiểm nguồn đúng phiên bản hoặc tái hiện hành vi.

## Chọn skill và kiểm chứng

- Khi ví dụ trong skill khác tool/schema đang nạp, dùng hợp đồng thực tế; chỉ truyền tham số được hỗ trợ.
- Chọn skill có workflow phù hợp và công cụ thực sự có sẵn. Chỉ đọc tài liệu phụ khi cần cho tác vụ.
- Kiểm tra nguồn upstream trước khi cập nhật; giữ đường khôi phục (backup private + SHA-256 + `restore.mjs`) khi dọn skill/hướng dẫn.
- Tra phiên bản, API hoặc cách dùng thư viện qua **Context7 MCP** mặc định. Dùng `context7-cli` khi cần cấu hình CLI hoặc MCP gặp lỗi.

## Lõi chung của các client

- Nguồn quy tắc chung là `C:/Users/LEGION/.agent-tooling/AGENTS.md`. Sửa nguồn rồi chạy `node C:/Users/LEGION/.agent-tooling/sync-policy.mjs` để cập nhật bản Codex được sinh. Cursor dùng User Rules native + hook `sessionStart`. Antigravity dùng file include + `skills.json` riêng cho Windows/WSL.
- Khi bảo trì môi trường agent, đọc `C:/Users/LEGION/.agent-tooling/README.md` và `REQUIREMENTS.md`. Sau khi đổi danh mục skill, chạy `node sync-shared-guidance.mjs` rồi `--check`, và chạy `node tools/verify-ecosystem.mjs`.
- Trước khi ghi vào skill/rule qua symlink, junction hoặc hardlink, xác định đích thật và phạm vi đã được giao. Không ghi xuyên liên kết sang client khác ngoài phạm vi.
- Skill portable nằm trong `C:/Users/LEGION/.agents/skills`. Với tên nằm trong [danh mục dùng chung](../shared-skills.md), mở đúng `SKILL.md` ở gói nguồn. Cache plugin do plugin manager quản lý; không sửa trực tiếp.
- AgentMemory dùng daemon/store local đã khai báo; mất daemon phải báo unavailable, không coi fallback RAM là lưu bền. Chỉ ghi nhớ khi người dùng yêu cầu hoặc cho phép rõ.
- Cursor dùng ứng dụng Codex qua bridge `codex-apps/`, chỉ với tool đọc nằm trong allowlist. Credential và quyết định approval ở Codex.

## Rút kinh nghiệm từ lịch sử chat (Build Partner — 3 client)

- Khi người dùng yêu cầu rút kinh nghiệm từ lịch sử chat Codex (trên **Codex, Cursor hoặc Antigravity**), dùng đúng nguồn chung: `C:/Users/LEGION/.codex/skills/build-partner/SKILL.md` (WSL: `/mnt/c/Users/LEGION/.codex/skills/build-partner/SKILL.md`) và [hướng dẫn đọc lịch sử](../../.codex/skills/build-partner/references/history.md).
- Dùng `scripts/session-history.mjs` (đọc cả `.jsonl` và `.jsonl.zst` bằng Node có `createZstdDecompress`, không giải nén ra đĩa; đã kiểm trên Windows Node 26 và WSL Node 24). Luôn chốt `--since`/`--until`, truyền `--exclude <ID_chat_hiện_tại>` khi biết, hợp nhất theo chat ID, kiểm `readErrors` trước khi kết luận độ bao phủ và không tự quét lịch sử nếu người dùng không yêu cầu.
