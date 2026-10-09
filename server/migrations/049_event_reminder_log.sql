-- Golden Memories — nhật ký nhắc "sắp đến ngày" (nhắc trước N ngày theo calendar_events.remind_days_before).
-- Mỗi (sự kiện, ngày xảy ra, người nhận) chỉ nhắc đúng 1 lần: UNIQUE chặn nhắc lặp khi cron chạy lại.
-- Chỉ TẠO BẢNG MỚI, không đụng dữ liệu cũ. Idempotent: CREATE TABLE IF NOT EXISTS.
-- Không có khoá ngoại: xoá sự kiện/người dùng không bị chặn bởi nhật ký; dọn nhật ký cũ bằng cron.

USE golden_memories;

CREATE TABLE IF NOT EXISTS event_reminder_log (
  event_id        VARCHAR(36) NOT NULL,
  occurrence_date DATE        NOT NULL,
  user_id         VARCHAR(36) NOT NULL,
  created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, occurrence_date, user_id),
  KEY idx_event_reminder_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
