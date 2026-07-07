-- Golden Memories — role quản trị hệ thống (admin) + thống kê truy cập (analytics).
-- - users.is_admin      : quản trị TOÀN HỆ THỐNG (khác `family_members.role='admin'` là quản trị 1 gia đình)
-- - users.is_locked     : khóa tài khoản (admin thao tác) — chặn đăng nhập/refresh token
-- - users.last_active_at: lần hoạt động gần nhất (cập nhật throttle từ middleware)
-- - visit_logs          : lượt truy cập web/app — kind='visit' (mở web/app), kind='activity' (gọi API)
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='is_admin');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='is_locked');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN is_locked TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='last_active_at');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN last_active_at TIMESTAMP NULL DEFAULT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS visit_logs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     VARCHAR(36) NULL,
  platform    ENUM('web','app') NOT NULL DEFAULT 'web',
  kind        ENUM('visit','activity') NOT NULL DEFAULT 'visit',
  path        VARCHAR(255) NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_visit_created (created_at),
  INDEX idx_visit_platform (platform, kind, created_at),
  INDEX idx_visit_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
