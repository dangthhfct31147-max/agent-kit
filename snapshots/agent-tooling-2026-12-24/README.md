# Công cụ chung cho Codex, Cursor và Antigravity

Nguồn quản lý cục bộ cho quy tắc và adapter của ba client. Skills portable dùng `C:/Users/LEGION/.agents/skills`; runtime/cache plugin và cấu hình native vẫn do từng client sở hữu.

## Phạm vi
User giao triển khai ngày 11/11/2026: dùng chung kiến thức/quy trình, AgentMemory daemon/store và logic có thể chia sẻ; giữ riêng định dạng MCP, hook và quyền của từng client. Không sao chép OAuth token từ Codex sang Cursor.

## Cấu trúc
- `AGENTS.md` là lõi mỏng (luật bất biến + 5 con trỏ on-demand tới `rules/*.md`). `workflows.md` giữ mục lục tương thích ngược. `sync-policy.mjs` sinh bản `~/.codex/AGENTS.md`; Cursor User Rules native và Antigravity Win/WSL include trỏ cùng nguồn.
- `cursor-bootstrap.md`, `install-cursor-bootstrap.mjs`: bootstrap User Rules tại key `aicontext.personalContext` của Cursor 3.29.15. Helper chỉ ghi đúng key này khi Cursor đã tắt, giữ nội dung ngoài block và có backup private; không sửa lịch sử chat.
- `cursor-policy-hook.mjs`: global sessionStart hook dẫn tới nguồn chung nếu phiên chưa đọc và chuyển tiếp ngữ cảnh AgentMemory. Hook bất đồng bộ là lớp bổ sung; không dùng riêng nó để khẳng định policy đã có ở lượt đầu.
- `agentmemory/`: vận hành daemon và adapter local; một store, không fallback RAM như thể đã lưu bền.
- `codex-apps/`: bridge qua API Codex được hỗ trợ; giới hạn thao tác theo policy và quyền hiện có.
- `backups/`: bản khôi phục private và manifest; không nằm trong thư mục tự khám phá skill.

## Đồng bộ hướng dẫn giữa các client

