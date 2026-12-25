# So sánh Subagent và Modular Prompting & Áp dụng Hybrid-Seq / Thin Rules

| Trường | Giá trị |
|---|---|
| Client | Antigravity |
| Conversation ID | `69db52e3-b708-4297-a373-cc1c35393590` |
| Ngày | 2026-12-24 |
| Thời gian | 2026-12-24 00:42:35 UTC → 2026-12-24 01:38:01 UTC |
| Số lượt User | 9 |
| Số phản hồi chính | 10 |
| Tổng bước tool call | 263 |
| Models | `gemini-4-neon-high`, `gemini-helium-medium`, `gemini-4-neon-xhigh` |
| Tokens (input / cache read / output) | 2,655,368 / 14,858,955 / 199,682 |
| Nguồn | `/home/legion/.gemini/antigravity/brain/69db52e3-b708-4297-a373-cc1c35393590/.system_generated/logs/transcript_full.jsonl` |

---

## Lượt 1 — User (2026-12-24 00:42:35 UTC)

process được phân ra từng folder cho từng mục nhỏ nhất (có thể là chỉ có 2 file nhỏ trong từng folder), để AI tự chắt lọc skill khi làm từng module. Ví dụ làm module A -> lọc RAG A -> lưu context windows -> viết vào changelog và những điểm ghi nhớ -> hoàn thành module A -> xóa toàn bộ context windows -> tiếp tục với module B. Sau khi hoàn thành toàn bộ module thì agent chỉ cần đọc lại rule của toàn bộ trang web, changelog, fix bug là xong. Liệu dùng subagent hay phương pháp này sẽ hiệu quả hơn. Chỉ áp dụng cho các agent coding hay cho cả chatbot? Để trả lời câu hỏi của tôi thì bạn cần tạo kiểm chứng để chứng minh luận điểm của bạn

### Phản hồi Antigravity

*(Chỉ có tool calls, không có phản hồi văn bản cuối ở lượt này.)*

---

## Lượt 2 — User (2026-12-24 00:42:55 UTC)

process được phân ra từng folder cho từng mục nhỏ nhất (có thể là chỉ có 2 file nhỏ trong từng folder), để AI tự chắt lọc skill khi làm từng module. Ví dụ làm module A -> lọc RAG A -> lưu context windows -> viết vào changelog và những điểm ghi nhớ -> hoàn thành module A -> xóa toàn bộ context windows -> tiếp tục với module B. Sau khi hoàn thành toàn bộ module thì agent chỉ cần đọc lại rule của toàn bộ trang web, changelog, fix bug là xong. Liệu dùng subagent hay phương pháp này sẽ hiệu quả hơn? Để trả lời câu hỏi của tôi thì bạn cần tạo kiểm chứng để chứng minh luận điểm của bạn

### Phản hồi Antigravity

*(Chỉ có tool calls, không có phản hồi văn bản cuối ở lượt này.)*

---

## Lượt 3 — User (2026-12-24 00:45:50 UTC)

tiếp tục

### Phản hồi Antigravity

**Kết luận ngắn gọn:**
Cả hai cực đoan đều có điểm gãy. **Phương pháp của bạn (tuần tự + xóa context sau mỗi module) tốt hơn hẳn `Subagent` tự do không có contract**, và rẻ hơn ở quy mô nhỏ–vừa (N ≤ 32 module). Tuy nhiên, việc **chia quá vụn 2 file/folder** và **chỉ dựa vào changelog nén gọn + pha cuối đọc rule để fix bug** tạo ra 3 điểm gãy đo được: tỷ lệ phụ thuộc chéo tăng vọt (`80.0%` so với `28.6%`), RAG cục bộ mù truy vấn liên-module (`36.1%` Recall@3), và `5/6` lỗi tích hợp là lỗi im lặng mà `CHANGELOG_COMPACT` chỉ đủ thông tin bắt `1/6`.

**Cách hiệu quả nhất** là lai ghép: **gom module theo độ gắn kết (4–8 file/folder) + khóa `contracts` cứng trước khi code**; dùng `Seq-Reset` khi làm tuần tự dự án nhỏ/vừa, và chuyển sang `Subagent (Contract-First + DAG)` khi dự án lớn cần chạy song song để giảm mạnh số vòng chờ (tại N=64: `19` vòng so với `65` vòng).

---

### Bằng chứng từ bộ kiểm chứng thực tế

Mình đã dựng dự án web mẫu **Mini Storefront & Cart Checkout** bằng Node.js v24 thuần (không dependency ngoài) dưới 2 bố cục có cùng 100% chức năng (`12/12` test pass) tại `/home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark`:
- Báo cáo đầy đủ: [summary.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/summary.md) và [report.json](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/report.json)
- Runner & hướng dẫn: [run-all.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/run-all.mjs), [README.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/README.md)
- Bộ test chung: [webapp.test.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/tests/webapp.test.mjs)

#### 1. Đo trực tiếp mã nguồn, đồ thị phụ thuộc & BM25 Scoped RAG ([exp1-codebase-metrics.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/experiments/exp1-codebase-metrics.mjs))

- **Tỷ lệ cạnh cắt ngang folder (static `import`):**
  - `webapp-micro` (8 folder × 2 file): `8/10` cạnh cắt ngang (**80.0%**).
  - `webapp-cohesive` (3 folder gắn kết): `2/7` cạnh cắt ngang (**28.6%**).
- **Scoped RAG bằng thuật toán BM25 thật (12 truy vấn: 6 nội-module + 6 liên-module):**

| Chế độ retrieval | Overall Recall@3 | Overall Precision@3 | Cross Recall@3 | Cross Precision@3 |
|---|---:|---:|---:|---:|
| Micro-folder local RAG | 68.1% | 44.4% | **36.1%** | 33.3% |
| Cohesive-module local RAG | 83.3% | 44.4% | **66.7%** | 50.0% |
| Contract + deps augmented RAG | **83.3%** | **58.3%** | **66.7%** | **61.1%** |

#### 2. Thực thi Fault Injection với 6 lỗi tích hợp chéo ([exp2-fault-injection.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/experiments/exp2-fault-injection.mjs))

