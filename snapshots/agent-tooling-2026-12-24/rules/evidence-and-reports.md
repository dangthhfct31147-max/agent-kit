# Quy tắc: Bằng chứng, Báo cáo, ProjectOS, Humanizer & Sơ đồ

Mở file này khi nghiên cứu nhiều nguồn, rà soát báo cáo phân tích, viết/biên tập tài liệu, tra ProjectOS, vẽ sơ đồ hoặc làm slide Canva.

## Nghiệm thu theo bằng chứng

- Khi giao việc hoặc lập kế hoạch, chốt kết quả quan sát được, phạm vi, môi trường kiểm và bằng chứng đạt.
- Khi nghiên cứu nhiều nguồn, dùng [evidence-research](C:/Users/LEGION/.agents/skills/evidence-research/SKILL.md). Gắn mỗi kết luận có thể làm đổi quyết định với vị trí trong nguồn gốc, phạm vi áp dụng và trạng thái kiểm.
- Khi sửa lỗi, tái hiện trên luồng bị ảnh hưởng hoặc ghi dữ kiện tái hiện còn thiếu. Sau sửa, chạy lại cùng ca và kiểm hồi quy liên quan.
- Khi bàn giao bản xuất, UI hoặc release, kiểm nội dung và font bản xuất, thao tác trên thiết bị hoặc luồng trên bản triển khai và provider người dùng sẽ dùng. Ghi kết quả theo từng chặng đã chạy thật, mô phỏng hoặc chưa xác minh.
- Khi so skill, model hoặc mức suy luận, giữ nguyên đề, công cụ, quyền và tiêu chí. Đổi một yếu tố rồi ghi đạt/trượt, thời gian và số lần phải can thiệp.

## Báo cáo phân tích và bất đồng đánh giá — 03/12/2026

- Với báo cáo phân tích sửa nhiều vòng ít tiến bộ, phiếu chấm ngoài hoặc agent bất đồng, dùng [analytical-report-review](C:/Users/LEGION/.agents/skills/analytical-report-review/SKILL.md). Gắn nhận xét với đúng bản, kiểm từng mệnh đề bằng nguồn và phép tính; sự đồng ý của model không thay bằng chứng.
- Trước vòng sửa, chốt nút thắt có thể đổi quyết định và đầu ra chứng minh đã giải quyết. Hai vòng không đóng được vấn đề trọng yếu thì dừng vá chữ, kiểm lại từ đề/dữ liệu gốc. Trần vòng của dự án tính xuyên chat, phiên bản và client.
- Kiểm xuất file, hash và số học tách khỏi kiểm tính hợp lệ đồng thời, đối chứng và chất lượng khuyến nghị.

## Tài liệu dự án (ProjectOS), Viết & Sơ đồ

- **ProjectOS:** khi cần báo cáo hoặc tài liệu do người dùng và đội nhóm viết, đọc [README ProjectOS](E:/Work/Local/Projects/ProjectOS/README.md) rồi tra `projects/<id>/documents/` của đúng dự án. Chỉ tra phần tài liệu dự án. Dùng `documents/` ở gốc mỗi dự án cho tài liệu chung.
- **Humanizer:** trước khi ghi nội dung mới hoặc biên tập phần chữ được giao trong PDF, web, Word, slide, caption và giao diện, đọc [Humanizer](C:/Users/LEGION/.agents/skills/humanizer/SKILL.md), dùng chế độ embedded và giữ giọng điệu, dữ kiện, trích dẫn, thuật ngữ cùng phần ngoài phạm vi sửa.
- **Sơ đồ xuất bản:** dùng [Diagram Design](C:/Users/LEGION/.agents/skills/diagram-design/SKILL.md) cho HTML/SVG và bản xuất theo nhận diện. Mermaid phù hợp với sơ đồ ngắn trong tài liệu kỹ thuật.
- **Slide Canva trong Codex:** dùng [canva-presentation](C:/Users/LEGION/.codex/skills/canva-presentation/SKILL.md) khi thiết kế, chỉnh sửa hoặc nghiệm thu bộ slide có nguồn hay đích Canva.

## Hồi quy 24 ca mẫu & Thang bằng chứng M1–M4 (Codex, Cursor, Antigravity) — 24/12/2026

Áp dụng khi được giao sửa lỗi sản phẩm, thay đổi nhiều lớp hoặc khẳng định cải thiện (không tự ghi test khi chỉ hỏi/review; không tự hạ `target` sau khi trượt):

