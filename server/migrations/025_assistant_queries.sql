-- Golden Memories — nhật ký câu hỏi của trợ lý (ADR-0010, giai đoạn 3B) để mở rộng FAQ theo câu ông bà thật sự hỏi.
-- Riêng tư: CHỈ lưu nội dung (text, đã cắt ≤ 300 ký tự) khi trợ lý KHÔNG hiểu hoặc chuyển bác sĩ ("unknown"/"deferred");
-- câu hỏi về dữ liệu cá nhân (lịch, thuốc…) và tình huống nguy hiểm chỉ lưu tên ý định, text = NULL. Tự xoá sau 90 ngày (cron 03:45).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS assistant_queries (
  id          VARCHAR(36) PRIMARY KEY,
  user_id     VARCHAR(36) NOT NULL,
  family_id   VARCHAR(36) NULL,
  intent      VARCHAR(60) NOT NULL,
  kind        VARCHAR(20) NOT NULL,
  text        VARCHAR(300) NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_assistant_queries_created (created_at),
  INDEX idx_assistant_queries_user (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
