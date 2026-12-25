# RAG Skill — 05-cart

- Quản lý trạng thái giỏ hàng (`store.mjs`) và event bus (`events.mjs`).
- Mỗi lần thêm/xóa sản phẩm phải phát sự kiện `cart:updated` với payload `{ itemCount, subtotalCents }`.
- Giá sản phẩm lấy từ catalog qua `getProduct`, tính toán bằng số nguyên cents.
