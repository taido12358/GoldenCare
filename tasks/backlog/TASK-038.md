# TASK-038

## Title

Backend: migration cây dòng họ — `persons`, `person_parents`, `person_unions`, `person_claims`

## Goal

Tạo nền dữ liệu cho cây dòng họ theo ADR-0016 mà **không đổi bảng cũ nào**, an toàn trên DB production (đang có người dùng thật) và chạy lại được nhiều lần (migration hiện chạy lại mỗi lần khởi động API).

## Scope

- `server/migrations/044_family_tree.sql` (idempotent, `CREATE TABLE IF NOT EXISTS`):
  - `persons`: các cột theo ADR-0016; `family_group_id` FK → `family_groups` (ON DELETE CASCADE), `family_id` NULL FK → `families` (ON DELETE SET NULL), `user_id` NULL (UNIQUE theo `(family_group_id, user_id)` — một tài khoản chỉ là một nút trong 1 dòng họ), `deleted_at` (xoá mềm), chỉ mục `(family_group_id, deleted_at)`, `(family_group_id, display_name)`, `(family_group_id, family_id)`.
  - `person_parents(child_id, parent_id, kind)`: PK `(child_id, parent_id)`, chỉ mục ngược `(parent_id)`, CHECK `child_id <> parent_id`.
  - `person_unions(id, person_a_id, person_b_id, kind, started_at, ended_at, end_reason)`: chuẩn hoá `person_a_id < person_b_id`, UNIQUE `(person_a_id, person_b_id, started_at)`, CHECK a ≠ b.
  - `person_claims(id, person_id, user_id, status ENUM('pending','approved','rejected'), decided_by, created_at, decided_at)`.
  - `person_audit_log(id, family_group_id, person_id NULL, actor_user_id, action, before_json, after_json, created_at)` (nhật ký sửa — phục vụ khôi phục và truy vết).
- **Thử trước trên MySQL 8 tạm** (cờ `--collation-server=utf8mb4_unicode_ci` như production; chạy 2 lần liên tiếp) — bài học từ ngày 2026-10-06: migration lỗi sẽ chặn API khởi động.
- Cờ `FAMILY_TREE_ENABLED` trong `server/src/config/features.ts` (mặc định tắt), lộ qua `GET /auth/config` (`family_tree: boolean`) như `payments_enabled`.
- Ghi chú cột/ràng buộc vào `docs/architecture/` (sơ đồ DB) nếu có.

## Dependencies

**Chặn bởi** TASK-036 (quyết định D-TREE-1…4). **Chặn** TASK-039, 040, 042.

## Affected Modules

`server/migrations/044_family_tree.sql` (mới), `server/src/config/features.ts`, `server/src/routes/auth.ts` (`/config`), `server/tests/` (test migration bằng MySQL thật, không mock).

## Acceptance Criteria

- Migration chạy 2 lần liên tiếp trên MySQL 8 sạch **và** trên bản sao dữ liệu production không lỗi, không đổi dữ liệu cũ.
- Xoá một dòng họ xoá luôn `persons` (cascade); xoá một nhánh chỉ làm `family_id` thành NULL, không mất người.
- Các CHECK/UNIQUE chặn được: người là cha/mẹ của chính mình, cặp vợ chồng trùng, cùng cặp ở thứ tự đảo.
- Cờ tắt → API trả 404/503 "tính năng chưa bật" ở mọi route cây (xem TASK-039).

## Testing

Chạy migration trên container MySQL 8 tạm trên VPS qua SSH tunnel (quy trình đã dùng cho migration 040–043); chèn dữ liệu mẫu bằng SQL kiểm tra từng ràng buộc.

## Documentation

`docs/project/family-tree-plan.md` (đánh dấu tiến độ), sơ đồ DB.

## Status

IMPLEMENTED (2026-10-06) — xem commit; verify trên MySQL tạm + test tự động
