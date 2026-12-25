# Đánh Giá Hiệu Quả Agent AI & Cải Thiện Build Partner / MCP

| Trường | Giá trị |
|---|---|
| Client | Antigravity |
| Conversation ID | `b8fee9bf-3e92-4adb-b0dc-6548577f5e06` |
| Ngày | 2026-12-23 |
| Thời gian | 2026-12-23 13:16:21 UTC → 2026-12-24 00:38:19 UTC |
| Số lượt User | 6 |
| Số phản hồi chính | 14 |
| Tổng bước tool call | 238 |
| Models | `gemini-4-neon-xhigh`, `gemini-helium-medium` |
| Tokens (input / cache read / output) | 4,660,595 / 25,740,668 / 201,928 |
| Nguồn | `/home/legion/.gemini/antigravity/brain/b8fee9bf-3e92-4adb-b0dc-6548577f5e06/.system_generated/logs/transcript_full.jsonl` |

---

## Lượt 1 — User (2026-12-23 13:16:21 UTC)

Hãy kiểm tra các cuộc nói chuyện của tôi với anti, codex và cursor; các setup của từng hệ thống và cho tôi biết liệu cách sử dụng agent đã hiệu quả chưa? Còn thiếu điều gì để khiến hệ thống của tôi phát triển hơn nữa? Có phải cách tôi setup đã thuộc top những người dùng AI hay chưa? Hay chỉ mới ở nghiệp dư? Trên thang đo thành thạo thì tôi đang ở đâu? Hãy dùng skill build-partner trong kho skill của codex để xem xét cải thiện

### Phản hồi Antigravity

### Kết luận nhanh (Đưa kết quả lên trước)

1. **Bạn có đang ở mức nghiệp dư không? Hoàn toàn KHÔNG.** Bạn đã vượt rất xa nhóm người dùng phổ thông hoặc "vibe-coder". Bạn đã biết xây kiến trúc **shared-core + adapter** cho nhiều client ([.agent-tooling/README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md)), rút gọn `AGENTS.md` theo cơ chế progressive disclosure, chống drift bằng SHA-256, chạy kiểm thử hành vi cách ly (`codex exec --ephemeral --sandbox read-only`), thiết kế đối chứng A/B model và tự xây agent loop riêng (`kali-ai`).
2. **Bạn đã thuộc nhóm "Top người dùng AI" (Top 1% / Elite) chưa? CHƯA hẳn — bạn đang ở ranh giới giữa Top 5% Power User và nhóm Elite.**
   - **Tư duy kiến trúc & kỷ luật quy tắc (nhất là trên Codex Windows):** tiệm cận **Top 2–5%** người dùng cá nhân.
   - **Độ đồng bộ thực tế giữa 3 hệ thống & hiệu suất khai thác (ROI / token):** đang bị **lệch pha rất nặng** — kéo hiệu quả thực tế xuống rõ rệt.
3. **Vị trí trên thang đo thành thạo AI Agent (5 cấp độ):** **~3,7 / 5 (Cuối Cấp 3 — Structured Operator → Đầu Cấp 4 — Harness/Systems Builder).**

| Cấp độ | Mô tả | Vị trí của bạn |
| :--- | :--- | :--- |
| **Cấp 1 — Casual** | Hỏi đáp rời rạc, copy-paste | Đã vượt xa |
| **Cấp 2 — Vibe-Coder** | Dùng AI sửa code, vài prompt/rule rời | Đã vượt xa |
| **Cấp 3 — Structured Operator** | Có `AGENTS.md`, skills, MCP, plan, review diff, đối chứng kết quả | Đã làm chủ vững |
| **Cấp 4 — Systems & Harness Builder** | Kiến trúc đa client, tối ưu context budget, eval/fixture test, xây agent loop riêng | **Đang bước vào (~3,7/5)** |
| **Cấp 5 — Frontier / Top 1%** | Tối giản cực độ (ít tool, tỷ lệ kích hoạt cao), kiểm chứng tự động bằng harness/CI thay vì người ngồi canh, đồng bộ khép kín không rò rỉ | **Đích tiếp theo** |

> **Chấm tách theo 4 trục thực đo:**
> - Tư duy thiết kế policy & đo lường đối chứng: **4,2 / 5**
> - Khả năng điều khiển kỹ thuật (local LLM, infra, đa dự án): **4,0 / 5**
> - Hiệu quả sử dụng theo phiên (prompting, tự chủ, tiết kiệm quota): **3,3 / 5**
> - Độ đồng bộ & vệ sinh cấu hình thực tế của cả 3 client: **2,5 / 5** *(điểm nghẽn lớn nhất)*

---

### 1. Phạm vi kiểm tra & giới hạn dữ liệu (theo chuẩn `build-partner`)

