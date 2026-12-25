# RAG Skill — 02-commerce-core

- Module thương mại gắn kết (4 file code): `products.mjs`, `pricing.mjs`, `cart.mjs`, `checkout.mjs`.
- Giảm giá, thuế 10% và ngưỡng miễn phí ship `5000` cents nằm cùng module với `checkout.mjs` nên không bị mù RAG liên file.
- Khóa cứng contract: `assertMoneyCents`, `assertCartEvent`, `assertSessionShape`, `assertOrderTotals`.
