# RAG Skill — 03-storefront-ui

- Module giao diện gắn kết (4 file code): `badge.mjs`, `navbar.mjs`, `summary.mjs`, `form.mjs`.
- Navbar và checkout modal nằm cùng module nên luôn kiểm soát trực tiếp `z-index (40 < 60)` và DOM ID (`hdr-*`, `chk-*`).
- Định dạng tiền qua `formatCentsToUsd`, lắng nghe `cart:updated` qua `assertCartEvent`.
