-- Golden Memories — liên kết kỷ niệm với sự kiện lịch (memories ↔ calendar_events)
-- event_id FK → calendar_events(id) ON DELETE SET NULL: xoá sự kiện không mất kỷ niệm.
-- Idempotent: dùng stored procedure kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN/INDEX/FK
-- (MySQL không hỗ trợ ALTER TABLE ... ADD COLUMN IF NOT EXISTS).

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_memory_event_link;

CREATE PROCEDURE gm_add_memory_event_link()
BEGIN
  -- Thêm cột event_id nếu chưa có
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memories' AND COLUMN_NAME = 'event_id'
  ) THEN
    ALTER TABLE memories ADD COLUMN event_id VARCHAR(36) NULL DEFAULT NULL AFTER family_id;
  END IF;

  -- Thêm index nếu chưa có
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memories' AND INDEX_NAME = 'idx_memories_event'
  ) THEN
    ALTER TABLE memories ADD INDEX idx_memories_event (event_id);
  END IF;

  -- Thêm FK nếu chưa có
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memories' AND CONSTRAINT_NAME = 'fk_memories_event'
  ) THEN
    ALTER TABLE memories
      ADD CONSTRAINT fk_memories_event
      FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE SET NULL;
  END IF;
END;

CALL gm_add_memory_event_link();

DROP PROCEDURE IF EXISTS gm_add_memory_event_link;
