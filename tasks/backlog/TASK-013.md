# TASK-013

## Title

Migration DB: mô hình gia đình 2 cấp — `family_groups` + `group_members` + backfill

## Goal

Thêm tầng "dòng họ" (`family_groups`) phía trên `families` hiện có (giữ nguyên vai trò "gia đình nhỏ"), không đổi FK ở bất kỳ bảng nghiệp vụ nào (`memories`, `events`, `health_*`, `subscriptions`, `wishes`...). Backfill dữ liệu thật (kể cả production, xem `server/STATUS.md`) sao cho mỗi `families` hiện có tự động thuộc 1 `family_groups` mới, không mất dữ liệu.

Quyết định kiến trúc đầy đủ: [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md). Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md).

## Scope

- Migration mới `server/migrations/026_family_groups.sql`:
  - `CREATE TABLE family_groups` (id, name, invite_code, subscription_plan, storage_quota, subscription_owner_id, created_at).
  - `ALTER TABLE families ADD COLUMN family_group_id VARCHAR(36) NULL` (FK → `family_groups.id`), `ADD COLUMN status ENUM('active','archived') NOT NULL DEFAULT 'active'`.
  - `CREATE TABLE group_members` (group_id, user_id, role ENUM('group_admin','group_elder','group_member'), joined_at).
  - `ALTER TABLE family_members ADD COLUMN status ENUM('active','left') NOT NULL DEFAULT 'active'`, `ADD COLUMN left_at TIMESTAMP NULL`.
- Script/migration backfill: với mỗi `families` hiện có → tạo 1 `family_groups` (copy `name`/`subscription_plan`/quota liên quan nếu có), set `families.family_group_id`; với mỗi `family_members.role='admin'` của family đó → thêm row `group_members` role=`group_admin` cùng `user_id`.
- Sau backfill: đổi `families.family_group_id` sang `NOT NULL` (migration thứ 2 hoặc cùng file, tuỳ an toàn khi chạy trên production đang có dữ liệu).
- Đồng bộ `db/001_schema.sql` (dùng cho Docker dev nhanh) cho khớp schema mới.
- **Không** đổi bất kỳ route backend nào ở bước này — chỉ migration.

## Dependencies

Không phụ thuộc task nào trước đó. **Chặn** TASK-014 (backend cần bảng này tồn tại mới viết được role resolution/API).

## Affected Modules

`server/migrations/`, `db/001_schema.sql`. Không đụng `src/`, `web/` code.

## Acceptance Criteria

- Migration chạy sạch trên DB dev trống (`npm run migrate`).
- Migration chạy sạch trên bản sao DB production thật (có ít nhất 1 user/family thật — xem `server/STATUS.md`) mà **không mất dữ liệu**, `families.family_group_id` không NULL sau backfill.
- Không có FK nào ở `memories`/`events`/`health_*`/`subscriptions`/`wishes` bị đổi.
- `db/001_schema.sql` khớp với migration mới (dev nhanh qua Docker vẫn tạo đúng schema).

## Testing

- Chạy `npm run migrate` trên DB dev trống, kiểm tra `DESCRIBE family_groups`, `DESCRIBE group_members`, `DESCRIBE families`, `DESCRIBE family_members`.
- **Bắt buộc** trước khi verify: chạy thử trên **bản sao** DB production (không chạy thẳng lên production thật) để chắc backfill không lỗi với dữ liệu thật hiện có.

## Documentation

Không cần cập nhật `docs/project/requirements.md` ở task này (chỉ migration, chưa đổi hành vi API) — cập nhật cùng lúc với TASK-014.

## Status

**IMPLEMENTED — chưa verify thật trên bản sao DB production.** Migration `026_family_groups.sql` viết xong (idempotent, dùng stored procedure tạm để backfill qua cursor, tự DROP sau khi chạy). Đã đồng bộ `db/001_schema.sql` + `db/002_seed.sql` + `server/seeds/002_sample_users.sql` + `server/src/scripts/seedFakeUsers.ts` (đều phải tạo kèm `family_groups`/`group_members` vì `families.family_group_id` giờ NOT NULL). Môi trường làm việc không có MySQL cục bộ để tự chạy `npm run migrate` — **chưa chạy thử trên DB dev trống lẫn bản sao DB production thật** như Acceptance Criteria yêu cầu. Cần người dùng (hoặc lần deploy tới, autodeploy tự backup trước khi chạy migration mới — xem `deploy/autodeploy/README.md`) xác nhận migration chạy sạch trước khi coi VERIFIED.
