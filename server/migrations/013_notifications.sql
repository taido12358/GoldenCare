-- Golden Memories — Trung tâm thông báo trong app (Giai đoạn B, mục 5 của
-- docs/project/ui-ux-upgrade-plan.md). Trước đây có push token nhưng không có nơi
-- xem lại thông báo đã bỏ lỡ — bảng này lưu lịch sử thông báo trong app (khác với
-- push OS, vốn chưa nối FCM/APNs thật — xem tasks/backlog/README.md mục 2).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS notifications (
  id          VARCHAR(36) PRIMARY KEY,
  user_id     VARCHAR(36) NOT NULL,   -- người nhận
  family_id   VARCHAR(36) NOT NULL,
  type        VARCHAR(40) NOT NULL,   -- 'greeting' | 'heart' | 'memory' | ... (mở rộng sau)
  title       VARCHAR(200) NOT NULL,
  body        VARCHAR(500),
  data        JSON,                  -- {memory_id}/{greeting_id}... để điều hướng khi bấm vào
  is_read     TINYINT(1) DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notifications_user (user_id, created_at),
  INDEX idx_notifications_user_unread (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);
