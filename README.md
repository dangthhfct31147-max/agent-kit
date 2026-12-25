<p align="center">
  <img src="assets/hero-banner.svg" alt="optimizing-agentic-coding — Kiến trúc tối ưu Agentic Coding cho Antigravity, Codex và Cursor" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml"><img src="https://github.com/dangthhfct31147-max/agent-kit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-v24%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js v24+" />
  <img src="https://img.shields.io/badge/Dependencies-0-0EA5E9?style=flat-square" alt="0 Dependencies" />
  <img src="https://img.shields.io/badge/Clients-Antigravity%20%7C%20Codex%20%7C%20Cursor-1E293B?style=flat-square" alt="Clients: Antigravity | Codex | Cursor" />
  <img src="https://img.shields.io/badge/Evidence-M1--M4-10B981?style=flat-square" alt="Evidence M1-M4" />
  <img src="https://img.shields.io/badge/Archive-9%20Runs%20%C2%B7%209%20Reports-6366F1?style=flat-square" alt="Archive: 9 Runs · 9 Reports" />
</p>

<p align="center">
  <a href="#chức-năng-ưu-việt">Chức năng ưu việt</a> ·
  <a href="#kiến-trúc-vận-hành">Kiến trúc</a> ·
  <a href="#kết-quả-thực-đo">Kết quả thực đo</a> ·
  <a href="#cách-sử-dụng">Cách sử dụng</a> ·
  <a href="#cấu-trúc-kho-lưu-trữ">Cấu trúc kho</a> ·
  <a href="#an-toàn-và-khả-năng-tái-lập">An toàn</a>
</p>

---

Kho lưu trữ, chuẩn hóa và kiểm chứng thực nghiệm các lượt tối ưu hệ thống **Agentic Coding** giai đoạn **19–24/12/2026** giữa **Codex**, **Antigravity** và **Cursor**. Repo đóng gói 4 thành phần dùng được ngay cho công việc AI Engineer: cẩm nang thực chiến, bộ CLI thuần Node.js (0 dependency), benchmark tái lập được và snapshot cấu hình đã lọc secret.

## Chức năng ưu việt