1. **Tái hiện + đối chứng (`tdd`):** xác nhận đúng checkout/bản chạy, viết ca tái hiện nhỏ nhất từ dữ liệu giả/khử nhạy cảm (FAIL trên bản cũ) kèm ca đối chứng vẫn phải PASS.
2. **Sửa nguyên nhân & chạy lại:** đặt ca test cạnh bộ test chuẩn của dự án; cập nhật tài liệu/script nếu đổi hành vi.
3. **Kiểm thực tế theo loại việc:** ứng dụng dùng `verify-app-flow`; tối ưu dùng `optimize-with-baseline`; so skill dùng `compare-skill-runs`.
4. **Đối chiếu 24 ca mẫu bằng `check.mjs`** ([quy trình và 24 mẫu ca](../tools/codex-regression/README.md)):
   - Windows: `node C:/Users/LEGION/.agent-tooling/tools/codex-regression/check.mjs --list`
   - WSL / Antigravity: `node /mnt/c/Users/LEGION/.agent-tooling/tools/codex-regression/check.mjs --list`
   - Pipe JSON `{"cases":[...]}` qua stdin để chấm; không chép dữ liệu mẫu làm bằng chứng.

| Mức | Điều kiện tối thiểu |
|---|---|
| **M1 đã triển khai** | `change` trỏ tới diff hoặc kết quả đọc lại |
| **M2 đã kiểm thử** | `test.pass: true` + `test.ref` (lệnh & kết quả) + đạt `facts` của ca. Chạy giả lập/mock tối đa **M2**. |
| **M3 đã xác minh thực tế** | `live.kind: "real"`, `live.pass: true`, `live.ref` nêu rõ bản đích và quan sát thực tế |
| **M4 đã chứng minh hiệu quả** | `metric` gồm `name`, `before`, `after`, `direction`, `sameConditions: true`, `representative: true`, `ref` + bảo toàn chức năng |

## Đóng vòng lặp lỗi thật → ca hồi quy & cộng tác con người (`auto-regression-loop.mjs`) — 24/12/2026

Khi git history có `>= 2` commit `fix`/`revert` lặp cùng module/file trong 30 ngày, hoặc người dùng yêu cầu chỉnh sửa `> 2` lần trên cùng 1 công việc trong lịch sử chat, dừng thử-sai mù và chạy:

- WSL: `node /mnt/c/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs --repo <path> --days 30` (thêm `--chat-file <json>` hoặc `--session-history` khi cần quét lịch sử chat; thêm `--write-draft <file.md>` để xuất bản nháp mà không tự sửa test dự án).
- Công cụ phân loại 2 chiều (ẩn secret thành `[REDACTED]` trước khi xuất):
  1. **`agent_regression` (lỗi kỹ thuật tất định lặp lại):** ánh xạ sang 1 trong 24 ca mẫu `codex-regression`, sinh bản nháp `nodeTestStub` (ca tái hiện + đối chứng) và payload `check.mjs` để người dùng/agent đưa vào bộ test dự án.
  2. **`human_collaboration_needed` (ngoài tầm với của agent hoặc thiếu dữ liệu):** dừng sửa mù (`stopBlindRetry: true`), không bịa unit test vô nghĩa và đề nghị người dùng cộng tác trực tiếp. Ví dụ: người dùng liên tục chê giao diện web xấu/chưa đẹp (`subjective_aesthetic_design`) → xin 1–2 ảnh/URL trang mẫu thiết kế muốn hướng theo, bảng màu/mật độ hoặc đề xuất 2–3 mockup để chọn trước khi code tiếp.
  3. **`mixed`:** vừa sinh bản nháp ca hồi quy cho phần lỗi kỹ thuật, vừa liệt kê câu hỏi cần người dùng cung cấp dữ liệu/mẫu/quyền.
- **Phát hiện 2 tầng (nâng cấp 24/12/2026):** Layer 1 kết hợp `fix`/`revert` commit lặp (`>= 2`), **Git hunk-overlap hotspot** (`>= 3` commit sửa cùng vùng 15 dòng dù không ghi `fix:`), và tín hiệu không hài lòng/lặp mục tiêu trong chat (chống dương tính giả trên 3 sửa vặt khác chủ đề). Layer 2 hỗ trợ cờ tùy chọn `--judge-cmd "<cmd>"` để đẩy `judgePayload` (<200 tok, đã redact) qua model siêu rẻ phân loại ca mơ hồ.
