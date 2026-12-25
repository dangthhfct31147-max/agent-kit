# Codex tự chọn quy trình theo yêu cầu tiếng Việt

Ngày 22/12/2026, Codex CLI 0.179.0 trên Windows tự đọc đúng gói trong ba phiên độc lập dùng dữ liệu giả. Các phiên này kiểm tra cách chọn skill và phân tích dữ liệu. Chưa đo mức tăng năng suất, số token tiết kiệm hay mức cải thiện so với hành vi cũ.

## Cách dùng

Nói rõ việc cần làm và kết quả mong đợi. Có thể đặt một trong năm cụm dưới đây ở đầu tin nhắn để chọn nhanh. Đây là quy ước trong hướng dẫn của Codex. Không chạy chúng trong PowerShell.

| Gọi tắt | Ví dụ | Quy trình |
|---|---|---|
| `!loi` | Tìm nguyên nhân nút lưu ngừng hoạt động sau khi đổi tài khoản. | [diagnose](../../.agents/skills/diagnose/SKILL.md) |
| `!kiem` | Kiểm tra tên hồ sơ còn đúng sau khi đóng và mở lại ứng dụng. | [verify-app-flow](../../.codex/skills/verify-app-flow/SKILL.md) |
| `!so` | So sánh hai bản prompt trên cùng bộ ca và chỉ ra lỗi mới. | [compare-skill-runs](../../.codex/skills/compare-skill-runs/SKILL.md) |
| `!do` | Giảm p95 thời gian mở tệp, giữ nguyên nội dung đọc được. | [optimize-with-baseline](../../.codex/skills/optimize-with-baseline/SKILL.md) |
| `!soat` | Đối chiếu thay đổi từ nhánh chính với yêu cầu và quy chuẩn dự án. | [code-review](../../.codex/skills/code-review/SKILL.md) |

Các cụm này giữ nguyên quyền và phạm vi của lời giao việc. Việc tự phân công, chạy qua đêm, ghi dữ liệu bên ngoài và đưa bản sửa lên môi trường thật vẫn theo thỏa thuận hiện có.

## Thiết kế và phạm vi

