# Quy tắc: Thao tác nền Windows, DevTools & Hiệu năng Desktop

Mở file này khi thao tác ứng dụng desktop Windows, ghi performance trace trình duyệt hoặc thiết kế app Windows ảnh hưởng CPU/GPU/pin.

## Thao tác nền trên Windows

- Ưu tiên **MCP Cua Driver** trước Computer Use của nền tảng cho các ứng dụng trong [phạm vi đã cấu hình](C:/Users/LEGION/.agent-tooling/reports/agent-tools-2026-12-11.md).
- Dùng chế độ background và kiểm kết quả trong ứng dụng. Khi thao tác cần foreground, phối hợp với người dùng trước khi dùng Computer Use.
- Dùng **Chrome DevTools MCP** với Chrome headless riêng để ghi performance trace và chẩn đoán console hoặc network chuyên sâu.

## Ứng dụng desktop Windows

- Khi tạo app hoặc thêm luồng có ảnh hưởng đáng kể đến CPU, GPU, bộ nhớ hay pin, đọc [kế hoạch hiệu năng cho ứng dụng Windows](C:/Users/LEGION/.agent-tooling/windows-app-performance.md) trước khi chốt thiết kế.
- Lập mục tiêu và cách kiểm cho cả máy chỉ có GPU tích hợp và máy có GPU rời, kể cả hybrid.
- Dùng skill riêng của stack khi phù hợp (ví dụ `winui-app` cho WinUI 3 / Windows App SDK).
