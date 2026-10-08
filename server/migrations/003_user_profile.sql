-- Golden Memories — hồ sơ người dùng: ngày sinh (tính tuổi tự động cho BMI/TDEE)
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='birth_date');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN birth_date DATE NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
