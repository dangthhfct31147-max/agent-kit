# RAG Skill — 08-checkout-ui

- Hiển thị form modal checkout (`form.mjs`) và tóm tắt giá tiền (`summary.mjs`).
- Modal dùng `Z_INDEX.checkoutModal` (60), phải cao hơn navbar (40).
- Dùng `formatCentsToUsd` để render số nguyên cents sang chuỗi USD tại `#chk-total`.
