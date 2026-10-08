-- Golden Memories — tách quyền "chỉ xem báo cáo" ra khỏi quyền quản trị hệ thống đầy đủ.
-- - users.can_view_reports: xem được GET /v1/admin/overview + GET /v1/admin/users (danh sách),
--   KHÔNG khoá/mở khoá tài khoản, KHÔNG cấp/thu quyền admin (PATCH /v1/admin/users/:id vẫn chỉ
--   is_admin=1 mới gọi được). is_admin=1 tự động có luôn quyền xem báo cáo (không cần bật riêng).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='can_view_reports');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN can_view_reports TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
