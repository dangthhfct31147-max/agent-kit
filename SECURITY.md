# Chính sách bảo mật

## Nguyên tắc an toàn của repo công khai

- Kho lưu trữ này chỉ chứa tài liệu, script Node.js (0 dependency), benchmark thực nghiệm và snapshot cấu hình đã lọc sạch secret.
- Script `scripts/export-runs.mjs` chỉ đọc từ nguồn gốc và tự động thay API key, token, private key và CSRF token bằng `[REDACTED]` trước khi ghi file.
- Các lệnh có tác động ghi cấu hình hoặc khôi phục trong `agent-ops.mjs` (`rollback`, `profile`) mặc định chạy ở chế độ chỉ đọc (`--check` / dry-run) và yêu cầu xác nhận trước khi truyền `--apply`.

## Cách báo cáo lỗ hổng hoặc rò rỉ thông tin

Nếu phát hiện lỗ hổng bảo mật hoặc dữ liệu nhạy cảm vô tình xuất hiện trong repo:

1. **Không** đăng nội dung secret hoặc chi tiết khai thác công khai trong GitHub Issue.
2. Mở một báo cáo riêng qua mục **Security → Advisories → Report a vulnerability** trên GitHub repo `dangthhfct31147-max/agent-kit`, hoặc gửi email tới maintainer (`dangthhfct31147@gmail.com`).
3. Nêu rõ đường dẫn file, số dòng liên quan và loại rủi ro để maintainer thu hồi key (nếu có) và xử lý kịp thời.
