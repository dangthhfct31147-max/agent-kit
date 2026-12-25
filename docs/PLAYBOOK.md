# Cẩm nang thực chiến Agentic Coding (AI Engineer Playbook)

Chắt lọc trực tiếp từ các lượt chạy thực tế trên **Codex**, **Antigravity** và **Cursor** giai đoạn 19–24/12/2026. Mọi kết luận đều bám vào số liệu đo từ báo cáo và benchmark trong kho này.

---

## 1. Kiến trúc Context & Progressive Disclosure 3 tầng

Nạp tất cả rule, skill và schema MCP vào mọi lượt chat khiến context loãng, vượt trần ngân sách customization (20.000 token ở Antigravity) và làm giảm khả năng tự chọn skill.

**Mô hình 3 tầng đã kiểm chứng:**
1. **Tầng 1 — Lõi mỏng toàn cục (`AGENTS.md`):** chỉ giữ các luật bất biến, ngưỡng cứng và con trỏ on-demand.
   - Đã giảm từ `10.342 B (~4.478 tok)` → **`3.507 B (~1.562 tok)`** (`-66.1%`), rồi tối ưu thêm sang thin DSL có cảnh báo khi vượt `2.500 B`.
   - `workflows.md` giảm từ `22.799 B` → **`1.209 B`** (`-94.7%`).
   - Nghiệm thu `exp7` giữ nguyên Top-1 chọn skill **`40/40 (100%)`** và định tuyến rule pointer **`10/10 (100%)`**.
2. **Tầng 2 — Rule & Skill nạp theo nhu cầu (`rules/*.md`, `SKILL.md`):** chỉ mở khi tác vụ khớp.
   - Tách `references/` cho 3 skill nặng: `humanizer` (`-74,3%`), `emil-design-eng` (`-78,9%`), `diagram-design` (`-75,6%`).
   - Giữ **1 canonical skill owner** cho mỗi process chính để triệt tiêu xung đột (`duplicateGroups: 122 → 1`).
3. **Tầng 3 — Dọn bloat plugin/MCP:**
   - Tắt mềm plugin không dùng ở Antigravity WSL (`canva`, `cloudflare`, `gemini-api`, `clerk`, `railway`, v.v.) đưa ngân sách từ vượt trần 20k xuống **`~4.685 / 20.000 token`** (`enabledPluginSkills: 36 → 14`).
   - Cursor chỉ bật **7–8 MCP cốt lõi** (từ `23/23`), tắt schema nặng không cần thiết mặc định.

---

## 2. Thực nghiệm kiến trúc Agentic Workflow

Từ bộ kiểm chứng tái lập [`benchmarks/workflow-verification-benchmark/`](../benchmarks/workflow-verification-benchmark/results/summary.md):

### 2.1. Độ gắn kết thư mục (`webapp-micro` 2 file/folder vs `webapp-cohesive` 3 folder)
| Chỉ số | `webapp-micro` (8 folder × 2 file) | `webapp-cohesive` (3 folder) |
|---|---:|---:|
| Cạnh phụ thuộc cắt ngang folder | 8 / 10 (**80.0%**) | 2 / 7 (**28.6%**) |
| Cross-module Recall@3 (BM25 local RAG) | 36.1% | **66.7%** |
| Cross-module Precision@3 (khi thêm contract + deps) | 33.3% | **61.1%** |

### 2.2. Fault Injection (6 lỗi tích hợp chéo chạy thật)
- **Unit test cục bộ PASS: 6/6** nhưng **Integration test FAIL: 6/6** (**5/6 lỗi im lặng**, không crash runtime).
- `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY` chỉ đủ thông tin bắt **1/6 lỗi** (tỷ lệ mù **83.3%**).
- `GLOBAL_RULES + CHANGELOG_DETAILED` bắt **6/6**, nhưng tốn context gần gấp 3 (`187` vs `71` token/module).
- **Khóa `contracts/contracts.mjs` trước khi code chặn ngay 6/6 lỗi.**

### 2.3. Quy mô N & Độ mịn thư mục (Exp3 hiệu chuẩn từ Exp1–Exp2)
- Với `N = 64` modules (cache 80%), `Single-Context` tốn `409.434 tok`, `Seq-Reset (Compact)` tốn `116.364 tok`, `Subagent (Contract+DAG)` tốn **`99.429 tok`** và chỉ mất `19` vòng thay vì `65`.
- Ở `N ≤ 16`, `Seq-Reset` gọn và ít overhead hơn; ở `N = 64` file cố định, chia **2 file/folder** có overhead `6.65x` (cross-edge `85.0%`), trong khi **8 file/folder** giảm overhead còn **`1.28x`** (cross-edge `44.7%`).

> **Bài học cốt lõi:** Không chia quá vụn (2 file/folder) cũng không dồn 1 context vô tận. Điểm ngọt mặc định là **module gắn kết 4–8 file + khóa `contracts/` & test trước + reset context sau mỗi module**.

---

## 3. Điều phối đa client (Codex + Antigravity + Cursor)

Từ [`hybrid-3client-adoption-2026-12-24.md`](../reports/hybrid-3client-adoption-2026-12-24.md):

