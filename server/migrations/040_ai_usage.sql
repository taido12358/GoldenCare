-- Golden Memories — theo dõi lượt dùng & chi phí AI (OpenRouter), ADR-0015 / docs/project/ai-integration-plan.md.
-- Chỉ lưu đếm + chi phí, KHÔNG lưu nội dung (ảnh/giọng/văn bản). Dọn bản ghi > 90 ngày bằng cron 03:00.
-- Không đặt khoá ngoại: xoá gia đình/người dùng không bị chặn bởi sổ chi phí.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS ai_usage (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  family_id  VARCHAR(36) NULL,
  user_id    VARCHAR(36) NULL,
  feature    VARCHAR(20) NOT NULL,                  -- stt | photo | greeting | digest
  model      VARCHAR(100) NULL,
  status     ENUM('ok','error','blocked') NOT NULL DEFAULT 'ok',
  units      INT UNSIGNED NOT NULL DEFAULT 1,       -- stt: giây âm thanh; còn lại: số lượt
  cost_usd   DECIMAL(10,5) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ai_usage_family_day (family_id, feature, created_at),
  INDEX idx_ai_usage_created (created_at)
);
