# Evaluating Agentic Coding And Progressive Disclosure

| Trường | Giá trị |
|---|---|
| Client | Antigravity |
| Conversation ID | `e209f209-40fb-4b2a-a136-ae83ba1237d2` |
| Ngày | 2026-12-24 |
| Thời gian | 2026-12-24 01:57:52 UTC → 2026-12-24 02:08:40 UTC |
| Số lượt User | 3 |
| Số phản hồi chính | 4 |
| Tổng bước tool call | 102 |
| Models | `gemini-4-neon-high`, `gemini-helium-medium` |
| Tokens (input / cache read / output) | 436,797 / 2,479,776 / 58,987 |
| Nguồn | `/home/legion/.gemini/antigravity/brain/e209f209-40fb-4b2a-a136-ae83ba1237d2/.system_generated/logs/transcript_full.jsonl` |

---

## Lượt 1 — User (2026-12-24 01:57:52 UTC)

Học đọc các nghiên cứu về cách sử dụng agentic coding hiệu quả và các cách đã được áp dụng trong thực tế. Gợi ý là cách làm của anthropic: nạp ngữ cảnh lũy tiến (Progressive Disclosure). Tầng 1 chỉ nạp metadata ngắn (~100 tokens) để agent tự sàng lọc; tầng 2 mới nạp file quy trình SKILL.md khi đúng ngữ cảnh; tầng 3 mới đọc các file tài liệu tham khảo/script nhỏ trong thư mục con references/ theo nhu cầu; còn quy tắc toàn cục (như CLAUDE.md) giữ ở mức tối giản. Rồi sau đó đưa ra nhận xét là hệ thống của tôi có cần nâng cấp nữa hay không?

### Phản hồi Antigravity

*(Chỉ có tool calls, không có phản hồi văn bản cuối ở lượt này.)*

---

## Lượt 2 — User (2026-12-24 01:59:16 UTC)

Học đọc các nghiên cứu về cách sử dụng agentic coding hiệu quả và các cách đã được áp dụng trong thực tế. Gợi ý: nạp ngữ cảnh lũy tiến (Progressive Disclosure). Tầng 1 chỉ nạp metadata ngắn (~100 tokens) để agent tự sàng lọc; tầng 2 mới nạp file quy trình SKILL.md khi đúng ngữ cảnh; tầng 3 mới đọc các file tài liệu tham khảo/script nhỏ trong thư mục con references/ theo nhu cầu; còn quy tắc toàn cục (như filed .md) giữ ở mức tối giản. Anthropic Harness (11/2025 – 3/2026): Trong loạt bài kỹ thuật "Effective Harnesses for Long-Running Agents" và "Harness Design for Long-Running Application Development", Anthropic giải quyết bài toán suy giảm chất lượng trên phiên chạy dài (context rot và hiệu ứng Lost in the Middle của Liu et al., TACL 2024) bằng đúng cơ chế bạn nêu: mỗi phiên agent chạy trong một context window sạch hoàn toàn, tự định hướng lại bằng cách đọc claude-progress.txt (changelog/ghi nhớ), feature_list.json và lịch sử git commit, làm xong đúng 1 tính năng rồi ghi cập nhật và kết thúc phiên.

Thực chiến cộng đồng — "Ralph Wiggum Loop" (2026): Nhiều kỹ sư áp dụng vòng lặp CLI (như ralph.sh) ép agent xử lý từng tác vụ nguyên tử trong một tiến trình mới tinh, cập nhật progress.txt/activity.md, chạy test/lint, commit git rồi hủy hoàn toàn context cũ trước khi sang tác vụ kế tiếp. Rồi sau đó đưa ra nhận xét là hệ thống của tôi có cần nâng cấp nữa hay không?

### Phản hồi Antigravity

## Kết luận nhanh

**Hệ thống hiện tại của bạn đã đạt ~85–90% chuẩn thực chiến tốt nhất 2025–2026 — KHÔNG cần đại tu kiến trúc hay thêm rule toàn cục nữa.** Thậm chí, nghiên cứu thực nghiệm 2026 cảnh báo việc nhồi thêm rule/scaffolding sẽ bắt đầu phản tác dụng (tốn token, tăng khám phá thừa).

