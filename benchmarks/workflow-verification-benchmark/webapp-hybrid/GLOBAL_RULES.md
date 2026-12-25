# GLOBAL_RULES — Mini Storefront & Cart Checkout (Hybrid Architecture)

Các quy tắc bắt buộc áp dụng cho toàn bộ trang web và mọi module:

1. **Đơn vị tiền tệ (`integer cents`)**: Mọi giá trị tiền tệ được lưu trữ, truyền giữa các module và tính toán bằng số nguyên `cents` (ví dụ `$19.99` -> `1999`). Chỉ định dạng sang chuỗi USD (`$19.99`) tại tầng render UI cuối cùng.
2. **Định danh người dùng (`userId`)**: Đối tượng session và payload liên quan đến tài khoản phải dùng đúng key `userId` (camelCase), không dùng `user_id` hay `uid`.
3. **Thứ tự giảm giá, thuế và phí vận chuyển**:
   - Không được cộng dồn quá 1 coupon cho một đơn hàng.
   - Áp dụng giảm giá trước khi tính thuế (`tax = Math.round(subtotalAfterDiscount * 0.10)`).
   - Miễn phí vận chuyển khi `subtotalAfterDiscount >= 5000` cents; ngược lại phí ship cố định là `500` cents.
4. **Sự kiện giỏ hàng (`cart:updated`)**: Khi giỏ hàng thay đổi, event bus phát đúng tên sự kiện `cart:updated` với payload `{ itemCount, subtotalCents }`.
5. **Quy ước tầng hiển thị UI & DOM ID**:
   - Navbar cố định ở `z-index: 40`.
   - Checkout modal cố định ở `z-index: 60` (modal luôn nổi trên navbar).
   - Mỗi component dùng tiền tố ID riêng: header badge `#hdr-cart-badge`, checkout total `#chk-total`. Không dùng ID chung chung trùng lặp.
6. **Tuân thủ contract**: Tất cả giao tiếp chéo giữa các module phải vượt qua các validator trong `contracts/contracts.mjs`.