6 lỗi điển hình (`F1_UNIT_MISMATCH`, `F2_SCHEMA_DRIFT`, `F3_EVENT_MISMATCH`, `F4_CROSS_CUTTING_TAX_ORDER`, `F5_CSS_ZINDEX_DOM_COLLISION`, `F6_RAG_LOCAL_BLINDNESS`) được chạy thật qua unit test cục bộ, integration test toàn app và `contracts/contracts.mjs`:
- Unit test cục bộ PASS: **6/6** (mỗi module tự nhìn vào mình đều tưởng đúng).
- Integration test toàn app FAIL: **6/6**.
- Lỗi im lặng (không crash runtime): **5/6**.
- Đủ thông tin phát hiện từ `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY_NOTES`: **1/6** (tỷ lệ mù **83.3%**).
- Đủ thông tin phát hiện từ `GLOBAL_RULES + CHANGELOG_DETAILED`: **6/6**.
- Bị chặn ngay lập tức bởi `contracts/contracts.mjs`: **6/6**.

#### 3. So sánh quy mô N & độ mịn folder ([exp3-scale-and-granularity.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/experiments/exp3-scale-and-granularity.mjs))

Dùng chính hằng số token thực đo từ Exp1 (`GLOBAL_RULES` 698t, `contracts` 1316t, 1 file code ~249t, `rag-skill` ~128t, compact log ~71t/module, detailed log ~187t/module) và tỷ lệ mù từ Exp2:

| N modules | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) | Rounds Seq vs DAG |
|---:|---:|---:|---:|---:|---:|---|
| 8 | 11,926 | **10,892** | 12,176 | 12,618 | 14,694 | 9 vs 5 |
| 16 | 35,051 | **22,142** | 27,004 | 25,041 | 26,791 | 17 vs 7 |
| 32 | 114,974 | **48,460** | 66,716 | 49,888 | 51,003 | 33 vs 11 |
| 64 | 409,434 | 116,364 | 186,350 | 99,580 | **99,429** | 65 vs **19** |

- **Lỗi tích hợp dự kiến tại N=64:** `Subagent (Loose)` cao nhất (**15.84**), `Seq-Reset (Compact)` là **7.92**, `Seq-Reset (Detailed)` là **2.88**, `Subagent (Contract+DAG)` thấp nhất (**1.08**).
- **Khảo sát độ mịn trên cùng 64 file code:** chia **2 files/folder** (32 folder) đẩy overhead gấp **6.65x** lượng code (`50,210` effective tokens, `32` vòng tuần tự), trong khi **8 files/folder** (8 module gắn kết) chỉ còn **1.28x** overhead (`23,316` effective tokens, `8` vòng) mà đỉnh context vẫn thấp hơn (`4,792` so với `4,912` tokens).
- **Độ nhạy (Sensitivity):** Ở giả định cơ sở (cache 80%, orchestrator 180t), điểm cắt mà `Subagent (Contract+DAG)` rẻ hơn `Seq-Reset (Compact)` là **N = 64**. Nếu prompt cache rất cao (90%) và orchestrator nặng (400t), `Seq-Reset` giữ lợi thế chi phí token cả ở N=64 (`94,277` vs `101,744`), còn khi cache 0%, điểm cắt xuống **N = 32**.

---

### Giới hạn & đề xuất tiếp theo

- **Giới hạn:** Exp1 và Exp2 là đo trực tiếp và chạy test thật trên mã nguồn mẫu. Exp3 là mô hình toán học hiệu chuẩn từ số liệu Exp1–Exp2 (chưa chạy live multi-LLM subagent runs để tránh tự ý gọi subagent tốn token khi bạn chưa xác nhận).
- Nếu bạn muốn kiểm chứng thêm bằng **A/B live run với subagent thật** trên chính repo mẫu này, hãy xác nhận số nhánh để mình chạy tiếp.
- Bạn có thể mở thư mục `/home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark` làm workspace đang hoạt động để tự chỉnh tham số và chạy lại bằng `node --test tests/webapp.test.mjs && node run-all.mjs`.

---

## Lượt 4 — User (2026-12-24 00:52:29 UTC)

hãy test phương phép lai ghép (gom module theo độ gắn kết (4–8 file/folder) + khóa contracts cứng trước khi code; dùng Seq-Reset khi làm tuần tự dự án nhỏ/vừa, và chuyển sang Subagent (Contract-First + DAG) khi dự án lớn cần chạy song song để giảm mạnh số vòng chờ (tại N=64: 19 vòng so với 65 vòng)) và đưa ra kết luận ngắn gọn là có nên apply cho 3 agent của hệ thống agentic coding của tôi không?

### Phản hồi Antigravity

**Kết luận ngắn gọn:** **CÓ — rất nên áp dụng cho hệ thống 3 agent của bạn**, nhưng **bắt buộc kèm điều kiện định tuyến theo độ ổn định của spec/contract và quy mô module**. Phương pháp lai ghép thắng toàn diện so với chia micro-folder `2 file/folder` cũ (tại `F = 128` file: giảm token gần **2x**, giảm vòng chờ từ `65` xuống `10`, giảm lỗi dự kiến từ `7.92` xuống `0.44`). Ngược lại, **không được bật chạy song song 3 agent** khi dự án nhỏ (`≤ 32` file / `≤ 6` module gắn kết) hoặc khi spec đang biến động mạnh (`churn ≥ 15–30%`).

---

### Kết quả kiểm chứng thực tế (`18/18` tests pass)

Mình đã tạo bản thứ 3 [webapp-hybrid](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/webapp-hybrid/app.mjs) (3 module gắn kết × 4 file code + `contracts/contracts.mjs` khóa cứng trước) và thêm [exp4-hybrid-3agent-test.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/experiments/exp4-hybrid-3agent-test.mjs). Báo cáo đầy đủ: [hybrid-3agent-summary.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/hybrid-3agent-summary.md).

