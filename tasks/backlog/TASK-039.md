# TASK-039

## Title

Backend: API người trong gia phả — CRUD, phân quyền, riêng tư, xoá mềm, nhật ký

## Goal

Quản lý "người" trên cây: tạo/xem/sửa/xoá mềm/khôi phục, với phân quyền theo dòng họ và nhánh và chính sách hiển thị tối thiểu cho người đang sống.

## Scope

- Router mới `server/src/routes/familyTree.ts` mount `/v1/family-groups/:gid` (dùng `requireAuth`, `requireGroupAccess`, `requireGroupRole` có sẵn trong `middleware/auth.ts`):
  - `GET /:gid/persons?search=&family_id=&page=&limit=` (phân trang bắt buộc, tìm không dấu theo `display_name`/`alias_names`), `GET /:gid/persons/:pid`.
  - `POST /:gid/persons`, `PATCH /:gid/persons/:pid`, `DELETE /:gid/persons/:pid` (xoá mềm), `POST /:gid/persons/:pid/restore`.
- Kiểm tra đầu vào: ngày thiếu (`*_precision`), ngày âm lịch hợp lệ (dùng `server/src/utils/lunarCalendar.ts`), `death_date ≥ birth_date`, độ dài tên/ghi chú, `gender` hợp lệ, `avatar_url` chỉ nhận file của chính người gọi (`findOwnUpload` — tái dùng, chống SSRF/IDOR như F-018).
- Quyền (theo D-TREE-2): xem = thành viên dòng họ; tạo/sửa/xoá = `group_admin` hoặc quản trị gia đình (`family_members.role='admin'`) của `family_id` chứa người đó (người không gắn nhánh: chỉ `group_admin`); chính chủ (nút liên kết `user_id`) sửa được `bio`/ảnh/liên lạc của mình.
- Riêng tư (D-TREE-3): hàm `redactPerson(person, viewer)` — người đang sống: ẩn ngày sinh đầy đủ (chỉ năm), ẩn liên lạc với người ngoài nhánh/không phải chính chủ; người đã mất hiển thị đầy đủ trong dòng họ.
- Mọi thay đổi ghi `person_audit_log` (trước/sau, người sửa); không bao giờ ghi mật khẩu/token.
- Cờ `FAMILY_TREE_ENABLED` tắt → 404 cho toàn bộ route cây.

## Dependencies

**Chặn bởi** TASK-038. **Chặn** TASK-040, 042, 043, 044.

## Affected Modules

`server/src/routes/familyTree.ts` (mới), `server/src/services/familyTree/` (mới: `persons.ts`, `redact.ts`), `server/src/index.ts` (mount), `server/src/middleware/auth.ts` (nếu cần helper quyền nhánh), `docs/api/openapi/openapi.yaml`.

## Acceptance Criteria

- Test **A-vs-B**: người dùng dòng họ B không đọc/sửa/xoá được người của dòng họ A qua mọi route `:gid/:pid` (404/403); quản trị nhánh X không sửa được người của nhánh Y.
- Thành viên thường xem được danh sách nhưng nhận 403 khi tạo/sửa/xoá; người đang sống bị che ngày sinh đầy đủ với người ngoài nhánh; người đã mất không bị che.
- Xoá mềm không xoá cạnh quan hệ; khôi phục trả lại đúng; xoá người có tài khoản liên kết không xoá tài khoản.
- Ngày thiếu/âm lịch nhập và đọc ra đúng; dữ liệu sai → 400 với thông báo tiếng Việt.
- `tsc` sạch, toàn bộ test hiện có xanh.

## Testing

Test route kiểu `tests/aiPhoto.test.ts` (mock DB) cho quyền/validation + một lượt kiểm thử với MySQL tạm cho SQL thật (tìm kiếm, phân trang).

## Documentation

OpenAPI + `docs/project/family-tree-plan.md`.

## Status

IMPLEMENTED (2026-10-06) — xem commit; verify trên MySQL tạm + test tự động
