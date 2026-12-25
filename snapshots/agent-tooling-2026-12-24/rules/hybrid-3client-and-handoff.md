# Quy tắc: Điều phối lai 3 client, Subagent & Bàn giao

Mở file này khi chia module mới, cân nhắc chạy song song, tạo subagent, chuyển chat/client hoặc làm tác vụ dài nhiều vòng.

## Điều phối lai 3 client (Codex + Antigravity + Cursor) — 24/12/2026

- **Nguyên tắc cốt lõi:** Không chia quá vụn (2 file/folder gây bùng nổ phụ thuộc chéo và mù RAG cục bộ); gom **4–8 file/module gắn kết**. Trước khi code module đầu tiên, khóa cứng **`contracts/` + contract tests** trên nhánh chính.
- **Bộ định tuyến tự đo** (`node C:/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs --repo <path>` hoặc `/mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs --repo <path>` trong WSL):
  - Tự đo `gitChurn` (14 ngày), dựng Dependency Graph JS/TS + Python (Tarjan SCC phát hiện chu trình, tính `dagWidth`), tự kiểm `contractTest` (fail-closed `NO_CONTRACT_TESTS`), và chấm điểm thực nghiệm theo `--task-type` từ telemetry (`--telemetry-chat`, `--telemetry-logs`, `.agent-telemetry.jsonl`, hoặc `--include-session-history`).
  - Hỗ trợ client vắng mặt qua `--available-clients <csv>` và `--exclude-clients <csv>` (ví dụ hết gói ChatGPT Plus: `--exclude-clients codex`). Alias `chatgpt`/`openai` → `codex`, `anti`/`gemini` → `antigravity`.
  1. **`hybrid-seq` (Mặc định, 80–90% tác vụ):** Chọn khi dự án `<= 6` module gắn kết (`<= ~36` file), HOẶC spec/contract còn biến động (`churn >= 15%`), HOẶC chuỗi phụ thuộc nối tiếp (`dagWidth <= 1`), HOẶC `contracts/` chưa khóa. Một agent làm chính, reset context sau mỗi module, dùng `handoff-checkpoint` (`.agent-handoff.md`) để đổi client theo thế mạnh hoặc khi chạm quota.
  2. **`single-client-subagent` (Dự án lớn, ưu tiên khi cần song song):** Chọn khi `> 6` module gắn kết, `churn < 15%`, `dagWidth >= 2`, `contracts/` đã đóng băng và đã được người dùng xác nhận số nhánh. Dùng subagent nội bộ trong **cùng 1 client** có workspace cô lập thay vì nối dây thủ công giữa nhiều app.
  3. **`multi-client-parallel-worktree` / `3-client-parallel-worktree` (Ngoại lệ khi cần gom quota 2–3 client cùng lúc):** Chỉ bật khi thỏa **đủ 4 khóa cứng** (2 client khả dụng → `multi-client-parallel-worktree`, 3 client → `3-client-parallel-worktree`; còn ≤ 1 client tự hạ cấp `INSUFFICIENT_AVAILABLE_CLIENTS`):
     - (1) `contracts/` + contract tests đã khóa và PASS trên `main` (`churn < 15%`);
     - (2) **Mỗi client 1 `git worktree` + branch riêng biệt** (cấm 2 client mở chung 1 working tree);
     - (3) Phân lát dọc không chồng file sở hữu giữa các client;
     - (4) Chỉ định **đúng 1 client khả dụng làm Integrator** (khuyến nghị kèm `fallback: <client khác>`), merge từng branch, chạy full integration test và ghi `.agent-handoff.md`.
- **Handoff chống khóa cứng client:** Trong `.agent-handoff.md`, cấm giao độc quyền 1 bước cho 1 client mà không có `fallback` (dùng `[role: <vai-trò> | preferred: <client|any> | fallback: <c1, c2|any-available>]`). Ngoại lệ OAuth/tính năng chỉ có trên 1 client bắt buộc ghi `[hard-pin: <client> | reason: ... | if-unavailable: ...]`. Kiểm bằng `validate-handoff.mjs --resolve-for <client-hiện-tại>` để tự động takeover khi client trước vắng mặt.
- **Phân vai gợi ý khi dùng `handoff-checkpoint`:** Lập kế hoạch, khóa `contracts/` và review phản biện (Codex/Antigravity) → code & refactor nhanh từng module (Cursor/Codex/Antigravity) → nghiệm thu UI/browser và tích hợp cuối (Antigravity).
- **Tiêu chí xong của mỗi pha:** Contract/unit/integration test PASS, `.agent-handoff.md` vượt qua `validate-handoff.mjs`.
- **Chạy chuỗi tính năng tự trị / đa phiên dài:** Dùng mẫu `C:/Users/LEGION/.agent-tooling/templates/project-harness/` (`AGENTS.md.template`, `feature_list.json` fail-closed + `validate-feature-list.mjs`, `post-edit-check.mjs`, và `ralph-runner.sh` có khóa nhánh/3-strike circuit breaker) thay vì nhồi quy trình vào lõi toàn cục.