#### 1. Đo trực tiếp mã nguồn & Fault Injection (Exp4A & Exp4B)
| Chỉ số | `webapp-micro` (2 file/folder) | `webapp-hybrid` (4 file/folder + contracts) |
|---|---:|---:|
| Overall Recall@3 (BM25) | 68.1% | **95.8%** |
| Cross Recall@3 (BM25) | 36.1% | **91.7%** |
| Cross Precision@3 (BM25) | 33.3% | **66.7%** |
| Lỗi bị chặn bởi `contracts.mjs` | 6/6 (chỉ khi có contract) | **6/6** |
| Lỗi triệt tiêu cấu trúc (cùng module) | 0/6 | **3/6** (`F4`, `F5`, `F6`) |

#### 2. Benchmark công bằng theo cùng số file code (Exp4C — 6 file/module gắn kết)
| Files | Modules | Micro Seq Compact (tok / rounds / def) | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) |
|---:|---:|---|---|---|---|
| 16 | 3 | 10,892 / 9 / 0.99 | **9,371 / 4 / 0.06** | 10,455 / 5 / 0.07 | 10,239 / 5 / 0.07 |
| 32 | 6 | 22,142 / 17 / 1.98 | **16,846** / 7 / 0.10 | 18,238 / 6 / 0.11 | 17,806 / 6 / 0.11 |
| 64 | 11 | 48,460 / 33 / 3.96 | **29,802** / 12 / 0.20 | 31,345 / 8 / 0.22 | 30,553 / **8** / 0.22 |
| 128 | 22 | 116,364 / 65 / 7.92 | 59,995 / 23 / 0.40 | 60,112 / 14 / 0.44 | **58,528 / 10** / 0.44 |
| 256 | 43 | 313,245 / 129 / 15.84 | 124,309 / 44 / 0.78 | 115,031 / 25 / 0.86 | **111,935 / 17** / 0.86 |

#### 3. Stress Test điểm gãy tại `F = 128` file (Exp4D)
- **Contract Churn (đổi spec giữa chừng):**
  - Ở `churn = 0%`, `3A 3W` rẻ nhất (`58,528` tok, `10` vòng) vs `Hybrid Seq` (`59,995` tok, `23` vòng).
  - Nhưng ở `churn = 15%`, `3A 3W` đắt hơn hẳn (`72,622` tok, `0.90` lỗi) so với `Hybrid Seq` (`64,197` tok, `0.52` lỗi).
  - Ở `churn = 50%`, `3A 3W` tốn `107,638` tok (`1.98` lỗi) — đắt hơn `Hybrid Seq` **42.8%** (`75,402` tok, `0.84` lỗi) do phải hủy và chạy lại các worker đang bay.
- **Narrow DAG (các module phụ thuộc nối tiếp nhau):** Nếu độ rộng song song thực tế chỉ bằng `1`, chạy 3 agent chậm hơn `Hybrid Seq` (`24` vs `23` vòng, `0.96x`); từ width `2` đạt `1.64x`, width `3` đạt **`2.30x`**.

---

### Quy tắc ngắn gọn để áp dụng cho 3 agent của bạn

1. **Luôn gom 4–8 file/module** và chạy **1 pha khóa `contracts/` + test contract** trước khi code.
2. **Dự án ≤ 6 module (≤ ~32–36 file) hoặc spec còn hay đổi (`churn ≥ 15%`) hoặc DAG nối tiếp:** chỉ dùng **`Hybrid Seq`** (1 agent làm chính + reset context sau mỗi module, 2 agent còn lại nghỉ hoặc làm review/test độc lập — không code song song).
3. **Dự án > 6 module và contract đã đóng băng:** bật **3 agent song song (`3W`)** theo từng lớp DAG (sau khi đã khóa contract chung) để tăng tốc `1.5x–2.3x` mà chi phí token tương đương hoặc rẻ hơn tuần tự.

---

## Lượt 5 — User (2026-12-24 00:58:08 UTC)

Tôi có 1 thông tin là 3 agent của tôi là chatgpt, anti và cursor. Nên áp dụng phương pháp lai + bắt buộc kèm điều kiện định tuyến theo độ ổn định của spec/contract và quy mô module cho 1 cụm chung: hỏi 1 agent -> giao việc cho các agent khác rồi cùng cộng tác? Hay là chỉ 1 agent hoạt động thôi rồi dùng skill handoff để bàn giao lại?

### Phản hồi Antigravity

**Kết luận ngắn gọn:** Với 3 client rời nhau là **ChatGPT (Codex), Anti (Antigravity) và Cursor**, **mặc định nên chọn mô hình 1 agent chạy chính + [handoff-checkpoint](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md) (`.agent-handoff.md`) để bàn giao**, **không** ép 3 app thành "1 cụm hỏi 1 agent → tự giao việc song song cho 2 app kia". Chỉ chạy song song cả 3 client khi dự án rất lớn và đã tách `git worktree` riêng.

---

### Vì sao "1 cụm 3 client cùng cộng tác" khác với "3 subagent trong Exp4"?

Trong Exp4, 3 worker giả định dùng **chung 1 harness điều phối tự động** (tự cấp workspace riêng, tự gom kết quả, không cần người copy-paste). Còn **ChatGPT (Codex), Anti và Cursor** là 3 app độc lập:

| Tiêu chí | 1 Agent chính + `handoff-checkpoint` (Khuyên dùng mặc định) | Cụm chung: 1 Agent giao việc cho 2 client kia chạy song song |
|---|---|---|
| **Xung đột file / git** | **Không có** (1 writer tại 1 thời điểm). | **Rất cao** nếu mở chung 1 thư mục repo (ghi đè file, nhiễu `git status`, hỏng test của nhau). |
| **Chi phí điều phối (Sync tax)** | **Rất thấp** (chỉ ghi/đọc `.agent-handoff.md` ≤ 60 dòng khi đổi pha hoặc hết quota). | **Cao** — không có orchestrator 2 chiều tự động giữa 3 app (bridge hiện tại cũng chỉ đọc 1 chiều), nên **chính bạn phải làm bưu tá** chuyển prompt/trạng thái. |
| **Song song hóa khi dự án lớn** | Vẫn song song được **bên trong chính 1 client** (dùng subagent nội bộ của client đó, có workspace cô lập sẵn). | Chạy song song thật giữa 3 app chỉ khi tự dựng **3 `git worktree` riêng** + phân lát không chồng file. |
| **Phù hợp với điểm gãy ở Exp4** | An toàn cả khi dự án nhỏ (`≤ 36` file) lẫn khi spec còn đổi (`churn ≥ 15%`). | Dễ phản tác dụng ngay khi contract đổi giữa chừng (phải báo hủy/sửa tay cả 3 cửa sổ). |