| Chính sách (12 kịch bản portfolio) | Tổng tokens | Tổng vòng chờ | Lỗi tích hợp dự kiến | Nguy cơ đè file |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 file/folder) | 1.106.433 | 624 | 71.94 | 0 |
| Baseline B: 3 client luôn song song chung repo | 689.682 | 140 | 17.50 | 5 |
| **Hệ thống mới (`route-hybrid-workflow.mjs`)** | **553.689** | **152** | **5.03** | **0** |

- Tiết kiệm **`-50.0%` tokens**, **`-75.6%` vòng chờ**, **`-93.0%` lỗi dự kiến** so với Micro Seq-Reset.
- Định tuyến chính xác **`12/12`**, chặn **`3/3`** ca song song nguy hiểm.

**4 nguyên tắc điều phối:**
1. **Mặc định `hybrid-seq`:** 1 agent chính làm theo module 4–8 file, bàn giao qua `.agent-handoff.md`.
2. **Router tự đo (`route-hybrid-workflow.mjs`):** tự quét `gitChurn`, dựng đồ thị import JS/TS + Python (Tarjan SCC), kiểm contract test và telemetry trước khi đề xuất `single-client-subagent` hoặc `3-client-parallel-worktree`.
3. **Handoff chống khóa cứng client:** giao việc theo **vai trò + chuỗi `fallback`** (không gắn cứng 1 client duy nhất), hỗ trợ takeover khi 1 client vắng mặt.
4. **Orchestrator 2 pha & phân tầng model:** Plan (read-only) → Execute; Scout (model nhẹ: search/triage/lint), Builder (module đã khóa contract), Architect (plan/contracts/review).

---

## 4. Kỷ luật chất lượng & Vòng lặp tự học

- **Thang bằng chứng M1–M4:**
  - `M1`: diff / cấu trúc hợp lệ.
  - `M2`: unit / integration / contract test PASS (mock tối đa chỉ đạt M2).
  - `M3`: chạy nghiệm thu thực tế trên client / runtime thật.
  - `M4`: đo trước/sau cùng điều kiện (cùng trạng thái cache, cùng đầu vào).
- **Fresh-Context Evaluator (fail-closed):** với thay đổi lớn hoặc UI, tách reviewer chỉ đọc ở context sạch, mặc định `FAIL` nếu thiếu bằng chứng.
- **Bộ 24 ca hồi quy & `auto-regression-loop.mjs`:**
  - Bug sản phẩm → luôn thêm regression test + control test (tái hiện trước khi sửa).
  - Khi git history lặp `fix`/`revert` `>= 2` lần (kiểm bằng hunk-overlap) hoặc người dùng phải yêu cầu chỉnh sửa `> 2` lần → dừng retry mù, phân loại `agent_regression` / `human_collaboration_needed` / `mixed`.
- **Chống AI slop giao diện:** cài 5 nhóm mẫu tham chiếu thực chiến (`landing`, `form`, `dashboard`, `store`, `docs`) và yêu cầu ảnh/URL mẫu khi gu thẩm mỹ là nút thắt.
- **Cổng điều phối 1 điểm (`agent-ops.mjs`):** gom `status | route | handoff | loop | rollback | profile | sync-telemetry | log-run` để agent tự chọn lệnh thay vì bắt user nhớ nhiều lệnh rời.

---

## 5. Tối ưu Logistics (Chi phí / Tốc độ / Độ chính xác)

5 đòn bẩy đã được đưa vào hệ thống ([phiên Anti 04](../runs/antigravity/04-2026-12-24-agentic-coding-innovation-evaluation.md)):
1. **Giữ Prompt Cache ổn định:** đặt rule/contract tĩnh ở đầu prompt, nén `AGENTS.md` (cảnh báo khi > 2.500 B).
2. **Cắt schema MCP nặng:** tắt mặc định các MCP không dùng thường xuyên ở từng client.
3. **Phân tầng model (`modelTierPlan`):** không dùng model đắt nhất cho việc đọc lướt/lint/tìm kiếm.
4. **Hunk-overlap & Anti-FP:** tránh báo động giả khi quét git churn và regression loop.
5. **Telemetry xuyên WSL↔Windows (`telemetry-store.mjs`):** ghi thống nhất vào `state/telemetry.jsonl` để router ra quyết định dựa trên dữ liệu chạy thật.

---

## 6. Anti-patterns cần tránh

1. **Chạy 30 bot song song qua đêm không khóa contract/worktree:** dễ tạo nợ tích hợp khổng lồ và race condition đè file.
2. **Micro-folder 2 file + compact changelog:** tạo tới `80%` cạnh chéo và làm agent mù `5/6` lỗi im lặng dù unit test vẫn pass.
3. **Cài nhiều skill/MCP với tâm lý "càng nhiều càng mạnh":** gây vượt trần token metadata, làm model không chọn được skill đúng và sinh UI/văn phong AI slop.
4. **Nhầm `exit=0` hoặc ghi file thành công với M3:** phải kiểm tra lại nội dung đọc được và hành vi nạp thực tế trên đúng client (bài học cài nhầm `skills.json` sang Windows trong khi Antigravity chạy ở WSL).
5. **Sửa đổi mù quáng khi chưa có mốc đo:** luôn tạo backup private + SHA-256 + `restore.mjs --check` trước khi dọn hoặc đồng bộ hệ sinh thái.
