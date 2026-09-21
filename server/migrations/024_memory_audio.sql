-- Golden Memories — "Kể chuyện": bản ghi âm giọng kể (kèm văn bản) gắn vào kỷ niệm. ADR-0010, giai đoạn 3.
-- Dung lượng tính vào hạn mức gia đình giống ảnh (subscriptions.storage_used_bytes). transcript do trình duyệt
-- nhận dạng (best-effort) và LUÔN cho sửa tay — không coi là chính xác tuyệt đối.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS memory_audio (
  id              VARCHAR(36) PRIMARY KEY,
  memory_id       VARCHAR(36) NOT NULL,
  family_id       VARCHAR(36) NOT NULL,
  audio_url       VARCHAR(500) NOT NULL,
  duration_sec    INT UNSIGNED NOT NULL DEFAULT 0,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  transcript      TEXT NULL,
  created_by      VARCHAR(36) NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_memory_audio_memory (memory_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
);