Tuy nhiên, đối chiếu trực tiếp cấu hình hiện tại của bạn với các nghiên cứu & thực chiến mới nhất, có **4 điểm nâng cấp nhỏ, có chọn lọc** (làm theo nhu cầu thực tế chứ không cần làm hết một lúc):
1. **Giảm béo Tầng 2 (`SKILL.md`) & tắt plugin không dùng thường trực ở Tầng 1** (ROI cao nhất, ít rủi ro nhất).
2. **Tách vai Fresh-Context Evaluator** cho tác vụ lớn/UI (tránh chính agent vừa code vừa tự chấm trong cùng context đã cũ).
3. **Bổ sung Post-Edit Deterministic Hooks ở từng repo dự án** (lint/typecheck/test tự chạy) thay vì trông vào việc agent nhớ chạy.
4. *(Chỉ khi cần chạy tự trị qua đêm/hàng loạt)* **Bọc thêm Ralph-style runner + `feature_list.json` dạng JSON fail-closed** bên trên `handoff-checkpoint` hiện có.

---

## Phần 1: Tổng hợp các nghiên cứu & thực chiến Agentic Coding (2024–2026)

Các công trình lớn từ 2024 đến 2026 đều hội tụ về một nguyên lý trung tâm: **$\text{Agent} = \text{Model} + \text{Harness}$** — chất lượng ở phiên chạy dài phụ thuộc vào cách quản trị **ngân sách chú ý (attention budget)** và **vòng phản hồi tất định**, chứ không chỉ sức mạnh model.

| Nguồn / Thực chiến | Vấn đề cốt lõi được chỉ ra | Giải pháp đã chứng minh hiệu quả |
|---|---|---|
| **Liu et al. (TACL 2024)** & **Chroma *Context Rot* (07/2025)** | Hiệu năng suy giảm phi tuyến ngay cả khi chưa chạm trần context window, đặc biệt với truy vấn ngữ nghĩa và lịch sử dài nhiều nhiễu (*context rot*). | Giữ cửa sổ ngữ cảnh gọn, tỷ lệ tín hiệu/nhiễu cao; tránh nhồi tài liệu "phòng khi cần". |
| **Anthropic *Effective Context Engineering* & *Agent Skills* (2025)** | Nhồi toàn bộ hướng dẫn & tool vào system prompt làm loãng chú ý và tăng chi phí theo cấp số nhân. | **Progressive Disclosure 3 tầng**: Tầng 1 chỉ nạp metadata ngắn (~100 token/skill) → Tầng 2 nạp `SKILL.md` khi khớp → Tầng 3 mới đọc `references/` hoặc chạy `scripts/` (chỉ output vào context). |
| **Anthropic *Effective Harnesses* (11/2025) & *Harness Design* (03/2026)** | Agent chạy dài hay bỏ dở, tự tuyên bố xong sớm (*context anxiety*) và tự chấm quá nương tay. | (1) Tách **Initializer Agent** (`init.sh`, `feature_list.json` với `"passes": false` mặc định — dùng JSON thay Markdown để tránh bị viết lại tiêu chí) + **Coding Agent** (mỗi phiên sạch làm đúng 1 tính năng, đọc `claude-progress.txt` + `git log`, test E2E qua trình duyệt, commit rồi kết thúc).<br>(2) Tách **Generator vs. Fresh-Context Evaluator** (kiểu GAN, evaluator chỉ đọc trong context sạch).<br>(3) Định kỳ bỏ bớt scaffolding khi model mới tiến bộ hơn. |
| **ETH Zurich & LogicStar.ai *Evaluating AGENTS.md* (2026)** | Nghiên cứu thực nghiệm trên SWE-Bench Lite & AGENTbench: file context do LLM tự sinh (`/init`) làm **giảm 2–3% tỷ lệ giải đúng** và **tăng >20% chi phí**; file do người viết tăng nhẹ ~4% nhưng vẫn tăng tới ~19% chi phí nếu dài dòng. | Giữ `AGENTS.md` **cực mỏng**, tập trung vào **hợp đồng máy kiểm được** (lệnh build/test/lint chính xác, rào chắn an toàn), bỏ mô tả kiến trúc dài dòng mà agent tự suy ra được. |
| **OpenAI Codex *Harness Engineering* (2026)** | Mô hình xác suất không nên gánh việc của công cụ tất định; chạy nhiều agent chung thư mục gây đè file. | `AGENTS.md` dạng bản đồ con trỏ; spec lưu ngay trong repo; **Post-tool hooks tất định** ("không bắt LLM làm việc của linter") trả lỗi có hướng sửa; cô lập song song bằng **git worktree / sandbox**. |
| **Manus *Context Engineering* (07/2025)** | Chuỗi tool-call dài làm nổ token và phá hỏng KV-cache. | Giảm tải output công cụ (bản gọn/đầy đủ), đẩy dữ liệu nặng ra filesystem, giữ prefix hệ thống ổn định (append-only) để tối đa hóa prompt caching. |
| **Cộng đồng *Ralph Wiggum Loop* (Geoffrey Huntley, cuối 2025–2026)** | Compaction (tóm tắt hội thoại) vẫn bị mất mát thông tin quan trọng. | Vòng lặp shell cực mỏng (`while :; do cat PROMPT.md \| cli; done`): mỗi tác vụ nguyên tử chạy một tiến trình mới tinh, trí nhớ nằm hoàn toàn trên Git + file trạng thái (`prd.json`/`progress.md`), test đạt → commit → hủy sạch context cũ. **Điều kiện sống còn:** phải có sandbox, test chặn (backpressure) và giới hạn chi phí. |

