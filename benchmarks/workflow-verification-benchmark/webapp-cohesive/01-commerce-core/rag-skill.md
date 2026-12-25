# RAG Skill — 01-commerce-core

- Gom toàn bộ luồng thương mại cốt lõi trong cùng một module: catalog (`products.mjs`), pricing (`pricing.mjs`), cart (`cart.mjs`), checkout (`checkout.mjs`).
- Tiền tệ luôn là số nguyên cents; không cộng dồn quá 1 coupon; thuế 10% và miễn phí ship `>= 5000` cents tính trên `subtotalAfterDiscountCents`.
- Event giỏ hàng chuẩn: `cart:updated` với `{ itemCount, subtotalCents }`.
