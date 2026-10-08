-- Golden Memories — "Nhiệm vụ hôm nay" ở Trang chủ web (TASK-058).
-- task_acks: con cháu đánh dấu "đã nhắc / đã gọi" cho một nhiệm vụ trong ngày (nhắc ông bà uống thuốc,
-- gọi hỏi thăm khi ông bà báo mệt / cần gọi). Dùng CHUNG cho cả gia đình để nhiều con cháu không nhắc trùng.
-- Nhiệm vụ tự sinh từ dữ liệu thật (không lưu), chỉ lưu dấu đã nhắc theo (gia đình, khoá nhiệm vụ, ngày).
-- Idempotent: CREATE TABLE IF NOT EXISTS (migration chạy lại mỗi lần khởi động API).

USE golden_memories;

CREATE TABLE IF NOT EXISTS task_acks (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  family_id  VARCHAR(36)  NOT NULL,
  task_key   VARCHAR(120) NOT NULL COMMENT 'med:<medication_log_id> | checkin:<user_id>:<epoch>',
  task_date  DATE         NOT NULL COMMENT 'ngày (giờ VN) của nhiệm vụ',
  acked_by   VARCHAR(36)  NOT NULL,
  acked_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_task_ack (family_id, task_key, task_date),
  INDEX idx_task_ack_date (task_date),
  INDEX idx_task_ack_user (acked_by),
  CONSTRAINT fk_task_ack_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