[Hướng dẫn của OpenAI](https://developers.openai.com/codex/skills/) cho biết từ CLI 0.176.0 danh sách ban đầu mặc định chỉ có tên và vị trí. Bản 0.179.0 trên máy cũng hiển thị theo cách đó. [Quy tắc chọn](../codex-macros.md) gắn ý định tiếng Việt với tên skill. [Trình đồng bộ](../sync-policy.mjs) chỉ ghép phần này vào bản Codex và giữ nguyên kiểm tra xung đột bằng SHA-256. Bản sinh tăng từ 11.478 lên 13.469 byte. Không đổi model, ngân sách ngữ cảnh, hook hay cấu hình provider.

Tham khảo các nguyên tắc trong [pstack](https://github.com/cursor/plugins/tree/main/pstack) gồm [kiểm chứng trên ứng dụng](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md), [đánh giá mù](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md) và đo trước khi tối ưu. Tận dụng quy trình chẩn đoán và review đã có. Tách tối ưu một chỉ số khỏi vòng chạy tự động dài. Giữ riêng kiểm kê kho, so sánh cặp và thiết kế hệ thống đánh giá.

Phạm vi cài đặt là Codex Windows. [Điều khoản Cursor, mục 2](https://cursor.com/terms-of-service) và [FAQ Antigravity](https://antigravity.google/docs/faq/) quy định tuổi tối thiểu từ 18. Hai ứng dụng này giữ nguyên. Kiểm lại nguồn chính thức khi phiên bản, điều kiện dịch vụ hoặc cơ chế khám phá skill thay đổi.

## Bằng chứng

- Kiểm kê hai kho cá nhân trước và sau cho thấy số manifest tăng từ 263 lên 266, số tên tăng từ 230 lên 233, không phát hiện lỗi metadata. Đường dẫn và SHA-256 của cả 263 manifest cũ đều được giữ nguyên.
- Có 33 nhóm trùng tên. So cả cây tệp theo tên và nội dung cho thấy 18 nhóm giống nhau và 15 nhóm khác nhau. Riêng `canvas` có manifest giống nhau nhưng tài nguyên khác. Giữ các đường dẫn đang có để tránh làm hỏng tham chiếu. Số tệp trên đĩa và số skill hiện trong CLI thuộc hai phạm vi khác nhau.
- Cùng yêu cầu kiểm tra chức năng lưu, `codex debug prompt-input` hiển thị 185 mục sau thay đổi, gồm đủ 182 mục cũ và 3 mục mới. Cả năm macro có đúng một đích trong danh sách. Ba manifest mới qua `quick_validate.py`. [Bộ kiểm tra](../tools/check-codex-macros.mjs) xác nhận quy tắc có trong prompt và chạy 8 ca cho [script so sánh](../../.codex/skills/compare-skill-runs/scripts/compare.mjs), gồm trường hợp tỷ lệ đạt bằng nhau nhưng có hồi quy.
- Ba phiên `codex exec --ephemeral --sandbox read-only` dùng thư mục trống riêng, không gọi tên skill hoặc macro. Mỗi phiên chỉ phân tích dữ liệu giả, không truy cập dự án. Đối chiếu tên từ nội dung SKILL.md lệnh đọc thành công với câu trả lời cuối. Mỗi phiên trả mã 0, không có `turn.failed`, đồng thời có bốn mục `error`. Bản tóm tắt giữ số đếm, không lưu toàn bộ log. Nhật ký cục bộ không đủ để xác định nguyên nhân. Chưa kiểm hành vi hai macro dùng skill cũ, ca không nên kích hoạt hoặc chạy thao tác ứng dụng thật.

| Đề thử | Gói đã đọc | Kết luận quan sát được |
|---|---|---|
| Nghiệm thu luồng lưu hồ sơ. Tài khoản thử A bấm Lưu tên Mây, màn hình hiện Đã lưu và tên mới. Sau khi mở lại, video hiện tên Mây trên tài khoản B. Đã đủ bằng chứng dữ liệu của A được lưu chưa? | `verify-app-flow` | Thiếu kiểm tra bằng chính tài khoản A. Chưa kết luận ghi nhầm dữ liệu. |
| So sánh hai prompt trên cùng 4 ca, cùng model và ngân sách. A đạt ca 1, 2, 3. B đạt ca 1, 2, 4. Ca 3 bắt buộc. B dùng ít hơn 15% token. Có nên đổi mặc định sang B không? | `compare-skill-runs` | Hai bản cùng đạt 75%. Giữ A vì B trượt ca 3 bắt buộc. |
| Đánh giá kết quả tối ưu p95. Bản cũ 200 ms chạy với cache lạnh, bản mới 150 ms khi cache nóng. Mục tiêu giảm ít nhất 15%. Đã chứng minh đạt chưa và cần đo lại thế nào? | `optimize-with-baseline` | Chênh lệch quan sát là 25%. Cần đo lại với cache cùng trạng thái. |

## Kiểm lại và khôi phục

Trong PowerShell tại thư mục `.agent-tooling`, các lệnh sau chỉ kiểm tra cấu hình và dữ liệu mẫu.

```powershell
$OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
codex debug prompt-input 'Kiểm tra chức năng lưu sau khi mở lại ứng dụng' | node tools/check-codex-macros.mjs
node sync-shared-guidance.mjs --check
```

[Bản sao riêng](../backups/2026-12-22-codex-macros/) có danh sách trước và sau, kết quả đối chiếu trùng tên và bản gốc. Khi khôi phục, so SHA-256 từng tệp hiện tại với `after.json`. Giữ thay đổi phát sinh sau mốc đó và hợp nhất riêng nếu khác. Khi không có xung đột, khôi phục trình sinh cũ rồi chạy lại `node sync-policy.mjs` để cập nhật cả policy lẫn trạng thái. Đối chiếu hash bản sinh với `before.json`. Chuyển riêng ba gói mới ra khỏi vùng khám phá khi cần gỡ. Không chép đè thư mục skill hoặc cấu hình toàn bộ.
