-- Golden Memories — phạm vi chia sẻ sức khỏe cho mô hình gia đình 2 cấp (ADR-0012, TASK-017).
-- 'family' (mặc định, hành vi hiện tại không đổi) = chỉ nhánh mình xem được.
-- 'group'  = cả dòng họ (mọi nhánh cùng family_group_id) xem được — chỉ có ý nghĩa khi share_health=1;
--            KHÔNG đổi ý nghĩa users.share_health (vẫn là công tắc tổng bật/tắt).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='health_share_scope');
SET @sql := IF(@needs,
  "ALTER TABLE users ADD COLUMN health_share_scope ENUM('family','group') NOT NULL DEFAULT 'family'", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
