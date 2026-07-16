-- Golden Memories — ảnh viên/vỉ thuốc đính vào lịch uống. Ông bà nhận diện "viên màu hồng"
-- dễ hơn nhiều so với đọc tên thuốc — hiển thị ở card thuốc và màn nhắc uống của ông bà.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='medications' AND column_name='photo_url');
SET @sql := IF(@needs,
  'ALTER TABLE medications ADD COLUMN photo_url VARCHAR(500) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