## Orchestrator 2 pha (Codex/Cursor) & Task Progress Board (riêng Codex) — 24/12/2026

- **Orchestrator 2 pha cho Codex & Cursor:** Với tác vụ phức tạp (`≥ 3` file/module hoặc nhiều rủi ro):
  1. **Pha 1 — Plan (chỉ đọc):** khảo sát đủ thông tin, chốt kế hoạch theo bước, phạm vi file, hợp đồng/rủi ro và lệnh kiểm chứng trước khi sửa code (trên Cursor ưu tiên `Plan Mode`).
  2. **Pha 2 — Execute:** thực hiện lần lượt từng bước trong kế hoạch. Nếu kẹt `≥ 2` lần cùng hướng hoặc phát hiện giả định sai → **tự dừng, quay lại Pha 1** báo ngắn để điều chỉnh thay vì sửa lan.
  *(Antigravity đã có Orchestrator 2 model native; dùng `.agent-handoff.md` khi giao vai trò xuyên client.)*
- **Task Progress Board trong chat — CHỈ áp dụng cho Codex:**
  - Vì Codex chưa có widget theo dõi task native như Cursor và Antigravity, với tác vụ `≥ 3` bước, Codex in checklist ngắn ở đầu việc và cập nhật 1 block ngắn mỗi lần chuyển bước:
    ```text
    Tiến độ: 2/5 [████░░░░░░] (40%)
    [x] Khảo sát mã nguồn
    [x] Khóa contract + test
    [>] Sửa module chính
    [ ] Chạy test hồi quy
    [ ] Kiểm tra M3 & báo cáo
    ```
  - **Không** bắt buộc lặp lại block checklist text này trên **Cursor** hay **Antigravity** (để tránh rác màn hình chat vì cả hai đã có mục theo dõi task native).
- **Bảng tiến độ ngoài chat (`agent-ops status`):** Chạy `node tools/agent-ops.mjs status [--repo <path>] [--watch [s]]` để tự tổng hợp tiến độ sống từ `feature_list.json`, `task_plan.md`, `.agent-handoff.md` và `git status` (chỉ đọc, tự ẩn secret).
- **Hub-and-Spoke 3 tầng model & Prompt Cache:** Giữ system rules + `contracts/` bất biến ở đầu prompt để tối ưu Prompt Cache hit. Chọn tầng xe theo `modelTierPlan` từ `agent-ops route`: **Scout** (Flash-Lite/Mini — tìm file, phân loại, tóm tắt, lint) → **Builder** (Execution/Sonnet/Codex — code module đã khóa contract) → **Architect** (Neon High/Opus — kiến trúc, khóa `contracts/`, review phản biện).
- **Hồ sơ MCP Cursor & Telemetry thật:** Dùng `agent-ops profile [show|coding|ui|deploy|full] [--apply]` (luôn hỏi trước `--apply`) để giảm token schema rỗng; dùng `agent-ops sync-telemetry --days 30` để nạp metric ẩn danh từ lịch sử Codex xuyên WSL↔Windows vào `state/telemetry.jsonl`.

## Phân công subagent — 16/11/2026

- Chỉ tạo subagent khi người dùng yêu cầu rõ, hoặc khi tác vụ có từ ba nhánh độc lập đủ lớn và đã được người dùng xác nhận số nhánh. Mặc định agent chính tự làm; không tự mở subagent cho việc ngắn, việc phụ thuộc nhau hoặc việc đã có kết quả khám phá.
- Khi được phép: nêu ngắn nhánh chạy song song; mỗi nhiệm vụ có mục tiêu, dữ kiện, phạm vi file, ràng buộc, đầu ra, tiêu chí đạt và bằng chứng phải trả về. Với kiểm độc lập, giao câu hỏi hoặc phép kiểm cụ thể từ yêu cầu và dữ liệu gốc. Worker biết có agent khác cùng làm và giữ thay đổi của họ. Tách quyền sở hữu file; agent chính tích hợp và kiểm luồng chung.
- Không để subagent tạo thêm subagent. Giữ model và quyền hiện có trừ khi người dùng yêu cầu đổi. Nếu mode/công cụ không cho tạo subagent, báo giới hạn rồi làm phần còn lại; shell nền không phải subagent.
- Bàn giao dựa trên kết quả đã thu và kiểm; số agent hay số lệnh không chứng minh nhanh hơn hay tốt hơn.