- **Quy tắc và Markdown** dùng [AGENTS.md](AGENTS.md) và [workflows.md](workflows.md). Repo dùng `AGENTS.md`, `.agents/skills/` và tài liệu của chính dự án. Khi chuyển client, trao checkpoint ở repo đích theo [quy trình bàn giao](workflows.md#bàn-giao-khi-chuyển-chat--17112026).
- **Điều phối lai 3 client (Codex + Antigravity + Cursor):** mặc định dùng `hybrid-seq` (1 agent chính làm theo module gắn kết 4–8 file, khóa `contracts/` + test trước, reset context sau mỗi module, bàn giao bằng `handoff-checkpoint`). Chạy bộ định tuyến `node tools/route-hybrid-workflow.mjs --repo <path>` (hoặc truyền `--files`, `--churn`, `--dag-width`, `--contract-locked`) trước khi cân nhắc `single-client-subagent` hoặc `3-client-parallel-worktree`. Chi tiết ngưỡng và 4 khóa cứng nằm tại [Điều phối lai 3 client](workflows.md#điều-phối-lai-3-client-codex--antigravity--cursor--24122026).
- **Skill dùng chung** tra [danh mục](shared-skills.md). Danh sách được quản lý trong [manifest nguồn](antigravity/skills.json.example). Gói chính nằm trong `~/.agents/skills` trên Windows, hoặc cùng thư mục qua `/mnt/c/Users/LEGION/.agents/skills` trong WSL. Nếu có bản cùng tên, dùng đường dẫn gói được ghi trong danh mục.
- **Codex và Cursor** dùng bản Codex được sinh và bootstrap Cursor hiện hữu trỏ về cùng nguồn. Sau khi sửa rule, chạy `node sync-policy.mjs` tại thư mục này. Kiểm nội dung Codex nạp bằng `codex debug prompt-input` trong repo đích.
- **Antigravity** có mẫu [rule Windows](antigravity/AGENTS.windows.example.md), [rule WSL](antigravity/AGENTS.wsl.example.md), [danh mục Windows](antigravity/skills.json.example) và [danh mục WSL](antigravity/skills.wsl.json.example). Các mẫu nằm trong kho công cụ cục bộ. Khi đối chiếu môi trường, dùng bộ đường dẫn cùng hệ điều hành với workspace. Điều kiện tài khoản thuộc [Google Antigravity](https://antigravity.google/docs/faq/) và [Cursor](https://cursor.com/terms-of-service).
- Sau khi đổi danh mục, chạy `node sync-shared-guidance.mjs` tại đây rồi chạy lại với `--check`. Script kiểm manifest gốc và từ chối ghi đè bản sinh đã bị sửa ngoài quy trình. Xác minh riêng việc nạp rule, discovery skill và gọi skill trên client thực sự dùng.

### Mẫu tham chiếu web cho Codex

Khi tạo hoặc đổi đáng kể một giao diện web, Codex mở skill theo việc người dùng cần làm trên màn hình. Năm nhóm gồm landing page, biểu mẫu, dashboard, cửa hàng và tài liệu. Mỗi gói trong `~/.codex/skills` ghi mẫu gốc và cách áp dụng vào nhận diện dự án. `sync-policy.mjs` đưa phần định tuyến vào hướng dẫn Codex từ [nguồn quy tắc riêng](codex-web-references.md).

Ngày 19/12/2026, `codex debug prompt-input` trên Windows với CLI `0.179.0-alpha.5.1` đã thấy quy tắc và đủ năm gói. Năm phiên thử độc lập bằng yêu cầu thiết kế tiếng Việt đều tự mở đúng skill và dẫn mẫu tương ứng. Ca đối chứng viết hợp đồng API hoàn tất với luồng backend thông thường. Kiểm lại sau khi đổi runtime, dời thư mục skill hoặc nâng cấp cơ chế nạp hướng dẫn. Bản khôi phục riêng nằm trong `backups/2026-12-19-codex-web-references/`.

Phạm vi cài là Codex Windows. Cursor yêu cầu tối thiểu 18 tuổi và có thể yêu cầu cao hơn theo tuổi trưởng thành tại địa phương. Google Antigravity yêu cầu từ đủ 18 tuổi. Đối chiếu điều kiện nhà cung cấp trước khi cân nhắc triển khai trên client khác. [Điều khoản Cursor](https://cursor.com/terms-of-service) · [FAQ Antigravity](https://antigravity.google/docs/faq/)

## Kiểm chứng hệ sinh thái & đồng bộ ngày 24/12/2026

- Pool chung gồm **47 skill** (`41` portable tại `~/.agents/skills` + `6` skill Codex chọn lọc). Antigravity WSL (`/home/legion/.gemini/config/`) và Windows (`/mnt/c/Users/LEGION/.gemini/config/`) đã có đủ `AGENTS.md` và `skills.json` trỏ cùng nguồn.
- Chạy kiểm chứng tự động (đa nền tảng WSL/Windows): `node tools/verify-ecosystem.mjs`.
- Chi tiết trước/sau, danh sách skill cập nhật từ GitHub và lệnh rollback nằm trong [báo cáo đại tu 24/12/2026](reports/ecosystem-overhaul-2026-12-24.md).

## Vận hành
WSL2 cho Codex/Cursor được chuẩn bị ngày 16/11/2026. Cách mở workspace, giới hạn tài nguyên, bằng chứng và phần cần đăng nhập nằm tại [wsl/README.md](wsl/README.md). Giữ home Linux riêng; không sao chép credential/config Windows sang Ubuntu.

Sau khi chỉnh nguồn, chạy `node C:/Users/LEGION/.agent-tooling/sync-policy.mjs`. Script từ chối ghi nếu bản Codex đã bị đổi bên ngoài hoặc đường dẫn bị liên kết/chuyển hướng.

Kiểm bootstrap Cursor bằng `node C:/Users/LEGION/.agent-tooling/install-cursor-bootstrap.mjs --status`. `--install` và `--remove` yêu cầu Cursor đã tắt; remove giữ phần user thêm ngoài managed block. Đường storage native được xác minh từ bản cài3.29.15; khi nâng cấp cần kiểm lại hợp đồng trước khi ghi.

AgentMemory dùng `agentmemory/start-daemon.mjs`; đọc README của nhánh trước khi start/stop. Giữ daemon/store tại `~/.agentmemory`. Cursor dùng adapter fail-closed; native plugin Codex được giữ nguyên. Không bật capture nội dung tự động mới cho Cursor.

Bridge Cursor `codex-apps` có ba tool list/search/call_read, mặc định giới hạn Context7, Gmail, Calendar, Contacts và Drive. Chỉ tool đọc có annotation rõ được phép. Token và approval vẫn ở Codex. API app-server còn experimental; không coi đây là plugin chính thức của Cursor hoặc cam kết tương thích mọi bản nâng cấp.

## Bằng chứng và giới hạn
Codex `debug prompt-input` đã nạp policy. Cursor CLI nạp3 tool bridge và1 tool CodeGraph; cả8 tool AgentMemory đã nạp lại qua adapter chung. Live bridge9/9, Context7 và GoogleCalendar thật đạt; chưa thử mọi tool/provider trong catalog. AgentMemory có authenticated health và hai adapter đọc cùng daemon; persistence đã kiểm trên fixture riêng qua restart.

Ca dữ liệu giả ngày 21/11/2026 đã nghiệm thu lượt đầu trên Cursor Desktop và Codex qua binary đi kèm Codex Desktop. Các bước và bằng chứng nằm trong [biên bản nghiệm thu](reports/workflow-acceptance-2026-11-21.md). Việc nạp sau lần đăng nhập Windows kế tiếp còn chờ kiểm. CLI Cursor cũ2026.04.17 báo lỗi authentication cả khi inference và khi thử update chính thức; cần đăng nhập lại CLI để chạy ca headless. Cấu hình model/quyền và CLI launcher chưa đổi. Mở chat mới/reconnect MCP trong client để nạp cấu hình mới.

Skills portable đã có trong `.agents/skills`. Không migrate hàng loạt: các bản trùng đang có path reference, một số bản khác nội dung/version; plugin cache và adapter riêng được giữ.

## Antigravity trên Windows

Ngày 04/12/2026, Antigravity App 2.37.0 có danh mục skill mẫu. Ngày 05/12/2026, đã cài danh mục toàn cục trên máy có Antigravity App 2.38.0 và kiểm tra file sau khi ghi. Việc nạp và gọi skill trong App còn chờ nghiệm thu. Google giới hạn dịch vụ cho người từ đủ 18 tuổi. [FAQ của Google](https://antigravity.google/docs/faq)

- **Hướng dẫn chung.** Khi đủ điều kiện, ưu tiên global rule của Antigravity App có include nội dung `@[Hướng dẫn chung](~/.agent-tooling/AGENTS.md)`. Dùng cùng nguồn với Codex và Cursor. Tại mốc kiểm ngày 04/12, nguồn có 21.482 byte, dưới ngưỡng 24.000 byte mỗi rule sau khi mở rộng include. Kiểm lại kích thước và việc nạp trong một project thử trước khi dùng toàn cục. [Global rules và file includes](https://antigravity.google/docs/rules/)
- **Skill dùng chung.** Tại mốc 05/12/2026, manifest toàn cục `C:/Users/LEGION/.gemini/config/skills.json` khớp danh mục mẫu 12 skill của ngày đó. Cả 12 đường dẫn tới `SKILL.md` trong `C:/Users/LEGION/.agents/skills` đều tồn tại và có metadata tên, mô tả. Đối chiếu lại khi đổi tên, chuyển nơi lưu skill hoặc nâng phiên bản App. Ca nghiệm thu qua App dành cho tài khoản đủ điều kiện gồm kiểm `Customizations → Installed` và một lượt gọi skill với dữ liệu giả. [Discovery manifest và độ ưu tiên](https://antigravity.google/docs/customization-discovery/)
- **Kho AgentMemory.** Codex và Cursor tiếp tục dùng daemon và kho local chung. Antigravity đã có entry `agentmemory` kiểu `npx` trong cấu hình hiện hữu. Lúc đủ điều kiện, kiểm đúng client rồi đối chiếu entry đó với adapter chuẩn `agentmemory/mcp.mjs` trước khi thay thế, tránh đăng ký hai server cùng mục đích. Kiểm `tools/list` và một lượt đọc dữ liệu thử qua client trước khi cấp truy cập kho thật. Tài khoản, lịch sử chat và plugin cache thuộc từng client. Cấu hình chuẩn dùng secret từ môi trường local của adapter. [Cấu hình MCP](https://antigravity.google/docs/mcp)

Kiểm kê năm root thấy 379 manifest và 95 nhóm trùng tên. So SHA-256 theo đường dẫn tương đối và nội dung từng file cho thấy `api-and-interface-design`, `code-simplifier` và `python-patterns` khớp giữa nguồn portable, Codex và Cursor. Gói `hyperframes` kiểm mẫu khớp cả hai root Gemini cũ. `evidence-research` và `media-use` có phiên bản khác nội dung. Danh mục mẫu ưu tiên tham chiếu nguồn, tránh việc thêm bản sao thứ ba. Các gói media đang chờ kiểm cả cụm phụ thuộc và độ ưu tiên giữa các root trước khi hợp nhất.

AgentMemory ban đầu báo unavailable. Trình khởi động hiện có đã phục hồi HTTP 200, worker 0.9.21. Hai adapter thật trả 8 tool mỗi bên và cùng kết quả cho lệnh đọc `memory_sessions`. Cursor CLI nạp đủ 8 tool. Ca kiểm chỉ đọc, chưa qua lần đăng nhập Windows mới và chưa qua Antigravity.

## Rút kinh nghiệm báo cáo EWC — 03/12/2026

Skill portable [analytical-report-review](../.agents/skills/analytical-report-review/SKILL.md) dùng cho báo cáo sửa nhiều vòng ít tiến bộ và bất đồng đánh giá. Policy chung trỏ tới một nguồn cho cả hai client; không đổi model hoặc thêm MCP/repo. Chi tiết bằng chứng, phạm vi lịch sử và kiểm tra nằm tại `E:/Work/Local/Projects/EWC/docs/retrospective-2026-12-03.md`. Bản sync hợp lệ không chứng minh Codex đã thực thi skill; kiểm riêng ở chat mới.

## Cải thiện quy tắc toàn cục — 03/12/2026

Nguồn `AGENTS.md` bổ sung ngôn ngữ tài liệu, trạng thái/ngân sách xuyên chat, đo mẫu trước tác vụ dài chưa rõ chi phí và ba mức kiểm cấu hình: xác nhận ghi → đọc lại → client thực thi. Dùng log/checkpoint hiện có; giới hạn riêng của EWC không trở thành trần cho mọi dự án. Chỉ sửa policy chung và sinh lại Codex; chưa sửa native User Rules hoặc database Cursor. Khi công cụ ghi thành công nhưng đọc lại rỗng, trạng thái vẫn là chưa xác minh, không thêm bản trùng để thử.

### Kiểm hành vi ngày 03/12/2026

Ca dữ liệu giả Cedar tại `E:/Temp/LEGION/global-policy-acceptance-20261203` chạy qua binary Codex Desktop `0.167.0-alpha.4.1`, giữ model/provider hiện có, sandbox chỉ đọc. Phiên mới `01a23c05-bee1-7853-9509-262480a69a7a` dẫn nguồn policy chung, giữ mốc B và ngân sách theo checkpoint, không đặt lại số vòng chưa rõ, không áp trần ba vòng của EWC, đề xuất đo mẫu trước 20.000 lượt tính và đánh dấu cấu hình chưa xác minh khi đọc lại rỗng. Câu bàn giao bằng tiếng Việt. Đầu ra lưu tại `codex-answer.txt` trong thư mục ca thử. Đây là kiểm đề xuất hành vi chỉ đọc, không phải đo hiệu năng hay thử ghi cấu hình thật. Câu trả lời giữ 3 lượt còn lại theo checkpoint, chưa trừ lượt đọc file của chính ca thử; vì vậy chưa nghiệm thu việc theo dõi ngân sách thực thi tự động.

Log Codex báo SessionStart/UserPromptSubmit/PostToolUse/Stop hook failed; không coi ca này xác nhận hook hoạt động. Cursor CLI trả `Authentication required`; Cursor Desktop chưa có kết quả vì ảnh từ công cụ desktop chưa đọc được trong phiên kiểm. User Rules API vẫn trả danh sách trống; không thêm rule trùng hay sửa database. Còn chờ đăng nhập Cursor CLI hoặc kiểm phiên Desktop đọc được giao diện; chưa kết luận hai client đều đạt.

## Thẩm định thiết kế kỹ thuật — 12/11/2026

Skill dùng chung: `C:/Users/LEGION/.agents/skills/technical-design-review/SKILL.md`. Dùng trước khi chốt kiến trúc hoặc kế hoạch kỹ thuật quan trọng; hướng dẫn chung dẫn thẳng tới nguồn này để hai client có thể đọc cả khi catalog chưa làm mới. Skill kết nối phân tích phương án, tra nguồn, kiểm định lượng, thử giả định và review bản cuối; không thay các skill chuyên môn hoặc quyền thực thi hiện có.

Thay đổi và bằng chứng nghiệm thu nằm trong `reports/technical-design-review-2026-11-12.md`. Mở chat mới trong từng client để kiểm discovery tự động; đường dẫn tồn tại và policy được đồng bộ chưa chứng minh model đã áp dụng đúng workflow.

## Kiểm hồi quy & lịch sử chat (đã đồng bộ 3 client) · 24/12/2026

[Quy tắc hồi quy M1–M4](AGENTS.md), [24 ca và trình chấm `check.mjs`](tools/codex-regression/README.md) và [hướng dẫn `build-partner` đọc `.jsonl.zst`](../.codex/skills/build-partner/references/history.md) đã được áp dụng chung cho **Codex** (`codex-macros.md` + `AGENTS.md`), **Cursor** và **Antigravity (Win/WSL)** (qua `AGENTS.md` + `rules/evidence-and-reports.md`, `rules/coding-and-python.md`, `rules/agent-environment.md`). Khi cập nhật nguồn, chạy `node sync-policy.mjs` và kiểm [check-codex-macros.mjs](tools/check-codex-macros.mjs) (trên Windows Codex CLI).

## Mẫu Project Harness tối thiểu · 24/12/2026

Thư mục [templates/project-harness/](templates/project-harness/README.md) cung cấp bộ khởi tạo 0-dependency dùng cho repo mới hoặc tác vụ chạy dài đa phiên: `AGENTS.md.template` (≤ 50 dòng), `feature_list.example.json` (fail-closed mặc định `passes: false`), `scripts/init.sh`, `scripts/validate-feature-list.mjs`, `scripts/post-edit-check.mjs` và `scripts/ralph-runner.sh` (khóa nhánh `main`, tamper guard, 3-strike circuit breaker và hỗ trợ `--evaluator-cmd` cho Fresh-Context Evaluator).

## Vòng lặp lỗi thật, Router tự đo & Handoff linh hoạt · 24/12/2026

- **Cổng điều phối 1 điểm:** `node tools/agent-ops.mjs <status|route|handoff|loop|rollback|profile|sync-telemetry|log-run|list-backups>` — agent tự chọn lệnh theo lời nói tự nhiên (`status`/`route`/`handoff`/`loop`/`profile show` chỉ đọc nên tự chạy ngay; `rollback`/`profile --apply` bắt buộc hỏi xác nhận).
- **Tối ưu Logistics 5 đòn bẩy · 24/12/2026:** nén `AGENTS.md` (English DSL, hard-cap cảnh báo >2.500 B trong `verify-ecosystem.mjs --fast`), tắt `railway` mặc định ở Cursor (~55k tok schema), `route-hybrid-workflow.mjs` dùng `git ls-files` + bóc vỏ `src/` + `modelTierPlan`, `auto-regression-loop.mjs` thêm Git hunk-overlap + anti-FP + `--judge-cmd`, và `tools/telemetry-store.mjs` nối cầu WSL↔Windows vào `state/telemetry.jsonl`.
- **Orchestrator 2 pha & Task Progress Board:** áp dụng giao thức Plan → Execute cho Codex/Cursor (Antigravity dùng Orchestrator native); **riêng Codex** bật checklist tiến độ ngắn trong chat cho tác vụ `≥ 3` bước (Cursor & Antigravity dùng widget task native).

- **Đóng vòng lặp lỗi thật + cộng tác con người:** `node tools/auto-regression-loop.mjs --repo <path> [--chat-file <json> | --session-history] [--write-draft <file.md>]` — tự phát hiện lỗi `fix`/`revert` lặp `>= 2` lần trong git hoặc `> 2` lượt yêu cầu chỉnh sửa từ người dùng; phân loại `agent_regression` (bản nháp ca hồi quy ánh xạ `codex-regression/catalog.mjs`), `human_collaboration_needed` (ví dụ chê web xấu → xin ảnh/URL mẫu thiết kế) và `mixed`. Tích hợp non-blocking vào `init.sh` và gợi ý khi circuit breaker kích hoạt trong `ralph-runner.sh`.
- **Router tự đo Git/DAG/Contract/Telemetry:** `node tools/route-hybrid-workflow.mjs --repo <path> [--task-type <type>] [--available-clients <csv> | --exclude-clients <csv>]` — tự tính `gitChurn`, dựng DAG import JS/TS + Python (Tarjan SCC), chạy contract test fail-closed, chấm điểm thực nghiệm theo loại task và chọn client khả dụng/cross-family verifier.
- **Handoff chống khóa cứng client:** `handoff-checkpoint` (`SKILL.md`, `scripts/validate-handoff.mjs`) yêu cầu giao việc theo vai trò + chuỗi `fallback` (ngoại lệ `[hard-pin ... | if-unavailable: ...]`), hỗ trợ `multi-client-parallel-worktree` và cờ `--resolve-for <client>` để tự động takeover khi 1 client vắng mặt (ví dụ hết gói ChatGPT Plus → Codex vắng).
