# Nghiệm thu Canonical Skill Owners + `AGENTS.md` lõi mỏng + On-Demand `rules/<task>.md` (`exp7`)

- Thời gian chạy: `2026-12-24T01:26:22.780Z`
- Phương pháp: so sánh trực tiếp snapshot **TRƯỚC** (đọc từ backup `2026-12-24-canonical-skills-thin-rules`) và **SAU** (đọc từ hệ thống thật đang chạy) trên **40 câu prompt thực chiến** + **10 kịch bản rule pointer**.

## 1. Mức giảm Context Load đo thực tế
| Thành phần | Trước | Sau | Giảm |
|---|---:|---:|---:|
| `AGENTS.md` (luôn nạp mọi lượt) | 10342 B (~4478 tok) | **3507 B (~1562 tok)** | **-66.1%** |
| `workflows.md` | 22799 B | **1209 B** | **-94.7%** |
| Shared skill pool | 47 skills | **43 skills** (WSL: **42**, 0 trùng plugin) | **-4 skills** |
| Tổng `description` metadata | 13685 B (~4783 tok) | **10171 B (~3705 tok)** | **-25.7%** |

## 2. Khả năng chọn skill của agent (40 prompt: A=merged, B=shortened, C=traps, D=core)
| Chỉ số | Trước (47 skills) | Sau (43 canonical skills) | Thay đổi |
|---|---:|---:|---|
| Top-1 Accuracy | 40/40 (100%) | **40/40 (100%)** | +0 |
| Top-3 Recall | 40/40 (100%) | **40/40 (100%)** | +0 |
| Collision (top2 ≥ 0.75·top1) | 0/40 (0%) | **0/40 (0%)** | +0 |
| False-positive traps (Top-1/Top-2) | 1/8 | **1/8** | +0 |

### Ca chưa đạt Top-1 ở bản SAU (0)
- Không có ca nào trượt Top-1.

### Cặp sát nút (collision margin ≥ 0.75) ở bản SAU (0)
- Không có cặp sát nút.

## 3. Khả năng định tuyến `rules/<task>.md` từ `AGENTS.md` lõi mỏng
- Độ chính xác trỏ đúng file rule: **10/10 (100%)**
- Kích thước trung bình 1 file `rules/<task>.md`: **4035 B** (thay vì đọc `workflows.md` 22799 B).
