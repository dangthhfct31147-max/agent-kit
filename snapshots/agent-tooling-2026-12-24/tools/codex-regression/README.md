# Kiểm hồi quy trong Codex

Áp dụng khi được giao sửa sản phẩm. Mục tiêu là để lần chạy test kế tiếp bắt được lỗi cũ, kể cả khi người sửa không có lịch sử chat. Mỗi dự án giữ test và lệnh kiểm riêng. Danh mục này cung cấp điều kiện kiểm dùng lại.

## Từ lỗi đến ca kiểm của dự án

1. Xác nhận checkout, bản chạy, thao tác, kết quả mong đợi và phạm vi đã giao. Đọc test gần nhất. Chốt trước mức cần đạt và điều kiện bắt buộc. Giữ nguyên nếu người dùng chỉ yêu cầu đánh giá.
2. Dùng `tdd` cho ca tái hiện nhỏ nhất. Dùng dữ liệu giả hoặc đã khử thông tin riêng. Chạy trên bản cũ, xác nhận sai đúng lý do. Thêm ca gần giống nhưng phải tiếp tục hoạt động. Nếu lỗi chưa tái hiện được, ghi thiếu gì và không bịa kết quả.
3. Sửa nguyên nhân trong phạm vi. Chạy lại ca cũ và đối chứng, rồi bộ liên quan. Đặt test cạnh test hiện có để lệnh chuẩn tự chạy lại. Khi hành vi thay đổi, đồng bộ tài liệu và script. Nếu dự án chưa có bộ test, ưu tiên kiểm thử tối thiểu bằng công cụ có sẵn. Nếu chỉ kiểm thủ công được, ghi thao tác, mong đợi, thực tế và điều kiện chạy lại vào tài liệu kiểm thử của dự án.
4. Với ứng dụng, dùng `verify-app-flow` trên bản đích. Với tối ưu dùng `optimize-with-baseline`. Với so sánh skill dùng `compare-skill-runs`. Nếu phát hiện lỗi cùng phạm vi khi kiểm, thêm ca rồi sửa lại trong ngân sách. Giữ ca trượt, báo chặn nếu cần quyền hoặc phạm vi mới.
5. Đối chiếu bằng chứng bằng công cụ bên dưới. Báo từng mục tiêu, mức thực đạt, lệnh và giới hạn. Không tự sửa kho skill, lưu hội thoại, tạo lịch chạy hoặc đổi cài đặt toàn cục. Khi được yêu cầu phân tích lịch sử, theo [Build Partner](../../../.codex/skills/build-partner/SKILL.md).

## Chọn ca

- Nguồn, bản chạy và tích hợp gồm `workspace`, `runtime`, `scope`, `reuse`, `contract`, `config`.
- Sửa lỗi và bàn giao gồm `regression`, `docs`, `handoff`, `history`, `routing`, `benchmark`.
- Dữ liệu và quyền gồm `privacy`, `restore`, `permissions`, `identity`, `retry`, `path`.
- Trải nghiệm gồm `persist`, `media`, `offline`, `layout`, `export`, `failure`.

Xem [điều kiện từng ca](catalog.mjs) và [mẫu dữ liệu đạt và trượt](contracts/scenarios.test.mjs). Chọn các ca có liên quan trước khi chạy. Với ca ngoài danh mục, test dự án vẫn là căn cứ. Không tự ép kết quả vào mẫu không phù hợp. Không chép dữ liệu mẫu làm bằng chứng.

## Bốn mức bằng chứng

| Mức | Khi cần | Bằng chứng tích lũy |
|---|---|---|
| M1 đã triển khai | Ghi thay đổi | `change` trỏ đến diff hoặc kết quả đọc lại |
| M2 đã kiểm thử | Sửa mã | `test.pass` đúng, `test.ref` có lệnh và kết quả, các `facts` của ca đạt |
| M3 đã xác minh thực tế | Luồng người dùng, tích hợp, bản cài | `live.kind` bằng `real`, `live.pass` đúng và `live.ref` chỉ rõ bản đích và quan sát thực tế |
| M4 đã chứng minh hiệu quả | Khẳng định cải thiện | Thêm `metric` có `name`, `before`, `after`, `direction` là `lower` hoặc `higher`, `sameConditions` và `representative` đều đúng, `ref` trỏ tới phép đo. Kiểm các ca bảo toàn chức năng riêng. |

Đặt `target` theo yêu cầu, không hạ sau khi trượt. Với mục tiêu định lượng cụ thể, phải kiểm ngưỡng bằng test dự án. M4 chỉ kiểm hướng thay đổi. Chạy giả lập dùng `kind` bằng `mock`. Ghi `pass` bằng false khi đã chạy và trượt, bỏ trường khi chưa chạy. Lỗi bắt buộc ở một ca chặn cả nhóm. `missing` liệt kê cả các mức cao hơn mục tiêu. Không suy ra mức của toàn bộ sản phẩm từ một nhóm ca.

## Lệnh chạy

PowerShell dùng đường dẫn tuyệt đối từ mọi thư mục.

```powershell
$qa = 'C:/Users/LEGION/.agent-tooling/tools/codex-regression'
node "$qa/check.mjs" --list
node --test "$qa/contracts/acceptance.test.mjs" "$qa/contracts/scenarios.test.mjs"
```

Ví dụ giả lập sau phải dừng ở M2 và trả mã 1 vì chưa kiểm trên ứng dụng thật.

```powershell
'{"cases":[{"id":"media","target":3,"facts":{"playedMs":3000,"seek":true},"evidence":{"change":"diff video","test":{"pass":true,"ref":"fixture media"},"live":{"kind":"mock","pass":true,"ref":"simulator"}}}]}' | node "$qa/check.mjs"
```

Công cụ đọc JSON từ stdin, không chạy nội dung đầu vào, không lưu hồ sơ. Công cụ chỉ kiểm tính nhất quán. Người chạy phải xác minh các tham chiếu và giá trị từ đầu ra thật. Mỗi ID xuất hiện một lần trong nhóm. Chạy riêng từng bản hoặc môi trường. Xem [hợp đồng](contracts/README.md) cho mã thoát.

Nguồn ngày 24/12/2026 gồm các ca đã gặp trong lịch sử Codex về chọn checkout, tải tệp, phát video và đọc lịch sử nén, cùng ca biên được thiết kế thêm. Kiểm lại khi đổi định dạng lịch sử, Node, cách nạp hướng dẫn hoặc tiêu chí nghiệm thu của dự án.
