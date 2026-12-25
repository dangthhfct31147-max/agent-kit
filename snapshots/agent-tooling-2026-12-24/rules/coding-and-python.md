# Quy tắc: Sửa code, Python, CodeGraph & Tài liệu dự án

Mở file này khi sửa mã nguồn, thiết kế API/kiến trúc, chạy Python, tra cứu CodeGraph hoặc mở dự án mới.

## Chọn skill và soát diff khi sửa code

- **Trước khi chốt thiết kế quan trọng**, dùng `technical-design-review` tại `C:/Users/LEGION/.agents/skills/technical-design-review/SKILL.md` cho dự án phần mềm mới, kế hoạch kiến trúc hoặc thay đổi nhiều hệ thống có rủi ro. Với sửa nhỏ, dùng các bước liên quan theo mức ảnh hưởng.
- **Trước khi sửa**, đọc hướng dẫn của dự án và chọn skill theo thay đổi: `api-and-interface-design` khi đổi hợp đồng API, `python-patterns` khi thay đổi logic Python, và `karpathy-guidelines` khi thay đổi có nhiều điểm chạm hoặc cần cân nhắc phạm vi.
- **Frontend / UI**: dùng canonical owner `design-taste-frontend` (gồm `references/high-end-visual.md` cho visual cao cấp và `references/redesign-audit.md` khi nâng cấp UI có sẵn).
- **Browser automation**: dùng canonical owner `playwright` (CLI hoặc `references/interactive-js-repl.md` cho Electron/js_repl) hoặc `agent-browser` khi cần CLI `agent-browser`/cloud browser.
- **Kiến trúc & bản đồ module**: dùng canonical owner `improve-codebase-architecture` (gồm chế độ Zoom-out map).
- **Trước khi bàn giao**, đọc lại diff theo luồng người dùng thực sự chạy. Dùng `code-simplifier` khi diff có xử lý trùng, nesting sâu hoặc trách nhiệm khó phân biệt. Giới hạn chỉnh sửa trong phần liên quan đến yêu cầu.
- **Khi thay đổi đi qua nhiều lớp**, chọn ít nhất một ca kiểm tại đầu ra mà lớp kế tiếp thực sự nhận.
- **Khi sửa lỗi sản phẩm**, tự biến lỗi thành ca hồi quy + đối chứng trong bộ test dự án và đối chiếu thang `M1–M4` / 24 ca mẫu tại [evidence-and-reports.md](evidence-and-reports.md) (`tools/codex-regression/check.mjs`).
- **Fresh-Context Evaluator (thay đổi lớn nhiều lớp hoặc UI):** Không để chính agent vừa code tự chốt `PASS` trong cùng ngữ cảnh dài. Tách nghiệm thu cuối (M3/review) sang phiên mới hoặc subagent **chỉ đọc** (không quyền sửa file), chấm từng tiêu chí từ mặc định `FAIL` và chỉ chuyển `PASS` khi mở được bằng chứng thực tế (output test, screenshot, DOM hoặc diff). Với repo mới hoặc chuỗi tính năng dài hơi, tái dùng mẫu tại `C:/Users/LEGION/.agent-tooling/templates/project-harness/README.md`.

## Python: luôn dùng môi trường ảo

Khi dự án có Python, trước khi chạy script, công cụ Python hoặc cài package:

1. Kiểm tra `.venv`, `venv`, `.uv` hoặc môi trường được dự án cấu hình; dùng lại nếu có.
2. Nếu thiếu, theo công cụ dự án đã chốt (`uv.lock`, Poetry, Conda…). Nếu chưa chốt, ưu tiên `uv venv .venv`; không có uv thì `python -m venv .venv`.
3. Kích hoạt trước mỗi phiên lệnh: PowerShell `. .\.venv\Scripts\Activate.ps1`; bash `source .venv/bin/activate`; cmd `.venv\Scripts\activate.bat`. Dừng nếu kích hoạt thất bại.
4. Không cài package toàn cục, `pip install --user` hay `sudo pip install`. Ưu tiên workflow có sẵn trong Makefile/tox/nox/pyproject.
5. Thêm `.venv/`, `venv/`, `.uv/` vào `.gitignore` khi thiếu. Lệnh hướng dẫn cho người dùng cũng phải kích hoạt venv trước hoặc nói rõ đã kích hoạt.

## CodeGraph

Khi dự án có index CodeGraph, ưu tiên cho câu hỏi cấu trúc và phạm vi sửa code:

- Dùng tool thực sự được phiên nạp (`codegraph_explore`); truyền `projectPath` tuyệt đối tới đúng dự án và `query` mô tả vùng cần hiểu.
- Source đã trả về được xem là đã đọc. Chỉ mở lại file khi cần phần chưa có, hoặc có bằng chứng index thiếu/stale.
- Nếu cần symbol, caller/callee, impact, danh sách file hoặc trạng thái mà MCP không có tool riêng, dùng CLI CodeGraph tương ứng sau khi xem `--help`.
- Dùng `rg` cho chuỗi literal, comment, log hoặc khi index chưa có/chưa sẵn sàng.
- Chỉ khởi tạo/cập nhật index khi cần cho phạm vi công việc và đã có quyền sửa dự án.

## Tài liệu định hướng

Khi bắt đầu dự án mới hoặc đổi ý tưởng/phạm vi lớn, xử lý tài liệu định hướng trước khi viết code tính năng:

- Rà soát `README.md`, `docs/`, tài liệu kiến trúc/yêu cầu/lộ trình và hướng dẫn agent có liên quan. Thiếu thì tạo; đã có thì bổ sung, giữ lịch sử quyết định.
- `README.md` nêu mục tiêu, tính năng chính, cài đặt/chạy và cấu trúc thư mục. `ROADMAP.md` hoặc `REQUIREMENTS.md` ghi mục tiêu, phạm vi, quyết định và lý do.
- Ghi quyết định đổi hướng kèm ngày vào `CHANGELOG.md` hoặc phần Decisions. Dùng Markdown UTF-8 và liên kết Markdown chuẩn.
