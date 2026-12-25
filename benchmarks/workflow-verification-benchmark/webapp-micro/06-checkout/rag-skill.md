# RAG Skill — 06-checkout

- Xác thực request checkout (`validator.mjs`) và tạo đơn hàng (`submit.mjs`).
- Gọi `requireAuth` và kiểm tra `session.userId`.
- Thứ tự bắt buộc: áp tối đa 1 coupon -> tính thuế 10% và ngưỡng miễn phí ship 5000 cents trên `subtotalAfterDiscountCents`.
- Kiểm tra toàn bộ đơn hàng bằng `assertOrderTotals`.