| Năng lực | Vấn đề giải quyết | Kết quả chính | Công cụ / Tài liệu |
|---|---|---|---|
| Context 3 tầng | Vượt trần token metadata, giảm chọn đúng skill | `AGENTS.md` `-66.1%`, `workflows.md` `-94.7%`, Top-1 skill `40/40` | [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) |
| Router đa client tự đo | Chia module vụn hoặc chạy song song đè file | `-50.0%` tokens, `-93.0%` lỗi dự kiến, chặn `3/3` ca nguy hiểm | [`route-hybrid-workflow.mjs`](snapshots/agent-tooling-2026-12-24/tools/route-hybrid-workflow.mjs) |
| Cổng điều phối 1 điểm | Phải nhớ nhiều script rời trên WSL và Windows | 9 lệnh trong 1 CLI; mặc định dry-run khi có ghi | [`agent-ops.mjs`](snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs) |
| Contract-First & 2 pha | Lỗi tích hợp im lặng lọt qua unit test cục bộ | `contracts.mjs` chặn `6/6` lỗi chéo (thay vì mù `5/6`) | [`benchmark`](benchmarks/workflow-verification-benchmark/results/summary.md) |
| Vòng lặp lỗi & M1–M4 | Agent thử-sai lặp lại hoặc báo PASS bằng mock | Phân loại kỹ thuật / con người, 24 ca hồi quy, Gate chỉ đọc | [`auto-regression-loop.mjs`](snapshots/agent-tooling-2026-12-24/tools/auto-regression-loop.mjs) |
| Handoff & Project Harness | Khóa cứng 1 client khi hết quota hoặc phiên dài | Vai trò + `fallback`, `feature_list.json` fail-closed, 3-strike | [`project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) |

### 1. Kiến trúc Context 3 tầng (Progressive Disclosure)
- Lõi toàn cục `AGENTS.md` chỉ giữ luật bất biến và con trỏ on-demand (`10.342 B → 3.507 B`, `-66,1%`), `workflows.md` giảm `22.799 B → 1.209 B` (`-94,7%`).
- Rule và `SKILL.md` nặng được tách sang `references/` (giảm `-74,3%` đến `-78,9%` dung lượng tầng 2).
- Manifest skill trên 6 root giảm `420 → 116 → 114` (`-72%`), `duplicateGroups` giảm `122 → 1` (`-99%`).
- Nghiệm thu `exp7` giữ nguyên Top-1 chọn skill `40/40 (100%)`, định tuyến rule `10/10 (100%)` và đưa ngân sách plugin Antigravity WSL xuống `~4.685 / 20.000 tok`.

### 2. Bộ định tuyến đa client tự đo (`route-hybrid-workflow.mjs`)
- Tự quét `gitChurn` 14 ngày, dựng đồ thị phụ thuộc JS/TS + Python (Tarjan SCC phát hiện chu trình, tính `dagWidth`), kiểm contract tests theo cơ chế fail-closed và đọc telemetry từ `state/telemetry.jsonl`.
- Chọn chế độ chạy giữa `hybrid-seq` (mặc định, gom module gắn kết 4–8 file), `single-client-subagent` (khi `> 6` module, `churn < 15%`, `dagWidth >= 2`) và `multi-client-parallel-worktree` (đủ 4 khóa cứng: contract đóng băng, mỗi client 1 git worktree riêng, không chồng file, 1 Integrator duy nhất).
- Hỗ trợ xử lý client vắng mặt qua `--available-clients` và `--exclude-clients`. Trên 12 kịch bản portfolio, router định tuyến đúng `12/12` và chặn `3/3` ca song song nguy hiểm.

### 3. Cổng điều phối một điểm (`agent-ops.mjs`)
- Hợp nhất 9 thao tác vận hành (`status`, `route`, `handoff`, `loop`, `rollback`, `profile`, `sync-telemetry`, `log-run`, `list-backups`) trong một file Node.js chạy cả WSL lẫn Windows.
- Các lệnh chỉ đọc chạy trực tiếp ngay; các thao tác ghi như `rollback --apply` và `profile --apply` mặc định ở chế độ dry-run / `--check` và yêu cầu xác nhận trước khi áp dụng.

### 4. Contract-First, Orchestrator 2 pha & Phân tầng model
- Thực nghiệm Fault Injection trong repo ghi nhận `6/6` lỗi tích hợp chéo đều PASS unit test cục bộ nhưng FAIL integration test (`5/6` lỗi im lặng không crash). Compact changelog chỉ đủ bắt `1/6` lỗi; khóa `contracts/contracts.mjs` trước khi code chặn ngay `6/6`.
- Tác vụ từ 3 file hoặc nhiều rủi ro tách thành **Pha 1 Plan (chỉ đọc) → Pha 2 Execute**, kết hợp phân tầng model `Scout` (tìm kiếm/lint) → `Builder` (code module đã khóa) → `Architect` (thiết kế/contract/review) để giữ ổn định Prompt Cache.

### 5. Tự đóng vòng lặp lỗi & Kiểm định M1–M4
- `auto-regression-loop.mjs` kết hợp lịch sử `fix`/`revert` lặp (`>= 2` lần), Git hunk-overlap (`>= 3` lần sửa cùng vùng 15 dòng) và phản hồi chỉnh sửa lặp (`> 2` lần) để dừng thử-sai mù. Công cụ tách rõ `agent_regression` (xuất stub test ánh xạ 24 ca `codex-regression`) với `human_collaboration_needed` (ví dụ vấn đề thẩm mỹ UI cần ảnh/URL mẫu).
- Thang bằng chứng **M1–M4** ([`check.mjs`](snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs)) chặn việc báo cáo PASS bằng giả lập (mock tối đa chỉ đạt M2). Thay đổi `>= 10` file, sửa UI hoặc release phải qua cổng **Fresh-Context Read-Only Evaluator** mặc định `FAIL`.

### 6. Handoff chống khóa cứng client & Project Harness 0-dependency
- `.agent-handoff.md` (<= 60 dòng) giao việc theo vai trò kèm chuỗi `fallback` thay vì gắn cứng một client duy nhất, cho phép tiếp quản công việc khi chuyển từ Antigravity sang Codex hoặc Cursor.
- Bộ khởi tạo [`templates/project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) cung cấp `AGENTS.md.template`, `feature_list.json` fail-closed, `init.sh`, `post-edit-check.mjs` và `ralph-runner.sh` có khóa nhánh `main`, tamper guard và mạch ngắt 3-strike.

## Kiến trúc vận hành

```mermaid
flowchart LR
    DoD["Yêu cầu & DoD 4 dòng"] --> Plan["Pha 1: Plan chỉ đọc + agent-ops route"]
    Plan --> Contract["Khóa contracts/ & Test"]
    Contract --> Exec["Pha 2: Execute (hybrid-seq 4–8 file)"]
    Exec --> Verify["Kiểm chứng M1–M4 & Evaluator chỉ đọc"]
    Verify --> Handoff["Handoff / Telemetry"]
    Exec -->|"Kẹt >= 2x / Lỗi lặp"| Loop["Re-plan hoặc agent-ops loop"]
    Loop --> Plan
```

