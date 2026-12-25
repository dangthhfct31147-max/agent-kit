# Hướng dẫn đóng góp

Tài liệu này mô tả quy trình đóng góp và kiểm tra bắt buộc khi gửi thay đổi vào repo `agent-kit` (`optimizing-agentic-coding`).

## Quy trình làm việc

1. Fork repo hoặc tạo một nhánh riêng từ `main`.
2. Thực hiện thay đổi gọn trong phạm vi liên quan, giữ nguyên dữ liệu thực đo gốc trong `runs/`, `reports/`, `benchmarks/` và `snapshots/` nếu không có yêu cầu cập nhật.
3. Chạy đầy đủ các lệnh kiểm tra cục bộ bên dưới trước khi commit.
4. Mở Pull Request mô tả ngắn gọn mục tiêu, phạm vi file và kết quả kiểm chứng.

## Lệnh kiểm tra bắt buộc trước khi gửi PR

```bash
# 1. Chạy test của bộ benchmark thực nghiệm
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs

# 2. Smoke check công cụ CLI trong snapshot
node snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs --help
node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs --list > /dev/null

# 3. Kiểm tra XML hợp lệ cho banner SVG
python3 -c "import xml.etree.ElementTree as ET; ET.parse('assets/hero-banner.svg')"
```

## Quy định về dữ liệu và bảo mật

- Không commit API key, token, private key, file `.env` hoặc đường dẫn riêng tư chứa secret.
- Mọi lượt chạy và báo cáo mới khai báo trong `manifest.json` phải xuất qua `node scripts/export-runs.mjs` để đi qua bộ lọc secret (`[REDACTED]`).
- Giữ định dạng xuống dòng `LF` và mã hóa `UTF-8` theo `.gitattributes` và `.editorconfig`.