---

### Cách áp dụng phương pháp lai gọn nhất cho bộ 3 ChatGPT + Anti + Cursor

1. **Mặc định (80–90% dự án — nhỏ/vừa hoặc spec còn động):**
   - Dùng **1 agent làm chính** theo luồng `Hybrid-Seq`: **khóa `contracts/` + test trước** → code từng **module gắn kết (4–8 file)** → reset context (chat mới) sau mỗi module.
   - Dùng `handoff-checkpoint` (`.agent-handoff.md`) để **đổi client theo thế mạnh hoặc khi chạm quota/pha mới**, ví dụ:
     - **Chốt kiến trúc, `contracts/` và review phản biện:** ChatGPT/Codex hoặc Anti.
     - **Code & refactor nhanh từng module:** Cursor hoặc Codex/Anti.
     - **Nghiệm thu UI/browser hoặc kiểm thử tổng thể:** Anti → ghi `.agent-handoff.md` để bàn giao ngược nếu cần sửa tiếp.
   - Nếu dự án lớn (`> 6` cohesive modules, spec đã đóng băng) và muốn chạy song song: **bật subagent nội bộ trong chính 1 client** thay vì nối dây giữa 3 app.

2. **Ngoại lệ (10–20% ca rất lớn, `> 6` module độc lập, `churn ~ 0%`, muốn gom quota cả 3 client chạy cùng lúc):**
   Chỉ bật chạy song song 3 client khi đủ **4 khóa an toàn**:
   - Đóng băng `contracts/` + contract tests trên `main` trước.
   - Tạo **3 `git worktree` / branch riêng** (mỗi client 1 thư mục, cấm chạm chung working tree).
   - Mỗi client nhận trọn **1–2 cohesive modules độc lập** không chồng file.
   - Chỉ định **đúng 1 client làm Integrator** merge từng branch, chạy full integration test, rồi ghi `.agent-handoff.md` chốt trạng thái.

---

## Lượt 6 — User (2026-12-24 01:00:49 UTC)

Hãy áp dụng Cách áp dụng phương pháp lai gọn nhất cho bộ 3 ChatGPT + Anti + Cursor của bạn vào trong hệ thống và test thử độ hiệu quả của nó

### Phản hồi Antigravity (1/2)

Đang chờ `verify-ecosystem.mjs` hoàn tất nền (do bước kiểm hash `sha256Tree` của backup trên `/mnt/c` trong WSL). Toàn bộ phần triển khai, đồng bộ, `21/21` unit tests và đánh giá `exp5-system-adoption-eval.mjs` (`12/12` kịch bản PASS, E2E Git worktree PASS, `kali-ai/.agent-handoff.md` PASS) đã hoàn tất. Mình sẽ gửi báo cáo tổng kết ngay khi `verify-ecosystem.mjs` trả kết quả.

### Phản hồi Antigravity (2/2)

Đã áp dụng **phương pháp điều phối lai gọn nhất cho bộ 3 Codex + Antigravity + Cursor** trực tiếp vào nguồn lõi của hệ thống, đồng bộ xong cho cả 3 client và kiểm chứng đạt toàn bộ:

- **`verify-ecosystem.mjs`**: **11/11 PASS** (`OVERALL: PASS`, `AGENTS.md=10342B`, `policyHash=true`, `sharedSkills=47`).
- **Unit & Guardrail tests**: **21/21 PASS** (`route-hybrid-workflow.test.mjs`, `validate-handoff.test.mjs`, `managed-rule-block.test.mjs`).
- **Đánh giá độ hiệu quả (`exp5-system-adoption-eval.mjs`)**: **12/12** kịch bản định tuyến đúng, chặn **3/3** cấu hình song song nguy hiểm, E2E Git worktree/handoff 3 client **PASS**, và giữ tương thích ngược **PASS** với checkpoint thật `kali-ai/.agent-handoff.md`.

---

### 1. Những gì đã áp dụng vào hệ thống