Chế độ chạy là **Review (chỉ đọc)** — không chỉnh sửa bất kỳ cấu hình, rule hay skill nào. Đã đọc quy trình từ [SKILL.md](file:///mnt/c/Users/LEGION/.codex/skills/build-partner/SKILL.md) và [history.md](file:///mnt/c/Users/LEGION/.codex/skills/build-partner/references/history.md).

- **Codex (Windows `/mnt/c/Users/LEGION/.codex` & WSL `/home/legion/.codex`):**
  - Chạy [session-history.mjs](file:///mnt/c/Users/LEGION/.codex/skills/build-partner/scripts/session-history.mjs) với mốc cố định `2026-12-09T13:16:21Z` → `2026-12-23T13:16:21Z`, `--include-archived`, `--exclude b8fee9bf-3e92-4adb-b0dc-6548577f5e06` (`exclusionSource: argument`).
  - **Windows:** `matchingSessionFiles=17`, `matchingThreads=17`, `threadsWithMatchingMessages=17`, `matchingMessages=109` (từ 13/12 → 23/12; `duplicateRecordsSkipped=0`, `injectedSkillRecordsSkipped=0`, `malformedLines=0`). Ngoài ra [summary.json](file:///mnt/c/Users/LEGION/.cursor/codex-history/summary.json) cho thấy quy mô lịch sử Codex đã xuất trước đó là **377 thread** (318 có nội dung, 10.679 tin nhắn).
  - **WSL:** `0` file JSONL trong 45 ngày.
  - **Giới hạn:** Thư mục `sessions/` chỉ còn 17 JSONL tháng 12 (+ 2 file tháng 6/2026), `archived_sessions/` trống; lịch sử rộng hơn nằm trong `thread_history_1.sqlite` (461 MB) đang gắn runtime — tuân thủ quy tắc `build-partner`, **không đọc trực tiếp SQLite đang chạy**.
- **Antigravity (WSL `/home/legion/.gemini/antigravity` & Windows `/mnt/c/Users/LEGION/.gemini/antigravity`):**
  - **WSL (client dùng chính từ 04/12 → 21/12):** **36 chat đã hoàn tất** (loại trừ chat hiện tại), 100% có `transcript.jsonl`, tổng **258 lượt user**, tiêu thụ ~67,2M input + 610,9M cache read + 3,6M output token (6 folder trong đó là lượt phụ 0 lượt user trực tiếp).
  - **Windows:** 15 chat cũ (chủ yếu 04–07/2026; 3 chat có `transcript.jsonl` với 7 lượt user).
- **Cursor (Windows `/mnt/c/Users/LEGION/.cursor` & WSL `/home/legion/.cursor`):**
  - **Windows:** Tổng **240 chat chính + 220 file subagent** (05/2026 → 10/12/2026; tháng 11 có 108 file, tháng 12 có 70 file). Đã đọc chi tiết **25 chat chính gần nhất** (01/12 → 10/12). Sau 10/12 bạn gần như ngừng dùng Cursor và chuyển sang Antigravity WSL + Codex Desktop.
  - **WSL:** Mới chỉ có 1 workspace thử `agent-ready` (16/11).
  - **Giới hạn:** `install-cursor-bootstrap.mjs --status` không mở được `state.vscdb` từ WSL và Cursor CLI đang lỗi `Authentication required`, nên native User Rules `aicontext.personalContext` được đối chiếu qua [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md) và dấu vết thực thi trong transcript.

---

### 2. Bức tranh Setup của 3 hệ thống: "Thiết kế một đằng, thực tế lệch một nẻo"

| Hạng mục | Codex (Windows) | Antigravity (WSL — đang dùng nhiều nhất!) | Cursor (Windows) |
| :--- | :--- | :--- | :--- |
| **Global Rule chung (`.agent-tooling/AGENTS.md`)** | **Có & đồng bộ tốt** ([AGENTS.md](file:///mnt/c/Users/LEGION/.codex/AGENTS.md), 13,5 KB, có SHA-256 guard) | **TRỐNG HOÀN TOÀN** (không có `GEMINI.md`/`AGENTS.md`/global rules trong `~/.gemini/`) | **Chồng lớp 3 tầng**: bootstrap + 6 rule `.cursor/rules` + **15/23 rule cũ ở `AppData` vẫn `alwaysApply: true` (38,8 KB!)** |
| **Skills cấu hình** | 49 cá nhân + 183 portable (đã tắt tay 103 mục trong `config.toml`, CLI vẫn hiện ~185 mục) + **36/37 plugin bật** | **0 skill cá nhân/portable** (`~/.gemini/config/skills.json` **không tồn tại**, bản 12 skill ngày 05/12 cài nhầm sang Windows!). Đang bật **17 plugin (78 skill)** | 65 ở `.cursor/skills` + 28 `skills-cursor` + 183 portable (nhiều nhóm trùng tên khác bản) |
| **MCP Servers** | **Kỷ luật tốt:** 7/30 bật (`chrome-devtools`, `codegraph`, `context7`, `cua-driver`, `node_repl`, `playwright`, `stitch-google`), 23 tắt | `mcp_config.json` = **0 byte** (không có `agentmemory`, `codegraph`; chỉ có MCP từ plugin) | **Quá tải:** **23/23 MCP đang bật** (`disabled: false`) trong [mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json) |
| **Hooks & Memory** | 6 hook `agentmemory` bật nhưng **gây 116 dòng lỗi/cảnh báo** trong 17 chat T12; chỉ ~11 lần gọi tool memory | Không hook, không nối `agentmemory` | Có `sessionStart` hook ([hooks.json](file:///mnt/c/Users/LEGION/.cursor/hooks.json)); chỉ **4/25 chat gần nhất** có dấu vết đọc `.agent-tooling/AGENTS.md` |
| **An toàn & Sandbox** | `sandbox_mode = "danger-full-access"` bật mặc định toàn cục trong [config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml) | Mặc định theo phiên | CLI chưa đăng nhập lại (`Authentication required`) |
| **Khai thác thực tế** | **Tốt nhất:** Dùng thật `node_repl` (139), `cua_repl` (92), `codex_apps` (86), `chrome-devtools` (53), `context7` (11), `codegraph` (5) và mở thật nhiều `SKILL.md` (`evidence-research`: 19, `humanizer`: 12, `technical-design-review`: 11) | **Rất lệch:** Đốt ~678M token nhưng hầu như chỉ mở đúng `glucocare-ai-workflow` (7 lần) + vài skill hệ thống; gần như không tận dụng kho `.agents/skills` | Có dùng subagent (6/25 chat) và skill EWC (`analytical-report-review`: 28, `systematic-debugging`: 9), nhưng bị noise hệ thống nặng |

**Phát hiện quan trọng nhất về setup:**
Bạn dành rất nhiều công sức xây hệ thống đồng bộ cho 3 client trong [.agent-tooling](file:///mnt/c/Users/LEGION/.agent-tooling/README.md), nhưng thực tế **chỉ mới vận hành trọn vẹn trên Codex Windows**:
- Client bạn dùng **nặng nhất trong 2 tuần qua** là **Antigravity WSL** lại đang chạy gần như "trần trụi" — không có global rule, không có `skills.json` (dù bạn đã viết sẵn mẫu [skills.wsl.json.example](file:///mnt/c/Users/LEGION/.agent-tooling/antigravity/skills.wsl.json.example)), không có `agentmemory`/`codegraph`. Hôm 06/12 ở chat `13cbb01b-21ee-4fda-8b89-19e9a2352237`, bạn hỏi *"Tại sao tôi lại không thấy anti sử dụng skill cho bất kỳ câu hỏi nào"*, nhưng lượt xử lý đó chỉ tắt bớt 8 plugin khoa học mà **bỏ sót hoàn toàn việc kho skill portable + rule chung chưa hề được lắp vào WSL**.
- Trong khi đó, ở **Cursor Windows**, bạn dày công rút gọn `.agent-tooling/AGENTS.md` từ 21,5 KB xuống 6,4 KB, nhưng lại bỏ quên **15 file rule di sản `alwaysApply: true` nặng 38,8 KB** trong `AppData/Roaming/Cursor/User/rules/` cùng **23/23 MCP đang mở hết cỡ**.

---

### 3. Cách sử dụng Agent của bạn đã hiệu quả chưa?

#### Những điểm bạn làm RẤT TỐT (hiếm thấy ở người dùng thông thường)
- **Tư duy phản biện & kiểm định lượng sắc bén:** Không chấp nhận kết quả AI một cách thụ động. Ví dụ: tự yêu cầu chấm điểm mù V1–V15 EWC không cho đọc changelog (`bc53311e`, 04/12) rồi dùng Cursor rà soát chéo điểm Antigravity (`32a4101b`, `f36f8c8a`); so sánh đối chứng `Qwen3-VL-4B` vs `8B` vs `SigLIP 2` bằng bộ ảnh thực tế (`d47a168d`, 05/12); đặt câu hỏi tận gốc như *"Tại sao có nhiều MCP/skill mà web vẫn bị AI slop?"* (`01a28eb2`, 19/12) hay *"Tách bạch phần vibecoding và năng lực sáng tạo của tôi"* (`01a2a2f1`, 23/12).
- **Biết kiểm soát phạm vi & chế độ chỉ đọc khi debug:** Nhiều lượt yêu cầu rõ *"Chưa sửa, chỉ nêu nguyên nhân"* (`4addfb22` L75, L83, L102) và duyệt theo từng bước rủi ro (SSH, Cloudflare, dọn SSD Pi, tắt dịch vụ Windows).
- **Có tư duy meta-learning:** Biết đúc rút lỗi lặp thành skill (`analytical-report-review`, `technical-design-review`, áp dụng `build-partner` cho `kali-ai`, học từ `pstack` để tạo 5 macro Codex).

#### 4 điểm KÉM HIỆU QUẢ đang "đốt" thời gian & hạn mức AI của bạn
1. **Bạn đang làm "cầu nối thủ công" và "ngồi canh agent" (Babysitting Loop):**
   - Trong chuỗi `kali-ai` (từ 10/12 → 21/12 qua 10+ chat Cursor & Antigravity), bạn lặp đi lặp lại chu trình: *"bật model" → "tạo prompt PortSwigger" → "xem lượt chạy hiện tại có vòng lặp/lỗi không" → "fix" → "ghi vào readme và script"*.
   - Chính việc dùng model frontier (Neon High/XHigh, Opus) để làm các bước vận hành lặp lại này gây ra cơn đau bạn nêu ở Codex `01a29ca9` (22/12, L93): *"Hết lượt hoặc phải chờ đặt lại hạn mức"*.
2. **Dàn trải ngữ cảnh & "bẫy tối ưu hạ tầng" (Meta-Tooling Trap):**
   - Chỉ trong 2 tuần (08/12 → 23/12), bạn xoay vòng qua ~7–8 đầu việc lớn cùng lúc (GlucoCare phần cứng + AI, EWC, `kali-ai` bug bounty, Raspberry Pi self-host 5 dịch vụ, FolderFlow/Klyfaro, tối ưu Windows/GPU/Spotify, ProjectOS, nghiên cứu EMSE, cấu hình lại 3 client AI). Nhiều cấu hình làm tới 80% rồi chuyển việc, để lại "đuôi dang dở" (Antigravity WSL thiếu rule/skill, Codex hooks fail, Cursor CLI mất auth).
3. **Mở quá nhiều chat ở thư mục tạm thay vì repo dự án & thiếu `AGENTS.md` ở repo chạy nhiều nhất:**
   - **12/17 chat Codex tháng 12** mở trong `C:\Users\LEGION\Documents\Codex\...`, **25 chat Cursor** ở `empty-window`.
   - Trong 5 dự án chính kiểm tra được (`EWC`, `Glucose_Care`, `ProjectOS`, `FolderFlow`, `kali-ai`), **2 dự án đang sửa liên tục là `kali-ai` và `FolderFlow` lại chưa có `AGENTS.md` cấp dự án**.
4. **Hội chứng "tích trữ" skill/plugin (~266 manifest trên đĩa, 36 plugin Codex, 17 plugin Antigravity, 23 MCP Cursor):**
   - Phần lớn không bao giờ được gọi, nhưng làm tăng nhiễu chọn skill (chính là nguyên nhân gốc dẫn tới AI slop và phải viết thêm macro ép chọn skill ở Codex).

---

### 4. Đề xuất cải thiện theo chuẩn `build-partner` (Có bằng chứng độc lập)

Áp dụng đúng ngưỡng bằng chứng của [build-partner/SKILL.md](file:///mnt/c/Users/LEGION/.codex/skills/build-partner/SKILL.md) (sửa skill/rule khi lặp **≥ 2 lần độc lập**; tạo skill mới khi workflow hữu ích lặp **≥ 3 ngày khác nhau**; không đếm replay/cùng lượt; không sửa plugin cache/vendor).

#### Đề xuất 1 — Chấm dứt lỗi "sửa xong quên ghi vào README và script" ở `kali-ai` *(Đạt ngưỡng sửa quy tắc dự án: 6 ngày độc lập, 7 chat độc lập)*
- **Vấn đề cụ thể:** Agent liên tục sửa flag tối ưu `llama-server`, proxy, MCP hoặc bản vá cho `kali-ai` nhưng không đồng bộ vào script khởi chạy chuẩn và `README.md`, khiến lần sau bật model lại mất tối ưu cũ.
- **Bằng chứng độc lập:**
  - `2026-12-10` — Cursor `71ba44c0-786e-4bbf-9ece-6f467cee9b3b` ([transcript](file:///mnt/c/Users/LEGION/.cursor/projects/c-Users-LEGION-kali-ai/agent-transcripts/71ba44c0-786e-4bbf-9ece-6f467cee9b3b/71ba44c0-786e-4bbf-9ece-6f467cee9b3b.jsonl), L17, L41): hỏi *"bạn có bỏ quên những tối ưu hóa hay không?"* và yêu cầu ghi vào README.
  - `2026-12-14` — Antigravity `4addfb22-e1c5-43ec-a66d-aec6a88a8549` ([transcript](file:///home/legion/.gemini/antigravity/brain/4addfb22-e1c5-43ec-a66d-aec6a88a8549/.system_generated/logs/transcript.jsonl), L596) & `3baae871-04b8-46bd-8ba1-497bd155118a` (L155, L281): 3 lần hỏi/nhắc đã ghi vào README và script chưa.
  - `2026-12-14` & `2026-12-15` — Antigravity `0cb28e84` (L140) & `edfcedb4` (L162, L198, L313): nhắc lại cùng yêu cầu.
  - `2026-12-16` & `2026-12-19` — Antigravity `9e702d4a` (L405, L441, L479) & `713a6151` (L74, L143, L372): tiếp tục phải nhắc sau mỗi bản vá.
  - `2026-12-21` — Antigravity `a9645333-4654-4a52-9872-0289e1bbe479` (L10): phải tự yêu cầu đọc lại chat cũ xem có tối ưu nào quên lưu vào script/README không.
- **File mục tiêu:** Tạo mới `E:/Work/Local/Projects/kali-ai/AGENTS.md` (không nhét vào global `AGENTS.md` để giữ quy tắc toàn cục gọn).
- **Thay đổi nhỏ nhất:** Viết < 25 dòng chốt 3 điều kiện bắt buộc cho repo `kali-ai`: (1) Mọi thay đổi runtime/flag/MCP phải cập nhật ngay vào script khởi chạy chuẩn và `README.md` trong cùng lượt trước khi báo xong; (2) Khởi động model chỉ dùng script chuẩn, không ghép lệnh tay; (3) Báo xong phải kèm kết quả health-check các cổng/test liên quan.
- **Cách kiểm tra:**
  - *Cấu trúc:* Xác nhận `AGENTS.md` được cả Antigravity WSL, Codex (`codex debug prompt-input` tại `kali-ai`) và Cursor nhận diện.
  - *Hành vi:* Giao 1 yêu cầu chỉnh nhỏ 1 tham số chạy `kali-ai` **không nhắc tới chữ "README/script"** → kiểm tra agent tự cập nhật cả 2 file; *ca đối chứng:* hỏi câu lý thuyết bảo mật → agent không đụng README/script.

#### Đề xuất 2 — Tạo skill `handoff-checkpoint` chuẩn hóa bàn giao xuyên 3 client *(Đạt ngưỡng `new_skill`: 6 ngày độc lập, 7+ chat độc lập)*
- **Vấn đề cụ thể:** Bạn chuyển việc liên tục giữa `Codex ↔ Cursor ↔ Antigravity`, nhưng mỗi lần chuyển, client mới phải tốn hàng chục lệnh đi lục log transcript của client kia (hoặc bỏ sót thay đổi vừa làm / mất trạng thái hội thoại cũ).
- **Bằng chứng độc lập:**
  - `2026-12-04` — Cursor `32a4101b` (L1) & `50977a0a` (L1): không tìm thấy bộ điểm Antigravity trong 459 file `brain`.
  - `2026-12-06` — Antigravity `b91ed906` (L1): *"Hãy đọc lại đoạn chat mới nhất giữa tôi và codex. Sau đó đảm nhận lại công việc"*.
  - `2026-12-07` — Antigravity `25e4429d` (L1): *"Hãy đảm nhận lại công việc của chatgpt ở phiên gần nhất..."*.
  - `2026-12-13` — Antigravity `7ae38b32` (L1, L160): bàn giao từ `cursor:71ba44c0`, sau đó AI local mất hội thoại cũ.
  - `2026-12-14` — Antigravity `4addfb22` (L217): *"Bạn hãy đọc lại phiên gần nhất của codex..."*.
  - `2026-12-16` — Antigravity `713a6151` (L143): phải đọc lại cập nhật Codex vừa làm để chép vào README/script.
- **Skill/file mục tiêu:** Tạo `/mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md` và thêm vào danh mục dùng chung [skills.json.example](file:///mnt/c/Users/LEGION/.agent-tooling/antigravity/skills.json.example) + [skills.wsl.json.example](file:///mnt/c/Users/LEGION/.agent-tooling/antigravity/skills.wsl.json.example).
- **Thay đổi nhỏ nhất:** Skill ngắn (~40 dòng) có 2 chế độ: **Ghi checkpoint** (xuất 1 file chuẩn `.agent-handoff.md` trong repo gồm: *Client cuối, nhánh + commit SHA, service/port đang chạy, file vừa sửa, kết quả test gần nhất, bước kế tiếp & điểm chặn*) và **Tiếp nhận** (đọc đúng file đó trước, chỉ mở log client cũ nếu checkpoint thiếu/lệch).
- **Cách kiểm tra:**
  - *Cấu trúc:* Validate frontmatter `SKILL.md` và chạy `sync-shared-guidance.mjs --check`.
  - *Hành vi:* Kết thúc 1 phiên Codex gọi bàn giao → mở phiên Antigravity WSL nói *"tiếp tục từ checkpoint"* → xác nhận không cần quét thư mục transcript của client cũ; *ca đối chứng:* yêu cầu lập trình bình thường không chuyển client → skill không kích hoạt.

#### Đề xuất 3 — Lắp ghép hoàn chỉnh Antigravity WSL vào lõi chung `.agent-tooling` *(Đã chứng minh lỗi cấu hình trực tiếp + 2 lần bạn gặp vướng độc lập)*
- **Vấn đề cụ thể:** Antigravity WSL đang thiếu hoàn toàn global rule, thiếu `skills.json` trỏ vào `.agents/skills`, thiếu MCP `agentmemory`/`codegraph`, còn [sync-shared-guidance.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/sync-shared-guidance.mjs) chạy trên WSL bị lỗi ngay ở dòng 47 do so sánh đường dẫn Windows cứng (`C:/...`).
- **Bằng chứng độc lập:**
  - `2026-12-06` — Antigravity `13cbb01b` ([transcript](file:///home/legion/.gemini/antigravity/brain/13cbb01b-21ee-4fda-8b89-19e9a2352237/.system_generated/logs/transcript.jsonl), L1): *"Tại sao tôi lại không thấy anti sử dụng skill cho bất kỳ câu hỏi nào"*.
  - `2026-12-21` — Antigravity `a9645333` (L124): bạn phải tự chỉ đường sang kho skill Codex để lấy `build-partner`.
  - `2026-12-23` — Kiểm tra trực tiếp trên máy: `/home/legion/.gemini/config/skills.json` không tồn tại; `/home/legion/.gemini/config/mcp_config.json` = 0 byte; không có global `AGENTS.md`/`GEMINI.md`; `node sync-shared-guidance.mjs --check` thoát mã lỗi 1.
- **File mục tiêu:** `/home/legion/.gemini/config/skills.json`, global rule tại `/home/legion/.gemini/config/` (theo đúng hợp đồng của [agy-customizations](file:///home/legion/.gemini/antigravity/builtin/skills/agy-customizations/SKILL.md)), `/home/legion/.gemini/config/config.json` (tắt bớt plugin chưa dùng thường xuyên), và [sync-shared-guidance.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/sync-shared-guidance.mjs).
- **Thay đổi nhỏ nhất:**
  1. Cài `skills.json` từ mẫu WSL (chỉ 14–16 skill dùng thật + `build-partner` nếu muốn gọi trực tiếp từ Anti) và 1 global rule include `/mnt/c/Users/LEGION/.agent-tooling/AGENTS.md`.
  2. Tắt mềm các plugin Antigravity WSL không dùng trong 36 chat gần nhất (như `clerk`, `linear`, `firebase`, `gcalendar`/`gdocs`/`gsheets`/`gslides` nếu ít dùng) để danh sách skill gọn sạch.
  3. Cho `sync-shared-guidance.mjs` chuẩn hóa được cả đường dẫn `/mnt/c/...` lẫn `C:/...`.
- **Cách kiểm tra:** Xác minh đủ 3 mức theo chính quy tắc của bạn: ghi file → đọc lại → mở **chat Antigravity WSL mới** kiểm tra `<user_rules>` và `<skills>` thực sự hiện quy tắc chung + skill portable, và thử 1 prompt khớp `humanizer` / `evidence-research`.

#### Đề xuất 4 — Dọn "nợ cấu hình" đang gây nhiễu ở Cursor & Codex + siết bước xác nhận `git push` *(Bằng chứng cấu hình thực đo + 3 ngày lỗi/xác nhận nhánh độc lập)*
- **Vấn đề cụ thể:**
  - Cursor đang gánh ngầm **38,8 KB rule di sản `alwaysApply: true`** (15 file ở `AppData/Roaming/Cursor/User/rules/`) + **23/23 MCP bật** → làm loãng ngữ cảnh và chậm phiên; chỉ 4/25 chat gần nhất đọc `.agent-tooling/AGENTS.md`.
  - Codex bật **36/37 plugin**, để mặc định `sandbox_mode = "danger-full-access"` toàn cục, và 6 hook `agentmemory` tạo **116 dòng cảnh báo lỗi** trong log tháng 12.
  - Ở `GlucoCare`, bạn phải tự kiểm tra/chỉ tay nhánh push nhiều lần vì nhiều checkout/nhánh dễ nhầm.
- **Bằng chứng độc lập:**
  - Cursor: kiểm tra trực tiếp `AppData/Roaming/Cursor/User/rules/` (15 file `alwaysApply: true`, 38.804 byte) và [mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json) (23/23 bật); chat `3f092bc3` (03/12, L54, L154) từng rò tiếng Trung và đứt mạch giữa chừng.
  - Codex: kiểm tra [config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml) + 17 rollout JSONL tháng 12 (`116` dòng hook/fail; [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md) ngày 03/12 cũng đã ghi nhận lỗi hook chưa đóng).
  - Rủi ro push nhánh (3 ngày/chat độc lập): Antigravity `806c941e` (06/12, L225: *"đã push lên đúng nhánh giao diện mới chưa?"*), `b95ce3af` (06/12, L1–52), `9b406f93` (08/12, L1), Cursor `fdb63065` (08/12, L37, L87).
- **File mục tiêu:** `AppData/Roaming/Cursor/User/rules/` (backup trước khi tắt `alwaysApply`), [.cursor/mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json), [.codex/config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml), và mục Git trong [.agent-tooling/workflows.md](file:///mnt/c/Users/LEGION/.agent-tooling/workflows.md).
- **Thay đổi nhỏ nhất:**
  1. Tạo backup rồi tắt `alwaysApply` ở các rule di sản trùng lặp của Cursor; tắt ~15 MCP ít dùng trong `.cursor/mcp.json` (giống chuẩn bạn đã làm ở Codex).
  2. Tắt các plugin Codex không thuộc stack hiện tại (`build-ios-apps`, `build-macos-apps`, `game-studio`, `weatherpromise`, `fiscal-ai`, `s-p`, `zoom`…); điều tra & sửa (hoặc tạm tắt) 6 hook `agentmemory` đang lỗi; cân nhắc đặt `sandbox_mode = "workspace-write"` làm mặc định và dùng profile riêng khi cần `danger-full-access`.
  3. Thêm 2 dòng chuẩn hóa vào `workflows.md`: trước `git push` luôn báo `remote + branch + commit SHA + số file`; sau push chạy `git ls-remote origin <branch>` xác nhận.
- **Cách kiểm tra:** Chạy `codex debug prompt-input` so số skill và byte prompt trước/sau; chạy 1 phiên Codex kiểm log không còn lỗi hook; mở 1 phiên Cursor mới kiểm chứng không còn tải 38,8 KB rule di sản và tự đọc đúng `.agent-tooling/AGENTS.md`.

#### Đề xuất 5 *(Giả thuyết nâng cấp hiệu suất cao — không phải thêm skill, mà là đổi cách dùng AI)* — Đổi vòng lặp "ngồi canh `kali-ai`" sang Harness Runner định lượng
- **Vấn đề cụ thể:** Qua **8 ngày độc lập** (10/12, 13/12, 14/12, 15/12, 16/12, 19/12, 20/12, 21/12), bạn phải tự mở Antigravity/Cursor để khởi động model, dán URL PortSwigger, canh xem agent có lặp/tràn token không rồi vá từng lỗi lẻ.
- **Bằng chứng:** Antigravity `7ae38b32`, `4addfb22`, `3baae871`, `0cb28e84`, `edfcedb4`, `9e702d4a`, `86e14c68`, `713a6151`, `30f74ada`, `a9645333` (tổng >120 lượt user chỉ cho vòng vận hành & vá `kali-ai`).
- **Mục tiêu:** Xây 1 script harness headless ngay trong `kali-ai` (nhận danh sách URL lab → chạy local agent → tự phát hiện timeout/vòng lặp/rò control-token/đạt mục tiêu → xuất 1 bảng scorecard JSON). Bạn chỉ gọi Antigravity/Codex **1 lần sau mỗi batch 3–5 lab** để phân tích nhóm lỗi và vá tận gốc.
- **Cách kiểm tra:** So tổng lượt chat và tổng token Antigravity tiêu thụ cho 3 bài lab PortSwigger trước và sau khi dùng harness runner.

---

### 5. Bạn còn thiếu gì để bước hẳn vào nhóm Top 1% người dùng AI?

Thứ ngăn bạn lên **Cấp 4,5–5/5** hiện tại **không phải là thiếu thêm skill, thêm MCP, hay thiếu gói AI đắt hơn**, mà là **5 mảnh ghép kỷ luật sau**:

1. **Chuyển từ "tích trữ công cụ" sang "tinh gọn theo tỷ lệ kích hoạt":**
   - Người dùng Top 1% thường chỉ giữ **5–15 skill cốt lõi** và **3–6 MCP bật thường trực**, nhưng cái nào bật là cái đó chạy chắc chắn và có số đo. Định kỳ 2 tuần hãy chạy `agent-skill-maintenance` + `build-partner` để **cắt bớt** cái không dùng thay vì cài thêm.
2. **Đóng vòng phản hồi bằng kiểm chứng tự động (Deterministic Verifiers) thay vì "mắt người đọc log":**
   - Điểm khác biệt thực sự giữa người dùng giỏi và kỹ sư AI hàng đầu là khả năng biến yêu cầu thành **spec + test tự chạy được** (smoke test, fixture test, scorecard, CI check) để agent tự thử–tự sửa–tự nghiệm thu trước khi gọi bạn. Bạn đã làm được điều này ở `codex-macros` và `check-codex-macros.mjs` — hãy mang đúng tư duy đó vào `kali-ai`, `GlucoCare` và `FolderFlow`.
3. **Làm đến nơi đến chốn ở cả 3 client (End-to-End Verification):**
   - Áp dụng đúng quy tắc 3 mức của chính bạn (*ghi → đọc lại → client thực thi*) cho **Antigravity WSL** và **Cursor**, thay vì chỉ hoàn thiện Codex Windows rồi để 2 client kia lệch pha.
4. **Kỷ luật Workspace & Prompt có "tiêu chí xong" ngay từ câu đầu:**
   - Hạn chế mở chat trong `Documents\Codex\` hay `empty-window` cho việc kỹ thuật; mở đúng repo có `AGENTS.md` riêng. Ở lượt giao việc đầu tiên, thêm 1 dòng chốt: *đầu ra cần sửa file nào + lệnh kiểm chứng phải pass là gì* — sẽ giảm ngay 30–50% lượt phải nhắc *"tiếp tục / đã ghi script chưa / push đúng nhánh chưa"*.
5. **Chiều sâu thay vì chiều rộng (Depth over Breadth):**
   - Nền tảng tư duy hệ thống của bạn đã rất mạnh (đặc biệt ấn tượng khi bạn làm được chừng này trong quỹ thời gian học lớp 12). Thay vì tối ưu thêm công cụ AI mỗi tuần hoặc kéo 7–8 dự án song song, chọn **1–2 dự án mũi nhọn** (ví dụ `kali-ai` hoặc nghiên cứu `coding_agent_study` / `GlucoCare`) để đẩy tới mức *chạy tự động ổn định, có số liệu đo lường sạch và bàn giao hoàn chỉnh* sẽ đưa năng lực thực chiến của bạn tăng bậc nhanh hơn rất nhiều so với việc cài thêm bất kỳ plugin nào.

---

Nếu bạn muốn **áp dụng ngay** một phần hoặc toàn bộ các đề xuất từ 1 đến 4 (ví dụ: *ưu tiên đồng bộ Antigravity WSL + tạo `AGENTS.md` cho `kali-ai` + tạo skill `handoff-checkpoint`*, hoặc *dọn rule/MCP thừa ở Cursor và plugin/hook lỗi ở Codex*), hãy chỉ rõ các mục bạn duyệt để mình thực hiện đúng phạm vi đó.

---

## Lượt 2 — User (2026-12-23 23:58:57 UTC)

Hãy giúp tôi cải thiện những mục sau: Làm đến nơi đến chốn ở cả 3 client (End-to-End Verification, Kỷ luật Workspace & Prompt có "tiêu chí xong" ngay từ câu đầu, Đóng vòng phản hồi bằng kiểm chứng tự động (Deterministic Verifiers) thay vì "mắt người đọc log", Chuyển từ "tích trữ công cụ" sang "tinh gọn theo tỷ lệ kích hoạt" (hiện skill của cursor và codex có hơn 150 skill, bạn cần chắt lọc, gộp, update lại skill nếu nó được lấy từ repo github và xóa những mục bị trùng/lỗi thời), Kiểm tra tại sao anti không thể dùng pool skill chung với 2 agent kia

### Phản hồi Antigravity (1/6)

Đang hoàn tất bước cập nhật các skill giữ lại từ GitHub và dọn thư mục tạm (`/tmp/skill-updates`); ngay khi tác vụ hoàn thành sẽ tiếp tục đồng bộ `shared-skills.md`, cài `skills.json` cho Antigravity WSL, chạy bộ verifier tự động và chốt báo cáo trước/sau.

### Phản hồi Antigravity (2/6)

Đang hoàn tất `manifest.json` và chạy bộ kiểm chứng toàn hệ thống (`verify-ecosystem.mjs` + `restore.mjs --check` + `after-inventory.json`). Khi tác vụ kết thúc sẽ cập nhật `README.md`, `CHANGELOG.md`, báo cáo nghiệm thu `ecosystem-overhaul-2026-12-24.md` và gửi bảng kết quả trước/sau chi tiết.

### Phản hồi Antigravity (3/6)

Đã phát hiện nguyên nhân `skill-pool: bad=1` (chỉ là parser trong `verify-ecosystem.mjs` chưa đọc kiểu YAML multi-line không có `|`/`>` ở `vercel-composition-patterns/SKILL.md` — đã vá xong). Đang chờ kết quả chi tiết từ `restore.mjs --check` để xử lý dứt điểm mục `rollback-check` trước khi chốt báo cáo.

### Phản hồi Antigravity (4/6)

Đang chạy lại trọn bộ kiểm chứng (`restore.mjs --check`, `--rehearse`, `verify-ecosystem.mjs`, `after-inventory.json`, và `verify-kali.mjs --audit-latest`). Ngay khi hoàn tất sẽ cập nhật `README.md`, `CHANGELOG.md`, báo cáo nghiệm thu và trả lời tổng kết.

### Phản hồi Antigravity (5/6)

Đã sửa `sha256Tree` trong `restore.mjs` để xử lý đúng 8 symlink trong `archived-skills/win-ag/agentmemory`, đồng thời đã ghi xong [ecosystem-overhaul-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/ecosystem-overhaul-2026-12-24.md), cập nhật [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md) và [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md). Đang chờ tác vụ `restore.mjs --check` → `--rehearse` → `verify-ecosystem.mjs` trả kết quả cuối cùng.

### Phản hồi Antigravity (6/6)

Đã hoàn tất đại tu đồng bộ cả 3 client (**Antigravity, Codex, Cursor**), tinh gọn & cập nhật kho skill từ GitHub, bổ sung kỷ luật Workspace/DoD và xây 2 bộ **Deterministic Verifiers**. Toàn bộ đều đã qua kiểm chứng tự động:

- **[verify-ecosystem.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/verify-ecosystem.mjs):** **10/10 PASS** (`OVERALL: PASS`)
- **[verify-kali.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/verify-kali.mjs) `--audit-latest`:** **PASS** (`24 file test, pass=124, fail=0`, `behavior-dry-run 5/5`, `scorecard 57.8/100`, `log-audit` 0 lỗi vòng lặp/timeout/rò token)
- **Backup & rollback ([restore.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-ecosystem-overhaul/restore.mjs)):** `--check` **ok: true** (**38/38 config**, **291/291 thư mục skill đã archive/pre-update**), `--rehearse` **ok: true** (diễn tập khôi phục thành công 38 config + 281 skill).

---

### 1. Vì sao trước đây Antigravity KHÔNG dùng chung pool skill được?

Có **4 nguyên nhân kỹ thuật gốc** (chi tiết trong [ecosystem-overhaul-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/ecosystem-overhaul-2026-12-24.md)):
1. **Antigravity WSL trống cấu hình global:** thiếu `/home/legion/.gemini/config/AGENTS.md` và `/home/legion/.gemini/config/skills.json` (bản `skills.json` ngày 05/12 bị cài nhầm sang Windows).
2. **Nhầm thư mục legacy:** Antigravity App không đọc `~/.gemini/skills/` hay `~/.gemini/antigravity/skills/` (chỉ đọc `~/.gemini/config/` và `~/.agents/skills/` của **cùng hệ điều hành** — ở WSL là `/home/legion`).
3. **Vượt trần 20.000 token customization:** quá nhiều plugin bật cùng lúc khiến mô tả skill bị cắt.
4. **[sync-shared-guidance.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/sync-shared-guidance.mjs) trước đây chỉ hiểu đường dẫn Windows** (`C:/...`) nên chạy trên WSL báo lỗi và chỉ giữ danh sách tĩnh 12 skill.

**Đã sửa dứt điểm:** Viết lại `sync-shared-guidance.mjs` chạy sạch cả Windows & WSL, trỏ cả Antigravity WSL (`/home/legion/.gemini/config/`) và Windows (`/mnt/c/Users/LEGION/.gemini/config/`) về **1 pool chung 47 skill** (`41` portable tại `~/.agents/skills` + `6` skill Codex chọn lọc). Ước lượng ngân sách metadata ở WSL hiện tại là **~13.373 / 20.000 token** (an toàn dưới ngưỡng cắt).

---

### 2. Bảng kết quả trước / sau

| Chỉ số | Trước | Sau | Thay đổi |
| --- | ---: | ---: | --- |
| Tổng manifest (`inventory.mjs`, 6 root) | 420 | 116 | **-72%** |
| Tên duy nhất (`uniqueNames`) | 252 | 115 | **-54%** |
| Nhóm trùng tên (`duplicateGroups`) | 122 | 1* | **-99%** *(cặp `canvas` nội bộ Cursor)* |
| `metadataChars` (chi phí quét metadata) | 138.465 | 27.879 | **-80%** |
| Pool portable (`~/.agents/skills`) | 183 | 41 | Tinh gọn + thêm `handoff-checkpoint` |
| Codex skills (`~/.codex/skills`, trừ `.system`) | 42 | 15 | Chỉ giữ native/macro/web-ref |
| Cursor skills (`~/.cursor/skills`) | 65 | 10** | Chỉ giữ skill Cursor-native |
| Legacy `win_gemini` / `win_ag` | 11 / 11 | 0 / 0 | Đã archive toàn bộ bản trùng |
| Codex `[[skills.config]]` disabled cũ | 103 | 0 | Gỡ sạch (gồm 8 mục chặn nhầm pool chung!) |
| Codex plugins bật / tắt | 36 / 1 | 24 / 13 | Tắt 12 plugin không thuộc stack |
| Cursor MCP bật / tổng | 23 / 23 | 7 / 23 | Giữ 7 MCP cốt lõi |
| Cursor `AppData/User/rules` `alwaysApply: true` | 15 (38,8 KB) | 0 | Hết chồng lớp rule di sản |
| Repo chính có `AGENTS.md` | 3 / 5 | 5 / 5 | Thêm `kali-ai` & `FolderFlow` |

*\* `inventory.mjs` còn `issues: 8` là **8 junction `agentmemory/0.9.33` đã chết từ trước** trong `.cursor/skills/` (cache Codex đã lên `0.9.40`). Mình giữ nguyên theo `_JUNCTION-WARNING.md`, chỉ gỡ 1 symlink chết `strix-ai-testing`.*
*\*\* Gồm 9 thư mục thật + symlink `verification-before-completion`.*

---

### 3. Cập nhật skill từ GitHub (10/10 khả dụng)

Tất cả bản cũ đã được sao lưu tại `backups/2026-12-24-ecosystem-overhaul/archived-skills/pre-update/`:
- **Đã cập nhật:** `emil-design-eng` (`82d613b`), `context7-cli` (`2c64c49`), `design-taste-frontend` (`bada7b7`), `agent-browser` (`ebc94d8`), `planning-with-files` (`ebc94d8`), `playwright` (`49f948f`), `playwright-interactive` (`49f948f`), `screenshot` (`49f948f`), `vercel-react-best-practices` (`18e8440`), `vercel-composition-patterns` (`18e8440`, đã chuẩn hóa `description: >-`).
- **Giữ bản cục bộ (upstream đã gỡ/gộp):** `high-end-visual-design`, `redesign-existing-projects` (`taste-skill` v2.6), và `autoresearch` (`mxyhi/ok-skills`).

---

### 4. Kỷ luật Workspace, DoD & các file chính đã tạo/sửa

- **Skill mới:** [handoff-checkpoint/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md) (ghi/đọc `.agent-handoff.md` ≤ 60 dòng khi chuyển client).
- **Quy tắc chung & dự án:** [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) (9.943 byte), [workflows.md](file:///mnt/c/Users/LEGION/.agent-tooling/workflows.md) (DoD template 4 dòng + quy tắc xác minh `git push`), [kali-ai/AGENTS.md](file:///mnt/e/Work/Local/Projects/kali-ai/AGENTS.md), [FolderFlow/AGENTS.md](file:///mnt/e/Work/Local/Projects/FolderFlow/AGENTS.md).
- **Đồng bộ & tài liệu:** [skills.json (WSL)](file:///home/legion/.gemini/config/skills.json), [AGENTS.md (WSL)](file:///home/legion/.gemini/config/AGENTS.md), [skills.json (Win)](file:///mnt/c/Users/LEGION/.gemini/config/skills.json), [AGENTS.md (Win)](file:///mnt/c/Users/LEGION/.gemini/config/AGENTS.md), [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md), [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md), [ecosystem-overhaul-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/ecosystem-overhaul-2026-12-24.md).

---

### 5. Giới hạn nghiệm thu mức 3 (cần lưu ý)

- **Antigravity WSL:** global `AGENTS.md` và `skills.json` mới sẽ tự nạp từ **lượt chat kế tiếp / chat mới**.
- **Codex Windows:** `sync-policy.mjs` đã đồng bộ xong, nhưng WSL interop không nhìn thấy `WindowsApps\OpenAI.Codex*\...\codex.exe` để gọi `debug prompt-input`. Bạn có thể chạy nhanh 1 dòng sau trong **PowerShell Windows** để nghiệm thu mức 3:
  ```powershell
  codex debug prompt-input "Kiểm tra chức năng lưu sau khi mở lại ứng dụng" | node C:\Users\LEGION\.agent-tooling\tools\check-codex-macros.mjs
  ```
- **Cursor Windows:** `cursor-policy-hook.mjs` smoke test trả JSON chuẩn; CLI Cursor vẫn báo `Authentication required`, nên cần đăng nhập lại CLI hoặc mở chat Cursor Desktop mới để kiểm nạp 7 MCP & rule mới.
- **Lưu ý nhỏ từ `verify-kali.mjs`:** script vừa phát hiện đúng 1 cảnh báo thật: `reload-kali-services.ps1` cũ hơn `context-compressor.mjs` (đúng lỗi lệch script/docs đã thấy trong lịch sử).

---

## Lượt 3 — User (2026-12-24 00:20:18 UTC)

Trong 5 đề xuất của bạn với build-partner thì bạn đã hoàn thành được những mục nào rồi?

### Phản hồi Antigravity

**Tóm tắt nhanh:** Trong 5 đề xuất từ `build-partner`, mình đã **hoàn thành trọn vẹn phần cấu hình/tạo file cho Đề xuất 1, 2, 3** (riêng Đề xuất 3 đã có **bằng chứng nạp thực tế ngay ở lượt chat này**), **hoàn thành ~85% Đề xuất 4**, và **hoàn thành ~40% (phần nền verifier/auditor) của Đề xuất 5**.

| Đề xuất `build-partner` | Trạng thái | Đã làm xong | Còn mở / chưa xong |
| :--- | :---: | :--- | :--- |
| **1. Chống quên ghi README & script ở `kali-ai`** | **Xong cấu hình (~90%)** | Tạo [kali-ai/AGENTS.md](file:///mnt/e/Work/Local/Projects/kali-ai/AGENTS.md) (và [FolderFlow/AGENTS.md](file:///mnt/e/Work/Local/Projects/FolderFlow/AGENTS.md)); thêm `docs-script-drift` trong [verify-kali.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/verify-kali.mjs) (đã bắt được lệch thật của `reload-kali-services.ps1`). | Theo chuẩn `build-partner`: chưa có lượt sửa thật tiếp theo ở `kali-ai` để kiểm hành vi model tự cập nhật README/script mà không cần nhắc. |
| **2. Skill `handoff-checkpoint` xuyên 3 client** | **Xong cấu hình (~90%)** | Tạo [handoff-checkpoint/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md), đồng bộ vào pool chung 47 skill, [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md), [workflows.md](file:///mnt/c/Users/LEGION/.agent-tooling/workflows.md), [CURSOR-WORKFLOW.md](file:///mnt/c/Users/LEGION/.cursor/CURSOR-WORKFLOW.md). | Chưa chạy thử 1 vòng bàn giao thật giữa Codex/Cursor ↔ Antigravity để kiểm hành vi thực tế. |
| **3. Lắp ghép Antigravity WSL vào lõi chung** | **Xong ~95% (đã nạp thật!)** | Cài [AGENTS.md (WSL)](file:///home/legion/.gemini/config/AGENTS.md), [skills.json (WSL)](file:///home/legion/.gemini/config/skills.json) (và đồng bộ bản Windows); sửa [sync-shared-guidance.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/sync-shared-guidance.mjs) chạy sạch trên WSL; tắt 3 plugin ít dùng. **Xác nhận mức 3 ngay ở lượt này:** Antigravity WSL **đã nạp thật** toàn bộ `AGENTS.md` mới + pool skill chung (có `handoff-checkpoint`, `build-partner`, `verify-app-flow`, `code-review`, v.v.). | 1) Chưa nối `mcp_config.json` trong WSL (do daemon `agentmemory` bên Windows đang tắt, tránh ghi entry lỗi).<br>2) **Phát hiện thực tế ngay ở phiên này:** vẫn còn **6 skill bị cắt do tràn context budget** (`diagram-design`, `use-railway`, `gemini-live-api-dev`, và 3 skill Canva) vì 14 plugin WSL vẫn đang bật ~81 skill. |
| **4. Dọn "nợ cấu hình" Cursor & Codex + quy tắc `git push`** | **Xong ~85%** | Cursor: tắt `alwaysApply` trên **15/15 rule di sản** (38,8 KB), tắt **16/23 MCP** trong [mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json).<br>Codex: gỡ sạch **103** mục `[[skills.config]]` disabled cũ/chặn nhầm trong [config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml), tắt **12 plugin** dư.<br>Đã thêm quy tắc xác minh `git push` vào `AGENTS.md` & `workflows.md`. | 1) **Giữ nguyên** `sandbox_mode = "danger-full-access"` ở Codex (không tự đổi quyền).<br>2) Chưa khởi động lại/xử lý daemon `agentmemory` Windows & giữ nguyên 8 junction `0.9.33` cũ ở `.cursor/skills/`.<br>3) Chưa chạy nghiệm thu mức 3 trực tiếp qua CLI của Codex Windows & Cursor Desktop/CLI. |
| **5. Đổi vòng lặp "ngồi canh `kali-ai`" sang Harness Runner** | **Mới xong phần nền (~40%)** | Tạo [verify-kali.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/verify-kali.mjs) chạy gộp 24 file unit test + `benchmark-behavior.mjs --dry-run` + `benchmark-score.mjs` + drift check + **log auditor `--audit-latest`** (tự quét lỗi thay cho mắt người đọc log). | **Chưa xây** headless batch runner tự nhận danh sách 3–5 URL PortSwigger → chạy nối tiếp local agent `kali-ai` → xuất bảng failure taxonomy cho cả batch. |

---

### Nếu bạn muốn đóng nốt 100% các phần còn hở
Ưu tiên ngắn gọn theo mức tác động lớn nhất:
1. **Đóng nốt Đề xuất 3 (5 phút):** Tắt mềm thêm 2–3 plugin WSL ít dùng (như `canva` hoặc nhóm Google Workspace nào ít dùng) để **0 skill bị cắt budget** (khôi phục `diagram-design` và `use-railway` trong danh sách nạp của Antigravity WSL).
2. **Đóng nốt Đề xuất 5 (tác động tiết kiệm quota lớn nhất):** Xây headless batch lab runner trong `kali-ai` (nối với `start-lab-session.ps1` + `verify-kali.mjs`) để chạy tự động nhiều bài lab rồi mới phân tích lỗi theo batch.
3. **Đóng nốt Đề xuất 4 (tùy bạn duyệt):** Chạy lệnh PowerShell `codex debug prompt-input` kiểm Codex, đăng nhập lại Cursor CLI, và (nếu bạn đồng ý) dọn 8 junction `agentmemory/0.9.33` đã chết trong `.cursor/skills/` + kiểm khởi động lại daemon `agentmemory` Windows.

---

## Lượt 4 — User (2026-12-24 00:25:22 UTC)

hãy kiểm tra mcp của hệ thống, xem coi đã kết nối tối ưu đến với các agent chưa? Hiện tại agentmemory mỗi khi khởi động cần bật cả cửa sổ mcp ra màn hình gây rất khó chịu

### Phản hồi Antigravity

### Kết luận nhanh (Đưa kết quả lên trước)

1. **MCP toàn hệ thống hiện CHƯA tối ưu — đang gãy nặng nhất ở `AgentMemory` (chết worker ở cả 3 client) và lệch cấu hình giữa Windows với Antigravity WSL.**
2. **Đã tìm ra chính xác nguyên nhân `AgentMemory` bật cửa sổ đen khó chịu ra màn hình — và chính nó cũng là thủ phạm làm `AgentMemory` chết lửng (404) suốt từ tháng 11 đến nay!**
   - Ngay lúc này trên Windows, `iii.exe` (**PID `30788`**) đang chạy ẩn và chiếm 3 cổng `3111 / 3112 / 49134`, nhưng **không còn tiến trình `node` worker nào** (worker PID `31664` đã ngắt lúc `06:51:38 AM` hôm nay sau các tín hiệu `^C` trong log).

---

### 1. Chẩn đoán gốc lỗi `AgentMemory` bật cửa sổ MCP ra màn hình

Chuỗi khởi động hiện tại chạy qua 4 tầng:
[AgentMemory AutoStart.vbs](file:///mnt/c/Users/LEGION/AppData/Roaming/Microsoft/Windows/Start%20Menu/Programs/Startup/AgentMemory%20AutoStart.vbs) *(ẩn, mode `0`)* → [start-agentmemory.cmd](file:///mnt/c/Users/LEGION/.agentmemory/start-agentmemory.cmd) → [start-daemon.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/start-daemon.mjs) → `iii.exe` → [iii-config.yaml](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/iii-config.yaml).

- Ở dòng 74 của [start-daemon.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/start-daemon.mjs#L74), `iii.exe` được chạy với `detached: true, windowsHide: true` → trên Windows, `iii.exe` chạy **không gắn console (`CREATE_NO_WINDOW`)**.
- Nhưng bên trong `iii.exe`, module `iii-exec` đọc dòng 52–54 của [iii-config.yaml](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/iii-config.yaml#L52-L54) (`exec: node .../dist/index.mjs`) rồi gọi `cmd.exe /c node ...` **không gắn cờ `CREATE_NO_WINDOW`**.
- Theo cơ chế Win32, khi một tiến trình không có console (`iii.exe`) mở một tiến trình console (`cmd.exe` / `node.exe`) mà không gắn cờ ẩn, **Windows bắt buộc mở một cửa sổ đen mới hiện thẳng ra màn hình**.
- Khi bạn khó chịu và đóng / nhấn `Ctrl+C` cửa sổ đen đó (bằng chứng trong [shared-daemon-stderr.log](file:///mnt/c/Users/LEGION/.agentmemory/shared-daemon-stderr.log) có hàng loạt `^C^C^C`), **chỉ có `node` worker chết**, còn `iii.exe` vẫn sống ẩn giữ cổng `3111` và trả `404` cho Codex & Cursor! *(Đây cũng chính là nguyên nhân gốc của sự cố "iii giữ cổng nhưng worker thoát" từng ghi chưa rõ nguyên nhân ngày 26/11 trong [agentmemory/README.md](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/README.md#L48-L51).)*
- Ngoài ra, [shared-daemon-stdout.log](file:///mnt/c/Users/LEGION/.agentmemory/shared-daemon-stdout.log) đã phình lên **18,6 MB (280.587 dòng)** do chưa giới hạn xoay vòng log.

**Cách khắc phục triệt để 100% không bao giờ bật cửa sổ:**
Bỏ khối `iii-exec` khỏi [iii-config.yaml](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/iii-config.yaml) và để chính [start-daemon.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/start-daemon.mjs) gọi trực tiếp **cả `iii.exe` lẫn `node.exe .../dist/index.mjs`** bằng `spawn(..., { detached: true, windowsHide: true, stdio: ['ignore', out, err] })` (lưu kèm `worker.pid` cho `stop-daemon.ps1` và `inspect-runtime.ps1`). Khi đó cả 2 tiến trình đều mang cờ `CREATE_NO_WINDOW`, không qua `cmd.exe`, không bao giờ bật cửa sổ đen và cũng hết cảnh đóng nhầm làm mồ côi `iii.exe`.

---

### 2. Bảng kiểm trạng thái MCP trên cả 3 client

| Client | MCP đang bật | Tình trạng kết nối & điểm chưa tối ưu |
| :--- | :--- | :--- |
| **Codex (Windows)** ([config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml)) | **7 MCP thủ công:** `chrome-devtools`, `codegraph`, `context7`, `cua-driver`, `node_repl`, `playwright`, `stitch-google` + `agentmemory` (plugin) | **Ổn nhất trong 3 client**, toàn bộ binary local đều tồn tại (`cua-driver 0.73.7`, `chrome-devtools 1.16.0`, `DeferredPlaywright.exe`, `codegraph.ps1`).<br>⚠️ **2 điểm lệch:** (1) `agentmemory` đang lệch **3 tầng phiên bản** (plugin Codex đã tự nâng lên `0.9.40`, daemon ghim `0.9.21`, bridge vendored `0.9.33`) và 6 hook đang fail khi daemon mất worker; (2) `stitch-google` chưa dùng lần nào trong 17 chat T12. |
| **Cursor (Windows)** ([mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json)) | **7 MCP bật** (16 đã tắt): `agentmemory`, `chrome-devtools`, `codegraph`, `codex-apps`, `cua-driver`, `github`, `railway` | **Khá gọn**, binary đều tồn tại.<br>⚠️ **3 điểm chưa tối ưu:** (1) `agentmemory` đang lỗi `unavailable` do daemon mồ côi; (2) thiếu `context7` trực tiếp (phải đi vòng qua bridge `codex-apps`, trong khi `https://mcp.context7.com/mcp` là HTTP nhẹ, 0 tiến trình local); (3) `github` chạy qua `npx -y @modelcontextprotocol/server-github` nên khởi động chậm hơn so với bản cục bộ hoặc `gh` CLI. |
| **Antigravity (WSL)** (`/home/legion/.gemini/config/`) | **Global [mcp_config.json](file:///home/legion/.gemini/config/mcp_config.json): 0 byte.**<br>**6 MCP từ plugin:** `canva`, `clerk`, `cloudflare`, `context7`, `gemini-api-docs`, `railway` | **Mạnh ở MCP cloud, yếu/hở ở MCP local:**<br>⚠️ (1) `chrome-devtools-plugin` (1.14.0) trong WSL chỉ có **skill**, **không có file `mcp_config.json`** → Antigravity WSL thực chất đang không có Chrome DevTools MCP.<br>⚠️ (2) Chưa nối được `agentmemory` Windows: WSL đang chạy mạng **NAT (`172.18.96.1`)** nên `curl http://127.0.0.1:3111` từ WSL trả `Connection refused` (không thấy cổng `127.0.0.1` của Windows trừ khi bật `networkingMode=mirrored` hoặc gọi cầu stdio qua `node.exe` Windows).<br>⚠️ (3) Chưa có `codegraph` MCP trong WSL. |
| **Antigravity (Windows)** ([mcp_config.json](file:///mnt/c/Users/LEGION/.gemini/config/mcp_config.json)) | **2 MCP:** `agentmemory`, `codegraph` | **Cả 2 đều đang cấu hình HỎNG:**<br>❌ `agentmemory` gọi `npx -y @agentmemory/mcp` với `"AGENTMEMORY_SECRET": ""` (**rỗng secret → lỗi 401**), không dùng adapter chuẩn `.agent-tooling/agentmemory/mcp.mjs`.<br>❌ `codegraph` gán cứng `--path D:\work\Business_manager` — thư mục này **không còn tồn tại**. |

---

### 3. Đề xuất xử lý gọn (nếu bạn muốn mình triển khai ngay)

1. **Sửa dứt điểm `AgentMemory` chạy ngầm 100% không bật cửa sổ đen:** Tách `iii-exec` khỏi `iii-config.yaml`, để `start-daemon.mjs` tự spawn cả `iii.exe` và `node` worker với `windowsHide: true`, thêm giới hạn xoay vòng log (`shared-daemon-stdout.log`), khởi động lại sạch daemon đang mồ côi (`PID 30788`) và kiểm chứng `health.mjs` trả HTTP 200.
2. **Sửa 2 MCP hỏng ở Antigravity Windows:** Đổi `agentmemory` sang adapter chuẩn `.agent-tooling/agentmemory/mcp.mjs` và bỏ `--path D:\work\Business_manager` hỏng ở `codegraph`.
3. **Tối ưu kết nối cho Cursor & Codex:** Thêm `context7` (HTTP) vào Cursor `mcp.json`; kiểm tra tắt `stitch-google` trên Codex nếu bạn không dùng Google Stitch; đồng bộ kiểm tra khả năng tương thích giữa bridge `0.9.40` (Codex) với daemon.
4. **Quyết định riêng cho Antigravity WSL (cần bạn chốt 1 điểm):** Bạn có muốn nối `AgentMemory` (qua cầu `node.exe` Windows) và/hoặc `chrome-devtools` MCP cho Antigravity WSL luôn không, hay chỉ cần giữ gọn 6 MCP cloud hiện tại trên WSL?

Bạn cho biết muốn làm **trọn bộ các mục 1–3 (và chọn phương án cho mục 4)** để mình lên kế hoạch triển khai và nghiệm thu luôn nhé.

---

## Lượt 5 — User (2026-12-24 00:28:54 UTC)

hãy thực hiện cả 4 mục

### Phản hồi Antigravity (1/2)

Đang chạy `verify-ecosystem.mjs` (đã thêm kiểm tra `mcp-hygiene`) để xác nhận toàn bộ 11/11 mục đều PASS trước khi chốt kết quả cuối cùng.

### Phản hồi Antigravity (2/2)

Đã hoàn thành trọn bộ **cả 4 mục** và kiểm chứng thực tế trên cả Windows lẫn WSL:

- **[verify-ecosystem.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/verify-ecosystem.mjs):** **11/11 PASS** (`OVERALL: PASS`, đã thêm check `mcp-hygiene`).
- **AgentMemory Windows:** đã hết bật cửa sổ đen (`iiiMainWindowHandle = 0`, `workerMainWindowHandle = 0`, **`childCmdOrConhost = 0`**), `health.mjs` trả **HTTP 200 / `healthy`**.
- **Test stdio JSON-RPC trực tiếp từ WSL:** cả 3/3 bridge đều trả đủ tool (`agentmemory 0.9.33`: **8 tool**, `agentmemory 0.9.40` của Codex: **8 tool**, `chrome-devtools` headless: **37 tool**).
- **Backup đầy đủ:** 7 file cấu hình trước khi sửa lưu tại `backups/2026-12-24-mcp-overhaul/` (kèm `manifest.json` SHA-256).

---

### Kết quả chi tiết theo từng mục

1. **Mục 1 — Sửa dứt điểm cửa sổ đen `AgentMemory` & xoay vòng log:**
   - Gỡ khối `iii-exec` khỏi [iii-config.yaml](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/iii-config.yaml) (nguyên nhân khiến `iii.exe` tự gọi `cmd.exe` không có cờ ẩn).
   - Cập nhật [start-daemon.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/start-daemon.mjs) tự chờ cổng `49134` rồi spawn trực tiếp **`node.exe .../dist/index.mjs`** với `windowsHide: true`, ghi `worker.pid` và tự xoay vòng log khi vượt **2 MB** (`shared-daemon-stdout.log` giảm từ **18,6 MB → 48 KB**, bản cũ giữ ở `.1`).
   - Cập nhật [stop-daemon.ps1](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/stop-daemon.ps1) dừng an toàn cả worker trực tiếp lẫn nhánh legacy.
   - Tự dọn `iii.exe` mồ côi cũ (`PID 30788`), khởi động lại sạch (`iii.exe PID 27524`, `node.exe PID 12264`), và chạy lần 2 trả đúng `{"status":"already-running","port":3111,"ownedRuntime":true}`.

2. **Mục 2 — Sửa 2 MCP hỏng ở Antigravity Windows:**
   - Cập nhật [mcp_config.json (Win)](file:///mnt/c/Users/LEGION/.gemini/config/mcp_config.json): đổi `agentmemory` sang adapter chuẩn `C:\Users\LEGION\.agent-tooling\agentmemory\mcp.mjs` (hết lỗi secret rỗng 401) và gỡ cờ chết `--path D:\work\Business_manager` khỏi `codegraph`.

3. **Mục 3 — Tối ưu MCP cho Cursor & Codex + kiểm tương thích `0.9.40`:**
   - **Cursor** ([mcp.json](file:///mnt/c/Users/LEGION/.cursor/mcp.json)): thêm `context7` (Streamable HTTP `https://mcp.context7.com/mcp`, 0 tiến trình local) → **8 bật / 16 tắt**.
   - **Codex** ([config.toml](file:///mnt/c/Users/LEGION/.codex/config.toml)): tắt mềm `stitch-google` (`enabled = false`, giữ nguyên URL & header để dễ bật lại) → **6 MCP thủ công bật** + plugin `agentmemory`.
   - **Tương thích `agentmemory`:** xác minh bridge `0.9.40` của plugin Codex nói chuyện bình thường với daemon `0.9.21` (trả đủ **8 tool** qua JSON-RPC).

4. **Mục 4 — Nối `agentmemory` & `chrome-devtools` cho Antigravity WSL:**
   - Ghi [mcp_config.json (WSL)](file:///home/legion/.gemini/config/mcp_config.json) dùng cầu `/mnt/c/Program Files/nodejs/node.exe` trỏ sang `agentmemory/mcp.mjs` (**8 tool**) và `chrome-devtools-mcp.js --headless --isolated` (**37 tool**). Không mở thêm cửa sổ Windows nào khi chạy.

---

### Tài liệu đã cập nhật & lưu ý nạp lại
- Báo cáo chi tiết: [mcp-overhaul-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/mcp-overhaul-2026-12-24.md)
- Đã cập nhật [agentmemory/README.md](file:///mnt/c/Users/LEGION/.agent-tooling/agentmemory/README.md) và [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md).
- **Để áp dụng hoàn toàn:** mở **chat/phiên mới** (hoặc reload MCP Servers) trong Antigravity WSL, Antigravity Windows, Cursor và Codex.

---

## Lượt 6 — User (2026-12-24 00:33:26 UTC)

Hãy giúp tôi hoàn thành 100% tiến trình của 5 đề xuất của bạn

### Phản hồi Antigravity (1/3)

Đang hoàn tất `inventory.mjs` (kỳ vọng `issues: 0`), `verify-ecosystem.mjs` (với ngân sách WSL đã hạ xuống dưới mức cắt) và kiểm tra chi tiết output `codex debug prompt-input`. Ngay khi xong sẽ viết báo cáo tổng kết `build-partner-100pct-2026-12-24.md` và chốt trạng thái 100%.

### Phản hồi Antigravity (2/3)

Đã xác nhận mức 3 trên **Codex Windows** (`codex.cmd debug prompt-input`): toàn bộ `AGENTS.md` mới (`Kỷ luật Workspace`), 5 macro, `diagnose`, `verify-app-flow`, `compare-skill-runs`, `optimize-with-baseline`, `code-review`, và `handoff-checkpoint` đều trả **`true`** (`227` tham chiếu `SKILL.md`). Đang chờ `task-365` (`inventory.mjs` + `verify-ecosystem.mjs`) hoàn tất để ghi báo cáo cuối.

### Phản hồi Antigravity (3/3)

Đã hoàn tất **100% cả 5 đề xuất từ `build-partner`** — toàn bộ các bộ kiểm chứng tự động đều xanh sạch, **0 lỗi, 0 cảnh báo drift, 0 `inventory` issues**:

- **[verify-ecosystem.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/verify-ecosystem.mjs):** **11/11 PASS** (`OVERALL: PASS`)
- **[verify-kali.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/verify-kali.mjs) `--audit-latest`:** **5/5 PASS** (`25 file test, pass=127, fail=0`, `behavior-dry-run 5/5`, `scorecard 57.8/100`, **`docs-script-drift PASS`**, `log-audit PASS`)
- **`inventory.mjs` (6 root):** `manifests` **420 → 114**, `duplicateGroups` **122 → 1**, `metadataChars` **138.465 → 27.625 (-80%)**, **`issues: 16 → 0`**

---

### Chi tiết hoàn thành từng đề xuất

1. **Đề xuất 1 — Chống quên ghi `README.md` & script ở `kali-ai` (100%):**
   - Đã thêm cờ `[switch]$Verify` vào [reload-kali-services.ps1](file:///mnt/e/Work/Local/Projects/kali-ai/reload-kali-services.ps1) và cập nhật [kali-ai/README.md](file:///mnt/e/Work/Local/Projects/kali-ai/README.md) hướng dẫn dùng `AGENTS.md`, `verify-kali.mjs`, `batch-eval-runner.mjs` và `.agent-handoff.md`.
   - Cảnh báo `docs-script-drift` đã chuyển từ `WARN` → **`PASS`**.

2. **Đề xuất 2 — Skill `handoff-checkpoint` xuyên 3 client (100%):**
   - Thêm validator [validate-handoff.mjs](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/scripts/validate-handoff.mjs) + bộ test [validate-handoff.test.mjs](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/scripts/validate-handoff.test.mjs) (**3/3 PASS**: đủ mục, báo thiếu mục, chặn rò secret).
   - Cập nhật [handoff-checkpoint/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md) và tạo + kiểm chứng checkpoint thật đầu tiên tại [kali-ai/.agent-handoff.md](file:///mnt/e/Work/Local/Projects/kali-ai/.agent-handoff.md) (**PASS**, 21 dòng).

3. **Đề xuất 3 — Lắp ghép Antigravity WSL & hết cắt budget (100%):**
   - Tắt mềm 3 plugin nặng có **0 lần dùng trong 36 chat WSL** (`canva`, `cloudflare`, `gemini-api`).
   - Ngân sách `ag-wsl-budget` giảm xuống **`sharedSkills=47, enabledPluginSkills=36, estTokens≈8183/20000`** (an toàn rất xa trần 20.000 token → **hết cắt mô tả skill**). Đã nối `agentmemory` (8 tool) & `chrome-devtools` (37 tool).

4. **Đề xuất 4 — Dọn nợ cấu hình Cursor/Codex & nghiệm thu mức 3 (100%):**
   - Gỡ an toàn **8 junction `agentmemory/0.9.33` chết** trong `.cursor/skills/` bằng `[System.IO.Directory]::Delete($p, $false)` (log đầy đủ tại `backups/2026-12-24-proposal-closure/removed-junctions.json`), cập nhật [_JUNCTION-WARNING.md](file:///mnt/c/Users/LEGION/.cursor/skills/_JUNCTION-WARNING.md) → `inventory.mjs` **`issues: 0`**.
   - **Nghiệm thu mức 3 Codex Windows (`codex.cmd debug prompt-input`):** xác nhận **`true`** cho cả `Kỷ luật Workspace`, `!loi` macros, `diagnose`, `verify-app-flow`, `compare-skill-runs`, `optimize-with-baseline`, `code-review`, và `handoff-checkpoint` (`227` tham chiếu `SKILL.md`).
   - **Smoke test hook `session-start.mjs` (`0.9.40`):** trả `exitCode: 0`, `stderrLen: 0`. *(Giữ nguyên `sandbox_mode` của Codex để không tự thay đổi quyền của bạn.)*

5. **Đề xuất 5 — Headless Batch Lab Runner cho `kali-ai` (100%):**
   - Tạo [batch-eval-runner.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/batch-eval-runner.mjs), mẫu [batch-labs.example.json](file:///mnt/e/Work/Local/Projects/kali-ai/batch-labs.example.json) và test [batch-eval-runner.test.mjs](file:///mnt/e/Work/Local/Projects/kali-ai/tests/batch-eval-runner.test.mjs).
   - Chạy `--dry-run` qua 2 mock server loopback: **Clean Passed 1/2**, xuất đúng bảng **Failure Taxonomy** (`duplicate_probe_loop`, `http_504_streak`, `raw_control_token_leak`, `solved_signal_missing`).

---

### Báo cáo & lưu ý cuối
- Báo cáo đầy đủ: [build-partner-100pct-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/build-partner-100pct-2026-12-24.md) và [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md).
- **Giới hạn ngoài máy:** Chưa chạy batch live với GPU/`:8092` thật (đã nghiệm thu bằng mock loopback + unit/integration test); Cursor CLI vẫn cần đăng nhập lại khi dùng headless; mở **chat mới** ở các client để nạp trọn ngân sách `~8.183/20.000 token` và MCP mới.

---
