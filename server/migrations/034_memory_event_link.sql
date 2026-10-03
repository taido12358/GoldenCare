-- Golden Memories — Liên kết kỷ niệm ↔ sự kiện lịch.
-- Thêm event_id FK vào memories để 1 kỷ niệm có thể gắn với 1 sự kiện calendar,
-- cho phép: calendar hiển thị dot kỷ niệm, event detail liệt kê memories liên quan,
-- create memory pre-fill từ event. ON DELETE SET NULL để không mất kỷ niệm khi xoá sự kiện.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

ALTER TABLE memories
  ADD COLUMN IF NOT EXISTS event_id VARCHAR(36) NULL DEFAULT NULL AFTER family_id;

-- Index để query nhanh "memories linked to event X"
CREATE INDEX IF NOT EXISTS idx_memories_event ON memories (event_id);

-- FK: xoá sự kiện → event_id trở về NULL, không mất kỷ niệm
ALTER TABLE memories
  ADD CONSTRAINT IF NOT EXISTS fk_memories_event
  FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE SET NULL;