## Kết quả thực đo

Số liệu trích trực tiếp từ các báo cáo nghiệm thu (22–24/12/2026) và [`benchmarks/workflow-verification-benchmark/results/summary.md`](benchmarks/workflow-verification-benchmark/results/summary.md):

| Hạng mục | Trước | Sau | Thay đổi |
|---|---:|---:|---:|
| Manifest skill (6 root, `inventory.mjs`) | 420 | 116 → 114 | **-72%** |
| Nhóm trùng tên (`duplicateGroups`) | 122 | 1 | **-99%** |
| Metadata skill (`metadataChars`) | 138.465 | 27.625 | **-80%** |
| `AGENTS.md` (lõi luôn nạp) | 10.342 B | 3.507 B | **-66.1%** |
| `workflows.md` | 22.799 B | 1.209 B | **-94.7%** |
| Ngân sách plugin Antigravity WSL | >20.000 tok (bị cắt) | ~4.685 / 20.000 tok | **Hết cắt budget** |
| Chính sách `route-hybrid-workflow.mjs` (12 kịch bản) | 1.106.433 tok (Micro) | **553.689 tok** | **-50.0% tok, -93.0% lỗi dự kiến** |
| Issues cấu hình (`inventory.mjs`) | 16 | **0** | **Sạch junction chết** |
| Fault Injection (6 lỗi tích hợp chéo) | 1/6 (Compact log) | **6/6** (`contracts.mjs`) | **0% mù lỗi** |

## Cách sử dụng

**Yêu cầu môi trường:** Node.js `v24+` và Git (0 external dependencies). Các lệnh dưới đây chạy đồng nhất trên WSL/Linux và Windows PowerShell.

### 1. Tái lập bộ benchmark thực nghiệm

Chạy toàn bộ unit/integration test và 3 thí nghiệm (Exp1 token/DAG/BM25 RAG, Exp2 fault injection, Exp3 scale & granularity sweep):

```bash
cd benchmarks/workflow-verification-benchmark
node --test tests/webapp.test.mjs && node run-all.mjs
```

Kết quả được xuất ra [`benchmarks/workflow-verification-benchmark/results/summary.md`](benchmarks/workflow-verification-benchmark/results/summary.md) và `results/report.json`.

### 2. Điều phối hằng ngày qua `agent-ops.mjs`

Chạy trực tiếp từ snapshot trong repo (hoặc thay đường dẫn bằng `~/.agent-tooling/tools/agent-ops.mjs` nếu đã cài hệ sinh thái toàn cục):

```bash
OPS=snapshots/agent-tooling-2026-12-24/tools/agent-ops.mjs

# Xem danh sách lệnh và tham số
node "$OPS" --help

# Kiểm tra tiến độ repo (feature_list / task_plan / handoff / git)
node "$OPS" status --repo .

# Định tuyến workflow & đề xuất tầng model (hỗ trợ lọc client khả dụng)
node "$OPS" route --repo . --exclude-clients codex

# Phát hiện lỗi lặp git/hunk/chat để dừng thử-sai mù
node "$OPS" loop --repo . --days 30

# Xem hồ sơ MCP Cursor (mặc định chỉ đọc)
node "$OPS" profile show

# Kiểm tra checkpoint bàn giao
node "$OPS" handoff .agent-handoff.md
```

| Lệnh | Mục đích | Chế độ mặc định |
|---|---|---|
| `status` | Tổng hợp tiến độ sống từ `feature_list.json`, `task_plan.md`, `.agent-handoff.md`, `git status` | Read-only |
| `route` | Đo `gitChurn`, dựng DAG, kiểm contract test, đề xuất chế độ chạy & `modelTierPlan` | Read-only |
| `handoff` | Kiểm tra hợp lệ `.agent-handoff.md` và hỗ trợ `--resolve-for <client>` | Read-only |
| `loop` | Quét `fix`/`revert` lặp, hunk-overlap và lịch sử chat; phân loại `agent_regression` / `human_collaboration_needed` | Read-only |
| `list-backups` | Liệt kê các bản sao lưu có `restore.mjs` | Read-only |
| `rollback` | Khôi phục từ bản backup | Dry-check (`--apply` cần xác nhận) |
| `profile` | Xem hoặc đổi hồ sơ MCP Cursor (`coding`, `ui`, `deploy`, `full`) | Dry-run (`--apply` cần xác nhận) |
| `sync-telemetry` | Đồng bộ metric ẩn danh từ Codex sessions vào `state/telemetry.jsonl` | Ghi telemetry |
| `log-run` | Ghi nhanh 1 dòng kết quả chạy vào telemetry | Ghi telemetry |

