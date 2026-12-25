# RAG Skill — 01-auth-and-tokens

- Foundation module (4 file code): `tokens.mjs`, `styles.css`, `session.mjs`, `guard.mjs`.
- Luôn tuân thủ `contracts/contracts.mjs` (`assertSessionShape`).
- Tiền tệ format qua `formatCentsToUsd(cents)`, khóa định danh là `userId`.
- Giữ `Z_INDEX.navbar (40) < Z_INDEX.checkoutModal (60)` và prefix `hdr-`, `chk-`.
