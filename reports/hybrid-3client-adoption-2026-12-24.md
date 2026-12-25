# Đánh giá độ hiệu quả sau khi áp dụng Điều phối lai 3 client

- Thời gian chạy: `2026-12-24T01:06:08.190Z`
- Nguồn kiểm trực tiếp: `route-hybrid-workflow.mjs` & `validate-handoff.mjs` thật trong hệ thống

## 1. Chi phí Context Load của `AGENTS.md`
| Trước (backup) | Sau (áp dụng) | Chênh lệch | % trần 24,000B |
|---:|---:|---:|---:|
| 9943 B (4321 tok) | 10342 B (4478 tok) | +399 B (+157 tok) | 43.1% |

## 2. Đánh giá A/B trên 12 kịch bản dự án (Portfolio Total)
| Chính sách | Tổng tokens | Tổng vòng chờ | Lỗi tích hợp dự kiến | Nguy cơ đè file (race) |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 file/folder cũ) | 1106433 | 624 | 71.94 | 0 |
| Baseline B: 3 Client luôn song song chung repo | 689682 | 140 | 17.5 | 5 |
| **Hệ thống mới (`route-hybrid-workflow.mjs`)** | **553689** | **152** | **5.03** | **0** |

- Độ chính xác định tuyến: **12/12** kịch bản.
- Chặn cấu hình song song nguy hiểm: **3/3** ca.
- Tiết kiệm so với Micro Seq-Reset: **-50.0% tokens**, **-75.6% vòng chờ**, **-93.0% lỗi dự kiến**.
- Tiết kiệm so với 3 Client song song ngây thơ: **-19.7% tokens**, **-71.3% lỗi dự kiến**, giảm race incidents **5 → 0**.

### Chi tiết 12 kịch bản
| ID | Kịch bản | Kỳ vọng | Thực tế | Khớp | Micro (tok) | Naive 3C (tok) | Adopted (tok) |
|---|---|---|---|---|---:|---:|---:|
| S01 | Landing page nhỏ (12 files) | `hybrid-seq` | `hybrid-seq` | PASS | 8311 | 10258 | 6898 |
| S02 | Feature vừa (24 files) | `hybrid-seq` | `hybrid-seq` | PASS | 17144 | 18025 | 11863 |
| S03 | CRUD app vừa (36 files, 6 mod) | `hybrid-seq` | `hybrid-seq` | PASS | 25120 | 18718 | 16846 |
| S04 | Prototype 80 files, churn 30% | `hybrid-seq` | `hybrid-seq` | PASS | 77879 | 60258 | 43416 |
| S05 | Refactor 96 files, churn 20% | `hybrid-seq` | `hybrid-seq` | PASS | 91348 | 78850 | 47397 |
| S06 | Pipeline 72 files, DAG nối tiếp (w=1) | `hybrid-seq` | `hybrid-seq` | PASS | 55903 | 34926 | 32453 |
| S07 | App lớn 96 files, CHƯA khóa contract | `hybrid-seq` | `hybrid-seq` | PASS | 79866 | 53498 | 44852 |
| S08 | App lớn 120 files, đủ ĐK, ưu tiên 1 client | `single-client-subagent` | `single-client-subagent` | PASS | 110419 | 84202 | 57487 |
| S09 | App lớn 128 files, muốn 3 client nhưng thiếu worktree | `single-client-subagent` | `single-client-subagent` | PASS | 116363 | 86922 | 60112 |
| S10 | App lớn 128 files, muốn 3 client nhưng thiếu integrator | `single-client-subagent` | `single-client-subagent` | PASS | 116363 | 61872 | 60112 |
| S11 | Monorepo 128 files, ổn định, đủ 4 khóa | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 116363 | 61872 | 58572 |
| S12 | Platform 240 files, ổn định, đủ 4 khóa | `3-client-parallel-worktree` | `3-client-parallel-worktree` | PASS | 291354 | 120281 | 113681 |

## 3. E2E Dry-Run trên Git Repo thật (3 client handoff + worktree gate)
- Luồng 1 (`hybrid-seq` Codex → Cursor → Antigravity): Codex handoff **PASS**, Cursor handoff **PASS**, Antigravity app test **PASS**.
- Luồng 2 (`3-client-parallel-worktree` safety gate): Chặn khi thiếu 3 worktrees **PASS**, Validator chặn thiếu khóa **PASS**, Phát hiện `git worktree list` = **3**, Cho phép khi đủ 4 khóa **PASS**, Validator PASS bản đủ khóa **PASS**.

## 4. Tương thích ngược checkpoint dự án thật
- `kali-ai/.agent-handoff.md`: exists=`true`, lines=`21`, status=**PASS**.
