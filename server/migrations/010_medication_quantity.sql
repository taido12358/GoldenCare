-- Golden Memories — theo dõi số lượng thuốc còn lại: nhập tổng số liều khi tạo lịch,
-- trừ dần mỗi lần đánh dấu 'taken', con cháu thấy cảnh báo khi sắp hết để mua thêm.
-- NULL = không theo dõi số lượng (mặc định, giữ hành vi cũ).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='medications' AND column_name='quantity_total');
SET @sql := IF(@needs,
  'ALTER TABLE medications ADD COLUMN quantity_total INT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='medications' AND column_name='quantity_remaining');
SET @sql := IF(@needs,
  'ALTER TABLE medications ADD COLUMN quantity_remaining INT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
