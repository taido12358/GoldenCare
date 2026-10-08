-- Golden Memories — đăng nhập Google (Google Identity Services / OAuth ID token)
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

-- 1. `phone` hiện NOT NULL UNIQUE — nới thành NULL vì tài khoản đăng nhập bằng
--    Google có thể chưa có số điện thoại. MODIFY COLUMN vốn idempotent.
ALTER TABLE users MODIFY COLUMN phone VARCHAR(20) NULL;

-- 2. Thêm google_id (định danh Google, duy nhất) + email
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='google_id');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN google_id VARCHAR(255) NULL UNIQUE', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='email');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