---

## Phần 2: Đối chiếu thẳng với hệ thống hiện tại của bạn

Dựa trên cấu hình thực tế vừa cập nhật sáng nay (`24/12/2026`):

### A. Những phần bạn đã làm rất tốt (khớp sát chuẩn 2026)

1. **Progressive Disclosure & Lõi mỏng rất chuẩn:**
   - [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) chỉ còn **25 dòng / 3.946 byte** (đã cắt -66% từ 10.342 byte), giữ đúng luật bất biến và 5 con trỏ nạp theo nhiệm vụ (`rules/<task>.md`, trung bình ~4 KB, chỉ đọc đúng 1 file). Khớp trực tiếp khuyến nghị của Anthropic và ETH Zurich.
   - Đã hợp nhất pool skill dùng chung còn **43 canonical skills** (42 trên WSL qua [skills.json](file:///home/legion/.gemini/config/skills.json)), đạt 40/40 Top-1 accuracy trên bộ kiểm thử trong [canonical-skills-thin-rules-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/canonical-skills-thin-rules-2026-12-24.md).
2. **Chống Context Rot & điều phối mô-đun có kỷ luật:**
   - [hybrid-3client-and-handoff.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/hybrid-3client-and-handoff.md) đã có sẵn triết lý Anthropic Harness: gom 4–8 file/module, khóa `contracts/` + contract test trước khi code, **reset context sau mỗi module**, và dùng [handoff-checkpoint/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md) (`.agent-handoff.md` ≤ 60 dòng + script `validate-handoff.mjs`).
   - Có bộ định tuyến xác định `route-hybrid-workflow.mjs` cùng 4 khóa cứng cho `git worktree` (giảm race condition từ 5 → 0 trong [hybrid-3client-adoption-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/hybrid-3client-adoption-2026-12-24.md)).
3. **Kỷ luật nghiệm thu & chống chạy lan vượt mặt bằng chung:**
   - Có thang bằng chứng **M1–M4**, luật biến lỗi thành ca hồi quy + đối chứng, trần 30 lệnh / 3 lần kẹt (3-strike rule), backup SHA-256 + `restore.mjs`, và vòng phản hồi từ lịch sử thật (`build-partner`).

### B. 5 khoảng trống thực tế đo được trong hệ thống của bạn

| # | Khoảng trống (đo thực tế) | Tác động so với nghiên cứu | Mức ưu tiên |
|---|---|---|---|
| **1** | **Rò rỉ Tầng 2 (`SKILL.md` quá lớn) & Tầng 1 plugin nền trên Antigravity:**<br>- [diagram-design/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/diagram-design/SKILL.md): **407 dòng / 38,4 KB** (~9.500 token/lần đọc dù đã có thư mục `references/`).<br>- [humanizer/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/humanizer/SKILL.md): **504 dòng / 33,6 KB** (chưa tách `references/`).<br>- [emil-design-eng/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/emil-design-eng/SKILL.md): **678 dòng / 27,9 KB** (chưa tách `references/`).<br>- [planning-with-files/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/planning-with-files/SKILL.md): **205 dòng / 16,4 KB** (riêng YAML frontmatter chứa ~4 KB shell hook của Claude Code).<br>- Trên Antigravity WSL hiện tại, các plugin ít dùng theo từng dự án (ví dụ `clerk` nạp tới ~18 skill ở Tầng 1, `railway` nạp ~120 tên tool lazy) vẫn hiện diện ở mọi phiên. | Làm phình context nền (Tầng 1) và gây sốc token đột ngột khi kích hoạt skill (Tầng 2), đi ngược tinh thần Progressive Disclosure 3 tầng. | **Cao** (dễ sửa, giảm context ngay) |
| **2** | **Thiếu tách vai Generator vs. Fresh-Context Evaluator làm mặc định cho task rủi ro:** Hiện tại [coding-and-python.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/coding-and-python.md) và `AGENTS.md` để cùng một agent vừa sửa code vừa tự kiểm M1–M4 trong cùng phiên (chỉ có `code-review` dùng subagent khi được gọi riêng). | Anthropic (03/2026) chỉ ra agent tự chấm trong cùng context có xu hướng bỏ qua lỗi UI/edge case do thiên kiến xác nhận và *context anxiety*. | **Trung bình – Cao** |
| **3** | **Thiếu Post-Edit Deterministic Hooks (Sensors) ở cấp dự án:** Bạn mới có `cursor-policy-hook.mjs` ở `sessionStart` và `verify-ecosystem.mjs` chạy tay; chưa có mẫu hook tự động sau khi sửa file (typecheck/lint/unit-test cục bộ) ở các repo đích. | OpenAI Codex Harness (2026): phản hồi từ linter/compiler phải được bơm tự động, không phụ thuộc "ý thức" của LLM. | **Trung bình** |
| **4** | **Reset context vẫn thủ công; chưa có `feature_list.json` fail-closed + Ralph runner:** `.agent-handoff.md` là Markdown tự do và việc mở phiên mới vẫn do bạn thao tác tay. | Hoàn toàn ổn nếu bạn làm việc tương tác từng bước (human-in-the-loop). Chỉ thiếu khi bạn muốn giao backlog 5–20 tính năng chạy tự trị dài giờ/qua đêm. | **Thấp – Tùy nhu cầu** |
| **5** | **Chính đợt nâng cấp 24/12 vẫn mới dừng ở M2, chưa nghiệm thu M3:** Như [sync-codex-3items-3clients-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/sync-codex-3items-3clients-2026-12-24.md) đã ghi rõ, bộ rule lõi mỏng mới đạt test tĩnh & BM25 (M2), chưa kiểm trên phiên chat mới thực tế của Codex/Cursor/Antigravity. | Rủi ro lớn nhất lúc này là **nâng cấp tiếp trên nền chưa chạy thật M3** (over-engineering harness). | **Cao nhất (làm trước tiên)** |

---

## Phần 3: Khuyến nghị hành động (nên làm gì và KHÔNG nên làm gì)

### Việc KHÔNG nên làm lúc này
- **Không phình thêm `AGENTS.md` hay thêm file `rules/*.md` mới.** Lõi 3,9 KB hiện tại đã ở vùng tối ưu; mọi quy tắc mới từ giờ trở đi chỉ nên vào `AGENTS.md` cấp từng repo (nhỏ, chỉ chứa lệnh build/test/rào chắn) hoặc bỏ đi quy tắc cũ tương ứng (*1 vào – 1 ra*).
- **Không vội dựng Ralph Loop toàn cục** nếu luồng chính của bạn vẫn là phát triển tương tác có người duyệt từng module. Ralph Loop chỉ thật sự đáng giá cho tác vụ có spec rất chặt, có bộ test E2E tự động đủ mạnh và chạy trong container/sandbox cô lập.

### Lộ trình nâng cấp gọn (nếu bạn muốn đẩy từ ~88% lên ~95%+)
1. **Bước 0 — Khép M3 trước khi sửa tiếp:** Chạy 3–5 tác vụ lập trình thật trên phiên mới của Codex, Cursor và Antigravity để kiểm xem agent có tự đọc đúng `rules/<task>.md` và tuân thủ M1–M4 hay không; dùng `build-partner` sau 1–2 tuần để chỉ sửa chỗ nào *thực sự trượt* trong lịch sử thật.
2. **Bước 1 — Tỉa Tầng 1 & Tầng 2 (1 lần, không đổi hành vi):**
   - Tách phần dài của `humanizer/SKILL.md` (33,6 KB), `emil-design-eng/SKILL.md` (27,9 KB) và `diagram-design/SKILL.md` (38,4 KB) xuống `references/` để `SKILL.md` lõi chỉ còn ~3–6 KB (giữ 100% nội dung gốc trong `references/`).
   - Tắt mềm plugin theo ngữ cảnh trên Antigravity (ví dụ chỉ bật `clerk` / `railway` khi làm dự án có dùng).
3. **Bước 2 — Thêm 1 dòng nguyên tắc Evaluator cho tác vụ lớn/UI:** Với thay đổi lớn nhiều lớp hoặc UI, yêu cầu nghiệm thu cuối (M3/review) chạy bởi một **subagent/phiên fresh-context chỉ đọc** (không chỉnh sửa), kiểm dựa trên checklist tiêu chí mặc định `FAIL` cho đến khi có đầu ra thực tế (test/screenshot/DOM).
4. **Bước 3 — Mẫu "Project Harness tối thiểu" cho repo mới (áp dụng ở từng dự án, không nhồi vào global):** Mỗi repo quan trọng chỉ cần 3 file chuẩn: `AGENTS.md` (≤ 60 dòng, chỉ lệnh test/lint/rào chắn), `scripts/init.sh` (khởi động + smoke check nhanh), và khi chạy đa phiên dài mới thêm `feature_list.json` (`passes: false` mặc định) + optional `ralph.sh` có trần vòng lặp & ngân sách.

Nếu bạn muốn, mình có thể thực hiện ngay **Bước 1** (kiểm tra chi tiết và đề xuất kế hoạch tách `references/` cho 3 skill nặng nhất) hoặc thiết kế mẫu **Project Harness tối thiểu** (`feature_list.json` + evaluator + runner) cho một repo cụ thể của bạn.

---

## Lượt 3 — User (2026-12-24 02:03:03 UTC)

Hãy thực hiện cả 4 bước bạn vừa nêu

### Phản hồi Antigravity (1/3)

Đang chờ `verify-ecosystem.mjs` và kiểm tra `rollback-check` cũ (chạy qua WSL 9P nên mất ~45–55 giây) hoàn tất để ghi số liệu cuối vào biên bản nghiệm thu.

### Phản hồi Antigravity (2/3)

Đã xác định nguyên nhân `[FAIL] rollback-check` (có sẵn từ baseline trước khi sửa): backup cũ `2026-12-24-ecosystem-overhaul` lệch hash ở 2 mục `archived-skills/cursor/diagram-design` và `archived-skills/cursor/humanizer` (giữ nguyên, không sửa lịch sử backup cũ). Đang đợi `verify-ecosystem.mjs` lần cuối (`task-116`) trả số đo `ag-wsl-budget` mới.

### Phản hồi Antigravity (3/3)

Đã thực hiện xong cả 4 bước nâng cấp, giữ nguyên 100% nội dung gốc của các skill, có backup SHA-256 + `restore.mjs` tại [backups/2026-12-24-agentic-harness-upgrade](file:///mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/manifest.json), và ghi biên bản đầy đủ tại [agentic-harness-upgrade-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/agentic-harness-upgrade-2026-12-24.md).

### Kết quả chính (trước → sau)

| Hạng mục | Trước | Sau | Thay đổi |
|---|---:|---:|---:|
| [humanizer/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/humanizer/SKILL.md) | 504 dòng / 33.628 B | **87 dòng / 8.651 B** | **-74,3%** (tách 2 file `references/patterns-*.md`) |
| [emil-design-eng/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/emil-design-eng/SKILL.md) | 678 dòng / 27.918 B | **83 dòng / 5.893 B** | **-78,9%** (tách 3 file `references/*.md`) |
| [diagram-design/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/diagram-design/SKILL.md) | 407 dòng / 38.362 B | **127 dòng / 9.365 B** | **-75,6%** (tách 2 file `references/*.md`) |
| `ag-wsl-budget` (Antigravity WSL) | `enabledPluginSkills=36` (~7.139/20.000 tok) | **`enabledPluginSkills=14` (~4.685/20.000 tok)** | **-22 plugin skills / -34,4% token nền** (tắt mềm `clerk`, `railway`) |
| [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) | 3.946 B | **4.208 B** | +262 B (1 câu Fresh-Context Evaluator) |
| `~/.codex/AGENTS.md` (bản sinh Windows) | 10.128 B | **10.390 B** | Đã đồng bộ (`sync-policy.mjs`) |

### Chi tiết 4 bước đã làm
1. **Bước 0 — Baseline M3 & Backup:** Chạy kiểm baseline cho Cursor hook, WSL Codex CLI và `verify-ecosystem.mjs`; tạo backup 11 file gốc + `manifest.json` + `restore.mjs` (`restore.mjs --check` → `ok: true`).
2. **Bước 1 — Tỉa Tầng 1 & Tầng 2 (Progressive Disclosure):**
   - Tách nguyên văn 3 skill nặng sang `references/`; kiểm tự động cả 3 đều **`fm_exact=True`**, **`missing_headings=0`**, **`broken_links=0`** (đã chỉnh 2 link `assets/...` → `../assets/...` trong `diagram-design/references/`).
   - Tắt mềm `clerk` và `railway` trong `/home/legion/.gemini/config/config.json`.
3. **Bước 2 — Fresh-Context Evaluator:**
   - Thêm 1 câu vào lõi [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) và hướng dẫn gọn tại [coding-and-python.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/coding-and-python.md) + [hybrid-3client-and-handoff.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/hybrid-3client-and-handoff.md) (mặc định `FAIL` tới khi có bằng chứng thực tế trong phiên/subagent chỉ đọc).
   - Chạy `sync-policy.mjs` và `sync-shared-guidance.mjs --check` (`sharedSkills: 43, current: true`).
4. **Bước 3 — Mẫu Project Harness tối thiểu (`0` dependency):**
   - Tạo mới tại [templates/project-harness/](file:///mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/README.md): `AGENTS.md.template`, `feature_list.example.json`, `scripts/init.sh`, `scripts/validate-feature-list.mjs` (fail-closed + `--check-diff`), `scripts/post-edit-check.mjs` (sensor sau sửa file), `scripts/ralph-runner.sh` (chặn chạy trên `main`, tamper guard, 3-strike circuit breaker, `--evaluator-cmd`) và 3 file test `node:test`.
   - Cập nhật [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md) và [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md).

### Kiểm chứng & thang bằng chứng M1–M4
- **M2 — Unit & integration tests:** `node --test` đạt **34/34 PASS** (13 test mới của `project-harness` + 21 test lõi chung `managed-rule-block`, `route-hybrid-workflow`, `validate-handoff`).
- **M2 — Ecosystem & catalog:** `sync-shared-guidance.mjs --check` **PASS**, `check.mjs --list` đủ **24** ca, backup mới `restore.mjs --check` **PASS** (`11/11` file).
- **M2 — `verify-ecosystem.mjs`:** **10/11 PASS**. Duy nhất `rollback-check` (của backup cũ `2026-12-24-ecosystem-overhaul`) báo lệch hash ở 2 mục `archived-skills/cursor/diagram-design` và `archived-skills/cursor/humanizer` — lỗi này **có sẵn từ baseline** vì cả 2 là symlink (từ 11/12) trỏ thẳng về `.agents/skills/`, mình giữ nguyên không sửa lịch sử backup cũ.
- **M3 (giới hạn thực tế từ WSL sandbox):**
  - `cursor-policy-hook.mjs` trả JSON sạch.
  - `install-cursor-bootstrap.mjs --status` (SQLite DB Windows) và `cmd.exe /c codex` (binfmt MZ) không chạy được từ WSL sandbox — cần mở chat mới trên Cursor Desktop / Codex Windows để xác nhận runtime.
  - **Phát hiện nhỏ cần lưu ý:** `/home/legion/.codex/AGENTS.md` (WSL Codex CLI `0.169.0`) đang là file cũ `1.086 B` (16/11), tách biệt với `/mnt/c/Users/LEGION/.codex/AGENTS.md` (`10.390 B`) của Codex Windows. Nếu bạn dùng Codex trực tiếp trong WSL, có thể đồng bộ riêng file đó sau.

### Lệnh rollback (nếu cần)
```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/restore.mjs --restore
```

---