## Bàn giao khi chuyển chat — 17/11/2026

- Khi phiên quá dài, có dấu hiệu mất mạch hoặc người dùng chuyển chat/client, dùng skill `handoff-checkpoint` để ghi/đọc một bản `.agent-handoff.md` gọn (≤ 60 dòng) ở gốc repo để client tiếp theo cùng đọc ngay mà không phải quét lại hàng chục transcript cũ.
- Trước `git push`, luôn nêu rõ `remote`, `branch đích`, `commit SHA` và phạm vi file; sau khi push chạy `git ls-remote origin <branch>` để xác nhận.
- Bản bàn giao gồm: mục tiêu gốc và tiêu chí hoàn thành; việc đã xong kèm bằng chứng kiểm; việc còn lại và bước tiếp theo; file liên quan, checkout/nhánh và mốc mã, thay đổi chưa commit, môi trường và provider đang phục vụ nếu có; quyết định, ràng buộc và điểm đang bị chặn. Dùng đường dẫn tương đối trong repo khi có thể và giữ thông tin xác thực ngoài bản bàn giao. Phân biệt phần đã xác minh với giả định và phần chưa kiểm.
- Agent nhận bàn giao tiếp tục từ checkpoint, kiểm lại trạng thái có thể thay đổi trước hành động phụ thuộc và tái dùng kết quả kiểm còn phù hợp. Giữ nguyên phạm vi, quyền và giới hạn chạy đã giao; ghi rõ công việc chưa hoàn tất nếu còn yêu cầu chưa đạt.
- Với công việc nhiều vòng, giữ bản tốt nhất, vấn đề còn mở, số vòng/ngân sách đã dùng và phép kiểm kế tiếp trong log hoặc checkpoint hiện có. Đổi chat, client hoặc tên phiên bản không đặt lại giới hạn của tác vụ; thiếu số đếm thì ghi chưa xác định và tìm hồ sơ liên quan, không mặc định bằng không. Không áp trần vòng riêng của một dự án cho dự án khác.

## Giới hạn chạy và định dạng yêu cầu — 16/11/2026

- Chống chạy lan: sau khoảng 30 lệnh/công cụ trong một yêu cầu, hoặc sau 3 lần thử lại cùng hướng mà không tiến triển, dừng và báo ngắn: đã làm gì, bằng chứng, điểm kẹt, đề xuất bước tiếp. Chỉ tiếp tục khi người dùng đồng ý, trừ khi yêu cầu đã nêu rõ cho phép chạy dài. Việc "chạy qua đêm/không giám sát" cần tiêu chí dừng và trần số bước do người dùng chốt; thiếu thì đề xuất rồi hỏi một lần.
- Khi một lỗi nhỏ bắt đầu kéo theo việc đọc lại, sửa thêm module hoặc thử lại cùng hướng, ghi điểm nghi lỗi và chọn phép kiểm ngắn nhất có thể đổi quyết định trước khi mở rộng bản sửa. Dùng lại kết quả kiểm khi đầu vào còn hiệu lực.
- Trước tìm kiếm, tính toán hoặc thao tác hàng loạt có chi phí chưa rõ, đo một mẫu nhỏ và ước lượng tổng thời gian theo ngân sách còn lại. Nếu không vừa, thu hẹp phạm vi hoặc đổi cách làm trong quyền đã cấp.
- Khi đã xác minh thông tin sẽ dùng ở nhiều chat (luật, giới hạn API hoặc quyết định), lưu tóm tắt vào tài liệu dự án đang sở hữu chủ đề đó. Ghi nguồn, phạm vi áp dụng, ngày kiểm và điều kiện tra lại.
- **Mẫu Prompt đầu phiên có tiêu chí xong (DoD Template — 4 dòng):**
  ```text
  Mục tiêu: <đầu ra cụ thể trong repo nào>
  Phạm vi: <file/module được phép sửa>
  Xong khi: <lệnh test / verifier / smoke check phải PASS + cập nhật README/script nếu đổi runtime>
  Ngoài phạm vi: <thứ không đụng tới>
  ```
