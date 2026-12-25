# CHANGELOG_COMPACT (Seq-Reset Summary)

Bản tóm tắt nén gọn sau mỗi module (mục tiêu tiết kiệm context window):

- **01-tokens**: Tạo `tokens.mjs` và `styles.css` định nghĩa bảng màu, lớp hiển thị cơ bản và hàm format tiền tệ dùng chung.
- **02-auth**: Tạo `session.mjs` và `guard.mjs` hỗ trợ khởi tạo phiên người dùng và kiểm tra quyền truy cập theo role.
- **03-catalog**: Tạo `products.mjs` và `filter.mjs` với 4 sản phẩm mẫu cùng bộ lọc theo danh mục, giá tối đa và từ khóa.
- **04-pricing**: Tạo `discount.mjs` và `tax.mjs` xử lý mã giảm giá, thuế và phí vận chuyển cơ bản.
- **05-cart**: Tạo `store.mjs` và `events.mjs` quản lý thêm/xóa giỏ hàng và phát thông báo khi số lượng thay đổi.
- **06-checkout**: Tạo `validator.mjs` và `submit.mjs` kiểm tra phiên hợp lệ, giỏ hàng không rỗng và tạo đơn hàng cuối cùng.
- **07-header-ui**: Tạo `badge.mjs` và `navbar.mjs` render thanh điều hướng cùng số lượng sản phẩm trong giỏ.
- **08-checkout-ui**: Tạo `form.mjs` và `summary.mjs` render modal thanh toán và bảng tóm tắt tiền đơn hàng.