- **Nguồn quy tắc & quy trình chung (Single Source of Truth):**
  - [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md): chỉ tăng **+399 bytes** (`9,943 → 10,342 B`, ~**+157 tokens**, mới dùng **43.1%** trần 24,000B). Đã đồng bộ sang [Codex AGENTS.md](file:///mnt/c/Users/LEGION/.codex/AGENTS.md) qua `sync-policy.mjs`; Antigravity Win/WSL include và `cursor-policy-hook.mjs` tự động trỏ cùng nguồn.
  - [workflows.md](file:///mnt/c/Users/LEGION/.agent-tooling/workflows.md): thêm mục **Điều phối lai 3 client (Codex + Antigravity + Cursor)** định nghĩa rõ 3 chế độ (`hybrid-seq` mặc định, `single-client-subagent`, `3-client-parallel-worktree` kèm 4 khóa cứng).
  - Cập nhật [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md) và [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md).
- **Công cụ định tuyến xác định:**
  - [route-hybrid-workflow.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs) + [route-hybrid-workflow.test.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.test.mjs) (10/10 tests pass). Tự quét repo (phát hiện `OVER_FRAGMENTED` khi ≤ 2.5 file/folder, kiểm `contracts/`, đếm `git worktree list`) và chốt chế độ chạy an toàn.
- **Nâng cấp skill bàn giao xuyên 3 client (không thêm skill mới vào pool):**
  - [SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md): thêm dòng tùy chọn `Mode & Contract`.
  - [validate-handoff.mjs](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/scripts/validate-handoff.mjs) + [validate-handoff.test.mjs](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/scripts/validate-handoff.test.mjs) (7/7 tests pass): tự động chặn khi khai `3-client-parallel-worktree` mà thiếu `contract: locked`, thiếu `worktree` riêng hoặc thiếu `integrator`.
- **Backup & rollback riêng:**
  - [manifest.json](file:///mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-hybrid-3client-workflow/manifest.json) và [restore.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-hybrid-3client-workflow/restore.mjs) (`--check` PASS: `9/9` file gốc khớp SHA-256).

---

### 2. Kết quả test độ hiệu quả (`exp5-system-adoption-eval.mjs`)

Báo cáo đầy đủ: [system-adoption-eval.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/system-adoption-eval.md) và bản lưu trong hệ thống [hybrid-3client-adoption-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/hybrid-3client-adoption-2026-12-24.md).

#### A/B trên 12 kịch bản dự án (từ 12 file nhỏ, churn 20–30%, DAG nối tiếp, đến 128–240 file ổn định)
| Chính sách | Tổng tokens | Tổng vòng chờ | Lỗi tích hợp dự kiến | Nguy cơ đè file (race) |
|---|---:|---:|---:|---:|
| Baseline A: Micro Seq-Reset (2 file/folder cũ) | 1,106,433 | 624 | 71.94 | 0 |
| Baseline B: 3 Client luôn song song chung repo | 689,682 | 140 | 17.50 | 5 |
| **Hệ thống mới (`route-hybrid-workflow.mjs`)** | **553,689** | **152** | **5.03** | **0** |

- So với **Micro Seq-Reset**: giảm **50.0% tokens**, **75.6% vòng chờ**, **93.0% lỗi dự kiến**.
- So với **3 Client song song chung repo**: giảm **19.7% tokens**, **71.3% lỗi dự kiến**, triệt tiêu **5 → 0** ca nguy cơ đè file.

#### E2E Dry-Run trên Git repo thật & tương thích ngược
- **Luồng 1 (`hybrid-seq` Codex → Cursor → Antigravity):** ghi/kiểm `.agent-handoff.md` qua `validate-handoff.mjs` đều **PASS**, chạy integration test toàn app **PASS**.
- **Luồng 2 (`3-client-parallel-worktree` safety gate):** khi chỉ có 1 working tree → cả router lẫn validator đều **CHẶN**; sau khi `git worktree add` tạo đủ 3 worktree riêng + khai `contract: locked` + `integrator: antigravity` → router trả `3-client-parallel-worktree` và validator **PASS**.
- **Tương thích ngược:** `kali-ai/.agent-handoff.md` (21 dòng, định dạng cũ) vẫn **PASS**.

---

### 3. Mức bằng chứng & giới hạn còn mở

- **Đã xác minh trên máy:** ghi nguồn + backup SHA-256 + đồng bộ Codex `AGENTS.md` + `sync-shared-guidance.mjs --check` + `cursor-policy-hook.mjs` smoke test + `verify-ecosystem.mjs` (`11/11 PASS`) + `21/21` unit tests + A/B 12 kịch bản + E2E Git worktree dry-run.
- **Chưa chạy được trong sandbox WSL này:** chưa chạy `codex.cmd debug prompt-input` (interop `.cmd`/`.exe` không chạy trong Linux sandbox); hãy mở chat mới trên **Cursor Desktop**, **Codex Windows** và **Antigravity** để cả 3 client nạp phiên bản `AGENTS.md` mới.
- **Cách dùng nhanh từ giờ:** trước khi bắt đầu dự án/module mới, chạy:
  ```bash
  node /mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs --repo <duong-dan-repo>
  ```

---

## Lượt 7 — User (2026-12-24 01:10:39 UTC)

Hệ thống agentic coding hiện tại có nên tối ưu hóa skill lại kiểu: từng process của 1 nhiệm vụ chỉ có duy nhất 1 skill và từng nhiệm vụ sẽ có 1 rule không? Hay nên giữ như hiện tại? Bạn hãy thực nghiệm và đưa ra luận điểm của bản thận dựa trên bằng chứng cụ thể

### Phản hồi Antigravity

**Kết luận ngắn gọn:**
**KHÔNG nên** áp dụng máy móc kiểu **"tách từng bước con (sub-process) = 1 skill riêng"** hay **"tách 10 file rule độc lập cho từng nhiệm vụ"**. Thực nghiệm trên chính dữ liệu thật của máy bạn cho thấy cả hai cực đoan đều làm tệ hơn hẳn:
- Xé vụn **1 bước con = 1 skill** kéo **Top-1 Accuracy từ `100.0%` tụt xuống `58.3%`**, đẩy **collision lên `33.3%`** (tăng gần 8 lần), và tốn gần gấp đôi token nạp body (`9,254` vs `4,983` tok/task).
- Tách **10 file rule độc lập** tốn thêm **+59% token** trong phiên 10 lượt (`78,270` vs `49,213` tok), sửa 1 luật chung phải đụng **10 file**, và mất tính đồng nhất giữa 3 client (**33%** vì chỉ Cursor có `.mdc` auto-attach theo ngữ nghĩa).

**CŨNG KHÔNG nên giữ nguyên 100% hiện tại**, vì kiểm toán thật phát hiện 3 điểm rò rỉ rõ rệt. **Phương án tối ưu nhất** là bản tinh gọn của đúng ý tưởng bạn: **1 canonical skill owner cho mỗi process chính + 1 `AGENTS.md` lõi mỏng + on-demand `rules/<task>.md`**.

---

### Bằng chứng thực đo trên hệ thống thật ([exp6-skill-rule-eval.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/exp6-skill-rule-eval.md))

Script kiểm chứng chỉ đọc dữ liệu thật (không sửa file hệ thống): [exp6-skill-rule-architecture-eval.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/experiments/exp6-skill-rule-architecture-eval.mjs).

#### 1. Ba điểm rò rỉ đo được ngay trên máy bạn hiện tại
- **Trùng trực tiếp giữa shared pool và plugin:** `use-railway` đang tồn tại ở cả **47 shared skills** lẫn plugin `railway` đang bật (`36` plugin skills WSL).
- **Quá tải metadata & body nặng:** `7` skill có `description > 400B` (dẫn đầu là `diagram-design` `1,002B`, `use-railway` `956B`, `agent-browser` `846B`, `planning-with-files` `673B`), và `9` skill có `SKILL.md > 15KB` (`diagram-design` `39KB`, `humanizer` `33.6KB`, `playwright-interactive` `31.7KB`, `use-railway` `28.7KB`, `emil-design-eng` `27.9KB`).
- **Luật đặc thù nhiệm vụ nằm cứng trong rule luôn nạp:** Trong `AGENTS.md` (`10,342 B` / ~`4,478 tokens`), có **`3,381 B` (`32.7%`, 11 dòng)** chỉ dùng cho 1 miền hẹp (ProjectOS, Humanizer, Diagram Design, Cua Driver, GPU desktop Windows, Canva, Python venv, CodeGraph) nhưng đang bị nạp ở **100% lượt chat**.

#### 2. Benchmark định tuyến BM25 thật trên 24 câu prompt (8 nhóm nhiệm vụ)
| Kiến trúc Skill | Số skill | Always-on meta (tok) | Top-1 Acc | Top-3 Recall | Collision (top2≥0.75·top1) | Lượt đọc/task | Body tok/task |
|---|---:|---:|---:|---:|---:|---:|---:|
| Hiện tại (47 shared skills) | 47 | 4,783 | **100.0%** | **100.0%** | 4.2% | 1.60 | 4,983 |
| Cực đoan: 1 bước con = 1 skill | 65 | 3,847 | 58.3% | 66.7% | **33.3%** | 4.00 | 9,254 |
| Cực đoan: 1 nhiệm vụ = 1 mega-skill | 8 | **256** | 66.7% | 83.3% | 4.2% | 1.00 | 4,561 |
| **Đề xuất: 1 canonical owner/process + gọn desc** | **42** | **2,972** (-37.9%) | **100.0%** | **100.0%** | **0.0%** | **1.25** | **2,153** (-56.8%) |

#### 3. So sánh 3 kiến trúc Rule (phiên 10 lượt trên 1 nhiệm vụ)
| Kiến trúc Rule | Always-on (tok/lượt) | On-demand (tok/task) | Tổng 10 lượt (tok) | Fan-out sửa luật chung | Đồng nhất 3 client |
|---|---:|---:|---:|---:|---:|
| Hiện tại: `AGENTS.md` (10.3KB) + `workflows.md` (22.8KB) | 4,478 | 4,433 | 49,213 | 1 file | **100%** |
| Tách rời: 10 file rule độc lập (1 nhiệm vụ = 1 rule) | 7,827 | 2,609 | 78,270 | **10 file** | **33%** |
| **Đề xuất: 1 `AGENTS.md` lõi mỏng + `rules/<task>.md`** | **3,234** (-27.8%) | **580** (-86.9%) | **32,920** (-33.1%) | **1 file** | **100%** |

---

### Điểm mấu chốt bạn nên giữ & tinh chỉnh

1. **Giữ đơn vị skill ở cấp "quy trình gắn kết" (`diagnose`, `tdd`, `handoff-checkpoint`), không xé nhỏ từng bước.** Chỉ gộp các skill trùng vai ở 4 cụm (`design-taste-frontend` ↔ `high-end-visual-design`/`redesign-existing-projects`, `playwright` ↔ `playwright-interactive`, `zoom-out`, và gỡ bản trùng `use-railway`).
2. **Rút gọn 7 `description` > 400B** và **đẩy chi tiết trong 9 `SKILL.md` > 15KB xuống `references/`** để giữ `SKILL.md` mỏng (giảm **37.9%** meta luôn nạp và **56.8%** body tokens mỗi task).
3. **Tách `workflows.md` (22.8KB) + 32.7% phần hẹp của `AGENTS.md` thành `rules/<task>.md` đọc on-demand**, giữ **duy nhất 1 `AGENTS.md` lõi mỏng** (chứa luật bất biến + bảng con trỏ 1 dòng/nhiệm vụ) để tiết kiệm **33.1%** token/phiên mà vẫn đồng nhất **100%** cả 3 client Codex, Cursor, Antigravity.

Bạn có muốn mình áp dụng gói tối ưu có chọn lọc này (gồm backup + rollback + `verify-ecosystem.mjs`) vào `.agent-tooling` và `.agents/skills` không?

---

## Lượt 8 — User (2026-12-24 01:22:00 UTC)

Hãy áp dụng 1 canonical skill owner cho mỗi process chính + 1 AGENTS.md lõi mỏng + on-demand rules/<task>.md (theo bạn cho là tối ưu nhất) cho hệ thống agentic coding. Đồng thời cũng nên xem xét khả năng chọn skill của các agent đối với sự thay đổi này.

### Phản hồi Antigravity (1/3)

Đã hoàn tất gộp 4 skill chồng chéo, rút gọn 5 `description`, tách `AGENTS.md` lõi mỏng (`3,507 B`, giảm **66.1%**) + 5 file `rules/<task>.md`, đồng bộ 3 client và chạy `exp7` đạt **40/40 Top-1 (100%), 0/40 collision, 10/10 rule pointer** (đã bắt và sửa ngay 1 ca hồi quy ở `design-taste-frontend` cho `A3`). Đang chờ `verify-ecosystem.mjs` chạy nền hoàn tất để gửi báo cáo cuối.

### Phản hồi Antigravity (2/3)

Đang kiểm tra chi tiết nguyên nhân `rollback-check` báo FAIL ở bản backup cũ `2026-12-24-ecosystem-overhaul/restore.mjs` (10/11 mục khác của `verify-ecosystem.mjs` đều PASS, `ag-wsl-budget` giảm xuống `7,135/20,000` token). Mình sẽ báo ngay khi lệnh kiểm trả về.

### Phản hồi Antigravity (3/3)

Đã áp dụng xong kiến trúc **1 canonical skill owner cho mỗi process chính + 1 `AGENTS.md` lõi mỏng + 5 file `rules/<task>.md` nạp on-demand**, đồng bộ cả 3 client và kiểm chứng khả năng chọn skill trước vs sau trên **40 prompt thực chiến + 10 kịch bản rule pointer**:

- **`AGENTS.md` (luôn nạp mọi lượt):** `10,342 B` (~`4,478 tok`) → **`3,507 B` (~`1,562 tok`, -66.1%)**.
- **`workflows.md`:** `22,799 B` → **`1,209 B` (-94.7%)**, chi tiết tách vào 5 file `rules/*.md` (trung bình `4,035 B`/file).
- **Shared skill pool:** `47` → **`43` skills** (Antigravity WSL: **`42`**, đã gỡ trùng `use-railway` với plugin `railway`).
- **Tổng `description` metadata:** `13,685 B` (~`4,783 tok`) → **`10,171 B` (~`3,705 tok`, -25.7%)**.
- **`ag-wsl-budget`:** giảm từ `~8,183` xuống **`~7,135/20,000` tokens**.
- **Khả năng chọn skill (`exp7`, sau 1 vòng chỉnh từ khóa `design-taste-frontend`):** **40/40 Top-1 (100%)**, **40/40 Top-3 (100%)**, **0/40 collision (0%)**, **10/10 rule pointer (100%)**.
- **Unit & guardrail tests:** **21/21 PASS**.
- **Backup mới (`restore.mjs --check`):** **PASS** (`18/18` file gốc + `4/4` thư mục skill archive khớp SHA-256).

---

### 1. Những gì đã thay đổi

- **Gộp 4 skill chồng chéo vào canonical owners (bản gốc lưu nguyên vẹn tại `backups/2026-12-24-canonical-skills-thin-rules/archived-skills/`):**
  - `high-end-visual-design` → [high-end-visual.md](file:///mnt/c/Users/LEGION/.agents/skills/design-taste-frontend/references/high-end-visual.md) và `redesign-existing-projects` → [redesign-audit.md](file:///mnt/c/Users/LEGION/.agents/skills/design-taste-frontend/references/redesign-audit.md) dưới [design-taste-frontend](file:///mnt/c/Users/LEGION/.agents/skills/design-taste-frontend/SKILL.md).
  - `playwright-interactive` → [interactive-js-repl.md](file:///mnt/c/Users/LEGION/.agents/skills/playwright/references/interactive-js-repl.md) dưới [playwright](file:///mnt/c/Users/LEGION/.agents/skills/playwright/SKILL.md).
  - `zoom-out` → mục *Zoom-out mode* trong [improve-codebase-architecture](file:///mnt/c/Users/LEGION/.agents/skills/improve-codebase-architecture/SKILL.md).
- **Rút gọn 5 `description` dài:** `diagram-design`, `agent-browser`, `planning-with-files`, `use-railway`, `winui-app` (giữ nguyên khối `hooks:` của `design-taste-frontend` và `planning-with-files`; bỏ câu cướp trigger quá rộng ở `agent-browser` và `use-railway`).
- **Khử trùng `use-railway` riêng ở Antigravity WSL:** thêm `"exclude": ["use-railway"]` trong [skills.json](file:///home/legion/.gemini/config/skills.json) (Codex, Cursor và Antigravity Windows vẫn giữ `use-railway` vì không có plugin `railway`).
- **`AGENTS.md` lõi mỏng + 5 file `rules/<task>.md`:**
  - [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) (`3,507 B`), [workflows.md](file:///mnt/c/Users/LEGION/.agent-tooling/workflows.md) (`1,209 B`).
  - [hybrid-3client-and-handoff.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/hybrid-3client-and-handoff.md), [coding-and-python.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/coding-and-python.md), [evidence-and-reports.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/evidence-and-reports.md), [windows-and-desktop.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/windows-and-desktop.md), [agent-environment.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/agent-environment.md).
- **Đồng bộ & verifier:** đã chạy `sync-policy.mjs` (cập nhật [Codex AGENTS.md](file:///mnt/c/Users/LEGION/.codex/AGENTS.md)), `sync-shared-guidance.mjs` (cập nhật [shared-skills.md](file:///mnt/c/Users/LEGION/.agent-tooling/shared-skills.md)), và cập nhật [verify-ecosystem.mjs](file:///mnt/c/Users/LEGION/.agent-tooling/tools/verify-ecosystem.mjs) tôn trọng `exclude` + kiểm tra link `rules/*.md`.

---

### 2. Đánh giá khả năng chọn skill của 3 agent sau thay đổi ([exp7-skill-selection-eval.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/exp7-skill-selection-eval.md))

| Chỉ số | Trước (47 skills) | Lần chạy `exp7` đầu | Sau tinh chỉnh `desc` (43 skills) |
|---|---:|---:|---:|
| Top-1 Accuracy (40 prompt) | 40/40 (100%) | 39/40 (97.5%) | **40/40 (100%)** |
| Top-3 Recall | 40/40 (100%) | 40/40 (100%) | **40/40 (100%)** |
| Collision (top2 ≥ 0.75·top1) | 0/40 (0%) | 1/40 (2.5%) | **0/40 (0%)** |
| False-positive traps (Top-1/Top-2) | 1/8 | 1/8 | **1/8** |
| Rule pointer routing (10 kịch bản) | — | 10/10 (100%) | **10/10 (100%)** |

- **Bài học thực nghiệm đã bắt & sửa ngay:** Ở lượt chạy `exp7` đầu tiên, câu `A3` (*"upgrade existing app UI to premium quality audit typography layout colors"*) bị trượt sang `verify-app-flow` (`6.42` vs `5.41`) do `description` mới của `design-taste-frontend` thiếu từ khóa `app UI`, `typography`, `layout`, `premium`. Bổ sung lại 4 từ này lập tức đưa **Top-1 lên 40/40 và Collision về 0/40**.
- **Lưu ý thực tế cho 3 agent:**
  - Nếu bạn từng có thói quen gọi tay tên skill cũ (`high-end-visual-design`, `redesign-existing-projects`, `playwright-interactive`, `zoom-out`), chuyển sang 3 canonical owner tương ứng (`design-taste-frontend`, `playwright`, `improve-codebase-architecture`).
  - Hiệu quả của `AGENTS.md` lõi mỏng + `rules/*.md` phụ thuộc vào việc model đọc đúng 1 file `rules/<task>.md` ở lượt đầu khi gặp nhánh tương ứng (con trỏ đã được kiểm **10/10** trong `exp7`).

---

### 3. Trạng thái `verify-ecosystem.mjs` & ghi chú trung thực

- **10/11 mục PASS:** `skill-pool` (`portable=37, codex=15, cursor=9, dups=0, bad=0, warnings=0`), `ag-wsl-budget` (**`7,135/20,000`**), `policy-sync` (`AGENTS.md=3,507B, policyHash=true, sharedSkills=43`), `ref-integrity`, `ag-wsl`, `ag-win`, `codex-config`, `cursor-config`, `project-agents-md`, `mcp-hygiene`.
- **1/11 mục báo FAIL ở backup CŨ (`rollback-check`):** chỉ do `backups/2026-12-24-ecosystem-overhaul/archived-skills/cursor/diagram-design` là một symlink `-> /mnt/c/Users/LEGION/.agents/skills/diagram-design` (từ đợt đại tu trước). Khi ta rút gọn `description` của `diagram-design/SKILL.md`, hash của thư mục đích thay đổi nên backup cũ báo `HASH_MISMATCH_SKILL`. **Không** phải lỗi của bản triển khai mới; mình giữ nguyên backup cũ không sửa đè.
- **Lệnh rollback bản mới (nếu muốn quay lại):**
  ```bash
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-canonical-skills-thin-rules/restore.mjs --restore
  ```
- **Bước tiếp theo cho bạn:** Mở chat mới trên **Codex Windows**, **Cursor Desktop** và **Antigravity** để cả 3 client nạp `AGENTS.md` lõi mỏng và danh mục 43/42 skills mới.
- Biên bản lưu trong hệ thống: [canonical-skills-thin-rules-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/canonical-skills-thin-rules-2026-12-24.md).

---

## Lượt 9 — User (2026-12-24 01:34:13 UTC)

codex vừa có cập nhật 3 mục mới cho chính nó. Chưa apply cho cursor và anti. Hãy xem qua và áp dụng ngay

### Phản hồi Antigravity

Đã xem qua và áp dụng ngay **3 mục mới của Codex** (08:08–08:15 ngày 24/12/2026) sang cả **Cursor** và **Antigravity (Windows + WSL)** thông qua lõi chung `.agent-tooling`. **11/11 file gốc của Codex** trong `backups/2026-12-24-codex-regression-0808/after.json` giữ nguyên 100% SHA-256 (`mismatches: []`), không nhân bản skill.

### Bảng mức bằng chứng (`M1–M4`)
| Hạng mục | Mức đạt | Bằng chứng thực đo |
|---|---|---|
| Đồng bộ nguồn & 3 client | **M2** | `sync-policy.mjs` (`changed: true`), `AGENTS.md` = **`3,946 B`** (`< 4,200 B`), `sync-shared-guidance.mjs --check` (`sharedSkills: 43, current: true`), `cursor-policy-hook.mjs` JSON OK, `restore.mjs --check` (`8/8` file SHA-256 OK). |
| Bộ test 3 mục Codex + lõi chung (WSL Node v24) | **M2** | `node --test`: **118/118 PASS** (`97` tests Codex mới + `21` tests lõi chung). |
| Định tuyến rule pointer từ `AGENTS.md` | **M2** | BM25 check **12/12 PASS** (gồm cả 2 truy vấn mới về `M1–M4 / check.mjs` và `build-partner .jsonl.zst`). |
| Tự chấm bằng `tools/codex-regression/check.mjs` | **M2** | `reuse`, `docs`, `routing`: **PASS** (`level: 2, target: 2`); `--list` trả đủ **24 ca**. |
| Lượt model thực tế trên Cursor / Codex / Anti chat mới | **Chưa đạt M3** | Chưa mở chat mới trên 3 app sau khi cập nhật; `codex.cmd debug prompt-input` chưa chạy được trong WSL sandbox. |

---

### 3 mục mới đã áp dụng

1. **Quy tắc tự biến lỗi sản phẩm thành ca hồi quy + đối chứng & thang bằng chứng `M1–M4`:** cập nhật gọn trong [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) (`3,946 B`) và chi tiết tại [evidence-and-reports.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/evidence-and-reports.md) + [coding-and-python.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/coding-and-python.md).
2. **Bộ 24 ca mẫu & trình chấm `check.mjs`:** gắn đường dẫn và lệnh chạy cho cả Windows (`C:/...`) và WSL/Antigravity (`/mnt/c/...`) trỏ tới [codex-regression/README.md](file:///mnt/c/Users/LEGION/.agent-tooling/tools/codex-regression/README.md).
3. **`build-partner` hỗ trợ `.jsonl.zst`, hợp nhất chat ID, kiểm `readErrors` & lọc replay:** thêm con trỏ dùng chung tại [agent-environment.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/agent-environment.md) trỏ thẳng về nguồn `.codex/skills/build-partner` (không sao chép).

Đã cập nhật [README.md](file:///mnt/c/Users/LEGION/.agent-tooling/README.md), [CHANGELOG.md](file:///mnt/c/Users/LEGION/.agent-tooling/CHANGELOG.md), đồng bộ [Codex AGENTS.md](file:///mnt/c/Users/LEGION/.codex/AGENTS.md), và lưu biên bản nghiệm thu tại [sync-codex-3items-3clients-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/sync-codex-3items-3clients-2026-12-24.md).

- **Rollback 1 dòng:**
  ```bash
  node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-sync-codex-3items-to-3clients/restore.mjs --restore
  ```
- **Bước tiếp theo để lên M3:** mở chat mới trên **Cursor Desktop**, **Codex Windows** và **Antigravity** để nạp `AGENTS.md` mới.

---