### 3. Giao việc cập nhật tính năng cho Agent theo chuẩn DoD

Dùng khung 4 dòng ở đầu yêu cầu để agent chốt đúng phạm vi ngay từ pha Plan:

```text
Mục tiêu: <đầu ra cụ thể trong repo nào>
Phạm vi: <file/module được phép sửa>
Xong khi: <lệnh test / verifier / luồng UI phải PASS>
Ngoài phạm vi: <thứ không đụng tới>
```

Với tác vụ `>= 3` file, agent sẽ khảo sát chỉ đọc trước (Plan), khóa `contracts/` và test nếu chạm giao tiếp giữa module, sửa theo cụm 4–8 file, tự dừng khi kẹt `>= 2` lần cùng hướng và ghi `.agent-handoff.md` khi chuyển module hoặc đổi client.

### 4. Khởi tạo Project Harness cho dự án mới

Sao chép mẫu 0-dependency từ snapshot sang repo đích:

```bash
TARGET_REPO=/path/to/your-repo
cp -r snapshots/agent-tooling-2026-12-24/templates/project-harness/scripts "$TARGET_REPO/"
cp snapshots/agent-tooling-2026-12-24/templates/project-harness/AGENTS.md.template "$TARGET_REPO/AGENTS.md"
cp snapshots/agent-tooling-2026-12-24/templates/project-harness/feature_list.example.json "$TARGET_REPO/feature_list.json"
chmod +x "$TARGET_REPO/scripts/init.sh" "$TARGET_REPO/scripts/ralph-runner.sh"
```

Các lệnh kiểm tra chuẩn trong repo đích:

```bash
bash scripts/init.sh
node scripts/validate-feature-list.mjs feature_list.json --summary
node scripts/post-edit-check.mjs --cmd "npm test" -- src/index.js
bash scripts/ralph-runner.sh --feature-file feature_list.json --dry-run
```

### 5. Chấm bằng chứng hồi quy theo thang M1–M4

```bash
# Liệt kê đủ 24 ca kiểm mẫu
node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs --list

# Ví dụ kiểm tra JSON qua stdin (chạy mock bị chặn ở M2, trả mã thoát 1)
echo '{"cases":[{"id":"media","target":3,"facts":{"playedMs":3000,"seek":true},"evidence":{"change":"diff video","test":{"pass":true,"ref":"fixture media"},"live":{"kind":"mock","pass":true,"ref":"simulator"}}}]}' \
  | node snapshots/agent-tooling-2026-12-24/tools/codex-regression/check.mjs
```

| Mức | Điều kiện tối thiểu |
|---|---|
| **M1** | `change` trỏ tới diff hoặc kết quả đọc lại file |
| **M2** | `test.pass: true` kèm lệnh và kết quả thật (chạy mock tối đa M2) |
| **M3** | `live.kind: "real"`, `live.pass: true` trên bản đích thực tế |
| **M4** | Đo `before`/`after` cùng điều kiện (`sameConditions: true`, `representative: true`) |

### 6. Mở thành Project trong Antigravity & cập nhật lượt chạy mới

Antigravity không cho phép đổi `projectId` của các đoạn chat cũ, nên dự án được quản lý như một workspace trên đĩa:
1. Mở sidebar **Projects → Add Project** trong Antigravity App.
2. Chọn **`E:\Work\Local\Projects\optimizing-agentic-coding`** (WSL: `/mnt/e/Work/Local/Projects/optimizing-agentic-coding`).
3. Các cuộc trò chuyện liên quan đã gắn tag **`optimizing-agentic-coding`**.

Khi muốn gom thêm phiên mới, khai báo vào [`manifest.json`](manifest.json) rồi chạy:

```bash
node scripts/export-runs.mjs
```

## Cấu trúc kho lưu trữ

