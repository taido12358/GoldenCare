-- Golden Memories — liên kết lời chúc với sự kiện lịch (greetings ↔ calendar_events)
-- event_id FK → calendar_events(id) ON DELETE SET NULL: xoá sự kiện không mất lời chúc.
-- Idempotent: dùng stored procedure kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN/INDEX/FK.

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_greeting_event_link;

CREATE PROCEDURE gm_add_greeting_event_link()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND COLUMN_NAME = 'event_id'
  ) THEN
    ALTER TABLE greetings ADD COLUMN event_id VARCHAR(36) NULL DEFAULT NULL AFTER family_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND INDEX_NAME = 'idx_greetings_event'
  ) THEN
    ALTER TABLE greetings ADD INDEX idx_greetings_event (event_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND CONSTRAINT_NAME = 'fk_greetings_event'
  ) THEN
    ALTER TABLE greetings
      ADD CONSTRAINT fk_greetings_event
      FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE SET NULL;
  END IF;
END;

CALL gm_add_greeting_event_link();
DROP PROCEDURE IF EXISTS gm_add_greeting_event_link;
