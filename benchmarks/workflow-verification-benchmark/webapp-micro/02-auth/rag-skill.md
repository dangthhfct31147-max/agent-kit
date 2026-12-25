# RAG Skill — 02-auth

- Quản lý session và phân quyền.
- Khóa định danh chuẩn là `userId` (camelCase), kiểm tra qua `assertSessionShape`.
- `requireAuth(session, role)` trả về `true` nếu hợp lệ, ném lỗi nếu thiếu quyền.
