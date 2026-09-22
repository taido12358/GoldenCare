-- Golden Memories — phạm vi hiển thị nội dung cho mô hình gia đình 2 cấp (ADR-0011, TASK-014).
-- 'family' (mặc định, hành vi hiện tại không đổi) = chỉ riêng gia đình nhỏ tạo ra nội dung.
-- 'group'  = cả dòng họ (mọi families cùng family_group_id) đều xem được — vd giỗ tổ, họp mặt.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='memories' AND column_name='visibility_scope');
SET @sql := IF(@needs,
  "ALTER TABLE memories ADD COLUMN visibility_scope ENUM('family','group') NOT NULL DEFAULT 'family'", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='memories' AND column_name='family_group_id');
SET @sql := IF(@needs,
  'ALTER TABLE memories ADD COLUMN family_group_id VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='memories' AND index_name='idx_memories_group_scope');
SET @sql := IF(@needs,
  "CREATE INDEX idx_memories_group_scope ON memories (family_group_id, visibility_scope)", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.table_constraints
  WHERE table_schema=@db AND table_name='memories' AND constraint_name='fk_memories_group');
SET @sql := IF(@needs,
  'ALTER TABLE memories ADD CONSTRAINT fk_memories_group FOREIGN KEY (family_group_id) REFERENCES family_groups(id)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='visibility_scope');
SET @sql := IF(@needs,
  "ALTER TABLE calendar_events ADD COLUMN visibility_scope ENUM('family','group') NOT NULL DEFAULT 'family'", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='family_group_id');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN family_group_id VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='calendar_events' AND index_name='idx_events_group_scope');
SET @sql := IF(@needs,
  "CREATE INDEX idx_events_group_scope ON calendar_events (family_group_id, visibility_scope)", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.table_constraints
  WHERE table_schema=@db AND table_name='calendar_events' AND constraint_name='fk_events_group');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD CONSTRAINT fk_events_group FOREIGN KEY (family_group_id) REFERENCES family_groups(id)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
