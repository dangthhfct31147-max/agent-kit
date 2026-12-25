# AGENTS.md — optimizing-agentic-coding

Kho lưu trữ và hệ thống hóa các lượt chạy tối ưu Agentic Coding (19–24/12/2026) từ Antigravity và Codex để làm tư liệu tham khảo dài hạn cho công việc AI Engineer.

## Cấu trúc thư mục
- `assets/` — Banner SVG dùng cho trang chủ `README.md`.
- `README.md` — Trang chủ dự án, bảng số đo tổng hợp và hướng dẫn mở trong Antigravity.
- `docs/TIMELINE.md` — Dòng thời gian liên kết các phiên Codex, Antigravity, báo cáo và benchmark.
- `docs/PLAYBOOK.md` — Cẩm nang thực chiến AI Engineer (context, workflow, routing, M1–M4, anti-patterns).
- `runs/antigravity/` — 4 phiên Antigravity đã xuất sạch sang Markdown.
- `runs/codex/` — 5 phiên Codex đã xuất sạch sang Markdown (gộp rollout nhiều file nếu có).
- `reports/` — 9 báo cáo nghiệm thu từ `.agent-tooling/reports/` (22–24/12/2026).
- `benchmarks/workflow-verification-benchmark/` — Bản sao bộ benchmark kiểm chứng thực nghiệm.
- `snapshots/agent-tooling-2026-12-24/` — Snapshot chọn lọc cấu hình, rule, tool và template tại mốc 24/12/2026.
- `scripts/export-runs.mjs` — Script tái xuất dữ liệu từ `manifest.json` (thuần Node.js v24, 0 dependency).
- `manifest.json` — Khai báo toàn bộ nguồn cần gom.
- `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md` — Giấy phép MIT, hướng dẫn đóng góp và chính sách bảo mật.
- `.github/workflows/ci.yml` — Workflow CI kiểm SVG, benchmark tests, CLI smoke check và quét secret.

## Lệnh thường dùng
```bash
# Tái xuất toàn bộ lượt chạy, báo cáo, benchmark và snapshot (có lọc secret)
node scripts/export-runs.mjs

# Chạy lại bộ kiểm chứng thực nghiệm
cd benchmarks/workflow-verification-benchmark && node --test tests/webapp.test.mjs && node run-all.mjs
```

## Quy tắc bất biến
- Chỉ đọc từ các thư mục nguồn gốc (`~/.gemini/antigravity/brain/`, `~/.codex/sessions/`, `~/.agent-tooling/`, `~/.gemini/antigravity/scratch/`). Không sửa, xóa hay di chuyển nguồn gốc.
- Mọi file xuất ra và snapshot phải đi qua bộ lọc secret (`[REDACTED]`). Không lưu API key, token, private key hay CSRF token.
- Không sửa trực tiếp database/protobuf nội bộ của Antigravity.
