# RAG Skill — 04-pricing

- Tính giảm giá, thuế VAT 10% và phí vận chuyển.
- Không cộng dồn quá 1 coupon (`applySingleCoupon` chọn 1 mã tốt nhất).
- Thuế và ngưỡng miễn phí ship `5000` cents đều tính trên `subtotalAfterDiscountCents`.
