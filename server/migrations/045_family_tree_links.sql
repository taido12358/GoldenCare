-- Golden Memories — liên kết cây dòng họ với Lịch và Kỷ niệm (ADR-0016, TASK-046).
--   * calendar_events.person_id        : sự kiện gắn với một người trên cây (giỗ, sinh nhật)
--   * calendar_events.auto_generated   : 1 = do hệ thống đồng bộ từ cây (chỉ loại này được tự cập nhật/xoá khi người thay đổi)
--   * memory_persons                   : kỷ niệm ↔ người trên cây (nhiều–nhiều)
-- Idempotent (migration chạy lại mỗi lần khởi động API): kiểm information_schema trước khi ALTER.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns WHERE table_schema=@db AND table_name='calendar_events' AND column_name='person_id');
SET @sql := IF(@needs, 'ALTER TABLE calendar_events ADD COLUMN person_id VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns WHERE table_schema=@db AND table_name='calendar_events' AND column_name='auto_generated');
SET @sql := IF(@needs, 'ALTER TABLE calendar_events ADD COLUMN auto_generated TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics WHERE table_schema=@db AND table_name='calendar_events' AND index_name='idx_events_person');
SET @sql := IF(@needs, 'ALTER TABLE calendar_events ADD INDEX idx_events_person (person_id, event_type)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.table_constraints WHERE table_schema=@db AND table_name='calendar_events' AND constraint_name='fk_events_person');
SET @sql := IF(@needs, 'ALTER TABLE calendar_events ADD CONSTRAINT fk_events_person FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS memory_persons (
  memory_id   VARCHAR(36) NOT NULL,
  person_id   VARCHAR(36) NOT NULL,
  created_by  VARCHAR(36) NULL,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (memory_id, person_id),
  INDEX idx_memory_persons_person (person_id),
  FOREIGN KEY (memory_id)  REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (person_id)  REFERENCES persons(id)  ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
