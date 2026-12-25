# Kiểm hồi quy và nghiệm thu Codex · 24/12/2026

Đã kiểm trên Windows, Node 26.15.1, Codex CLI 0.180.0-alpha.5.1. Phạm vi là Codex. Không đổi cấu hình dịch vụ khác. Không chạy tác vụ nền, ghi memory hoặc lưu transcript. Các thư mục cấu hình này không phải Git checkout. Bản sao riêng và hash trước/sau nằm trong [thư mục sao lưu](../backups/2026-12-24-codex-regression-0808/).

## Kết quả

- **M3 cho đọc lịch sử**. So với metadata lịch sử Codex Desktop local của kỳ 10–24/12/2026, hai đầu lúc 07:40:36 UTC+7, loại chat hiện tại. [Helper](../../.codex/skills/build-partner/scripts/session-history.mjs) cũ thấy 16 ID. Bản mới tìm thấy đúng 31/31 ID từ 34 tệp. Có 28 chat chứa tin người dùng trong kỳ. Đọc theo từng ID thu 156 bản ghi sau bộ lọc kỹ thuật, không lỗi đọc. Ba ID có nhiều tệp. Cách đếm trước theo tên tệp chính chỉ thấy 147 bản ghi. Chín bản ghi bổ sung có cả khả năng phát lại khác giờ, không coi là chín yêu cầu mới. Không dùng các số này để suy ra năng suất hay số lỗi.
- **M3 cho nạp quy tắc**. [Nguồn riêng Codex](../codex-macros.md) được sinh vào AGENTS.md. Đồng bộ lại trả changed=false. Trong cả ProjectOS và aegis_folderflow, `codex debug prompt-input` qua [trình đối chiếu](../tools/check-codex-macros.mjs) xác nhận nạp nguyên văn nguồn mới, đủ 5 macro và đạt 8 phép kiểm so sánh. Không sửa hai dự án. Chưa đánh giá tỷ lệ tuân thủ của mô hình trên nhiệm vụ mới.
- **M2 cho bộ 24 ca mẫu**. [Bộ kiểm](../tools/codex-regression/README.md) đạt 73 kiểm tra danh mục và 4 kiểm tra hợp đồng CLI. [Build Partner](../../.codex/skills/build-partner/SKILL.md) đạt 20 kiểm thử và quick_validate. Tổng 97 kiểm thử Node. Ca history đã nhận dữ liệu chạy thật và trả mức 3. Các ca mẫu còn lại dùng dữ liệu giả. Chưa chứng minh hiệu quả M4 trên nhiều dự án.

## Kiểm lại khi đổi Node, Codex hoặc quy tắc

```powershell
$base = 'C:/Users/LEGION/.agent-tooling'
$qa = "$base/tools/codex-regression"
node --test "$qa/contracts/acceptance.test.mjs" "$qa/contracts/scenarios.test.mjs" "C:/Users/LEGION/.codex/skills/build-partner/scripts/session-history.test.mjs"
codex debug prompt-input "Kiểm tra lại lỗi đã sửa" | node "$base/tools/check-codex-macros.mjs"
```

Khi cần đánh giá lại lịch sử, theo [phạm vi và bộ lọc](../../.codex/skills/build-partner/references/history.md). Khi khôi phục, đối chiếu after.json và giữ các chỉnh sửa mới. Phục hồi nguồn theo before.json, chạy sync-policy.mjs để sinh lại quy tắc và kiểm lần hai. Chỉ gỡ tệp mới sau khi xác nhận không còn tham chiếu và hash vẫn khớp.