```text
optimizing-agentic-coding/
├── assets/
│   └── hero-banner.svg                     # Banner SVG self-contained cho README
├── docs/
│   ├── PLAYBOOK.md                         # Cẩm nang thực chiến (context, workflow, routing, M1–M4)
│   └── TIMELINE.md                         # Dòng thời gian nối 9 phiên, 9 báo cáo và benchmark
├── runs/
│   ├── antigravity/                        # 4 phiên Antigravity đã xuất sạch sang Markdown
│   └── codex/                              # 5 phiên Codex đã gộp rollout và khử trùng lặp
├── reports/                                # 9 báo cáo nghiệm thu (22–24/12/2026)
├── benchmarks/
│   └── workflow-verification-benchmark/    # Bộ benchmark kiểm chứng (Node.js v24, 0 dep)
├── snapshots/
│   └── agent-tooling-2026-12-24/           # Snapshot chọn lọc rules, tools, templates, telemetry
├── scripts/
│   └── export-runs.mjs                     # Script tái xuất từ manifest.json (lọc secret)
├── manifest.json                           # Danh mục nguồn dữ liệu đầu vào
└── AGENTS.md                               # Hướng dẫn ngữ cảnh riêng cho repo
```

| Đường dẫn | Nội dung chính |
|---|---|
| [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) | Cẩm nang context 3 tầng, quy mô N, điều phối đa client, M1–M4 và anti-patterns |
| [`docs/TIMELINE.md`](docs/TIMELINE.md) | Liên kết theo ngày giữa 4 phiên Antigravity, 5 phiên Codex, 9 báo cáo và benchmark |
| [`runs/antigravity/`](runs/antigravity/) | 4 phiên Antigravity xuất từ `transcript_full.jsonl` |
| [`runs/codex/`](runs/codex/) | 5 phiên Codex xuất từ rollout JSONL |
| [`reports/`](reports/) | 9 báo cáo nghiệm thu gốc từ `.agent-tooling/reports/` |
| [`benchmarks/workflow-verification-benchmark/`](benchmarks/workflow-verification-benchmark/) | Mã nguồn, test và kết quả thực nghiệm Exp1–Exp3 |
| [`snapshots/agent-tooling-2026-12-24/`](snapshots/agent-tooling-2026-12-24/) | `AGENTS.md`, `rules/`, `templates/project-harness/`, bộ tool `.mjs` và `telemetry.jsonl` |
| [`scripts/export-runs.mjs`](scripts/export-runs.mjs) & [`manifest.json`](manifest.json) | Bộ công cụ tái xuất tự động và danh mục nguồn |
| [`assets/hero-banner.svg`](assets/hero-banner.svg) | Banner vector cho trang chủ repo |

<details>
<summary><strong>Gợi ý 3 lộ trình đọc nhanh</strong></summary>

1. **Áp dụng ngay trong 10 phút:** đọc [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) → copy [`templates/project-harness/`](snapshots/agent-tooling-2026-12-24/templates/project-harness/README.md) → chạy thử `agent-ops.mjs status` và `route`.
2. **Kiểm chứng số liệu thực nghiệm:** đọc [`benchmarks/workflow-verification-benchmark/README.md`](benchmarks/workflow-verification-benchmark/README.md) → chạy `node --test tests/webapp.test.mjs && node run-all.mjs` → đối chiếu [`reports/hybrid-3client-adoption-2026-12-24.md`](reports/hybrid-3client-adoption-2026-12-24.md).
3. **Tra cứu lịch sử quyết định (19–24/12/2026):** bắt đầu từ [`docs/TIMELINE.md`](docs/TIMELINE.md) → mở phiên tương ứng trong [`runs/codex/`](runs/codex/) hoặc [`runs/antigravity/`](runs/antigravity/).

</details>

## An toàn và khả năng tái lập

- Script [`scripts/export-runs.mjs`](scripts/export-runs.mjs) **chỉ đọc** từ nguồn gốc (`~/.gemini/antigravity/brain/`, `~/.codex/sessions/`, `~/.agent-tooling/`, `~/.gemini/antigravity/scratch/`), không sửa, xóa hay di chuyển dữ liệu gốc.
- Mọi file xuất ra và snapshot đều đi qua bộ lọc secret thay thế API key, token, private key và CSRF token bằng `[REDACTED]`.
- Không sửa trực tiếp database hoặc protobuf nội bộ của Antigravity.
- Các lệnh `--apply` trong `agent-ops.mjs` và thao tác `git push` luôn yêu cầu xác nhận trước khi thực thi.

## Đóng góp và giấy phép

- Quy trình đóng góp và kiểm tra trước PR: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Chính sách bảo mật và báo cáo rò rỉ dữ liệu: [`SECURITY.md`](SECURITY.md).
- Giấy phép mã nguồn: [`MIT License`](LICENSE).
