# Thực nghiệm kiểm toán kiến trúc Skill & Rule (exp6)

- Thời gian chạy: `2026-12-24T01:12:48.498Z`
- Phạm vi: **Chỉ đọc** dữ liệu thật của hệ thống (47 shared skills, `AGENTS.md`, `workflows.md`, plugins WSL). Không sửa file hệ thống.

## 1. Kiểm toán thực tế hệ thống hiện tại
- Tổng shared skills: **47** (tổng `description`: **13685 B**, luôn nạp ~**4783 tokens**).
- Plugin skills đang bật (WSL): **36**; trùng tên trực tiếp với shared pool: **use-railway (plugin: railway)**.
- `AGENTS.md`: **10342 B** (~**4478 tokens**), trong đó phần **chỉ dùng cho 1 miền nhiệm vụ hẹp** chiếm **3381 B (32.7%)** ở `11` dòng.
- `workflows.md`: **22799 B** (~**9852 tokens**).

### Top cặp skill có độ trùng ngữ nghĩa/từ khóa cao nhất (TF-IDF Cosine trên `name + desc`)
| Skill A | Skill B | Cosine Sim |
|---|---|---:|
| `industry-safety-review` | `technical-design-review` | 0.389 |
| `causal-evidence-review` | `evidence-research` | 0.365 |
| `evidence-research` | `technical-design-review` | 0.333 |
| `optimize-with-baseline` | `technical-design-review` | 0.331 |
| `analytical-report-review` | `technical-design-review` | 0.327 |
| `analytical-report-review` | `industry-safety-review` | 0.309 |
| `evidence-research` | `optimize-with-baseline` | 0.295 |
| `industry-safety-review` | `optimize-with-baseline` | 0.291 |
| `technical-design-review` | `verify-app-flow` | 0.291 |
| `analytical-report-review` | `evidence-research` | 0.271 |

### Skill có `description > 400B` (7 skill)
- `diagram-design`: **1002 B**
- `use-railway`: **956 B**
- `agent-browser`: **846 B**
- `planning-with-files`: **673 B**
- `winui-app`: **532 B**
- `code-review`: **419 B**
- `security-threat-model`: **412 B**

### Skill có `SKILL.md > 15KB` (9 skill)
- `diagram-design`: **39082 B** (~13746 tokens)
- `humanizer`: **33628 B** (~10766 tokens)
- `playwright-interactive`: **31711 B** (~10248 tokens)
- `use-railway`: **28726 B** (~9369 tokens)
- `emil-design-eng`: **27918 B** (~9216 tokens)
- `evaluation`: **17113 B** (~5126 tokens)
- `planning-with-files`: **16840 B** (~5874 tokens)
- `redesign-existing-projects`: **15238 B** (~5024 tokens)
- `war-room`: **15226 B** (~4812 tokens)

## 2. Benchmark định tuyến BM25 thật trên 24 câu prompt (8 nhóm nhiệm vụ)
| Kiến trúc | Số skill | Always-on meta (tok) | Top-1 Acc | Top-3 Recall | Collision (top2≥0.75·top1) | Lượt đọc/task | Body tok/task |
|---|---:|---:|---:|---:|---:|---:|---:|
| Hiện tại (47 shared skills) | 47 | 4783 | 100.0% | 100.0% | 4.2% | 1.6 | 4983 |
| Cực đoan: 1 bước con = 1 skill | 65 | 3847 | 58.3% | 66.7% | 33.3% | 4 | 9254 |
| Cực đoan: 1 nhiệm vụ = 1 mega-skill | 8 | 256 | 66.7% | 83.3% | 4.2% | 1 | 4561 |
| Đề xuất: 1 canonical owner/process + gọn desc | 42 | 2972 | 100.0% | 100.0% | 0.0% | 1.25 | 2153 |

## 3. So sánh 3 kiến trúc Rule (phiên 10 lượt trên 1 nhiệm vụ)
| Kiến trúc Rule | Always-on (tok/lượt) | On-demand (tok/task) | Tổng 10 lượt (tok) | Fan-out khi sửa luật chung | Đồng nhất 3 client |
|---|---:|---:|---:|---:|---:|
| Hiện tại: AGENTS.md (10.3KB) + workflows.md (20.5KB) | 4478 | 4433 | 49213 | 1 file | 100% |
| Tách rời: 10 file rule độc lập (1 nhiệm vụ = 1 rule) | 7827 | 2609 | 78270 | 10 file | 33% |
| Đề xuất: 1 AGENTS.md lõi mỏng + On-Demand rules/<task>.md | 3234 | 580 | 32920 | 1 file | 100% |
