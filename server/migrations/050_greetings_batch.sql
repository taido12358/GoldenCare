-- Golden Memories — "Cả nhà" trong Lời chúc kiểu trò chuyện: gửi một lời cho cả nhà tạo ra N dòng greetings
-- (mỗi người nhận một dòng, như trước) nhưng chung một batch_id để màn "Cả nhà" gom lại thành MỘT tin.
-- Tin gửi 1-1 giữ batch_id NULL (không đổi hành vi cũ). Chỉ THÊM cột + index, không đụng dữ liệu cũ.
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN / ADD INDEX (migration chạy lại mỗi lần khởi động).

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_greetings_batch;

CREATE PROCEDURE gm_add_greetings_batch()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND COLUMN_NAME = 'batch_id'
  ) THEN
    ALTER TABLE greetings ADD COLUMN batch_id CHAR(36) DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND INDEX_NAME = 'idx_greetings_family_batch'
  ) THEN
    ALTER TABLE greetings ADD INDEX idx_greetings_family_batch (family_id, batch_id, created_at);
  END IF;

  -- Màn trò chuyện 1-1 lọc theo (gia đình, người gửi, người nhận) và sắp theo thời gian.
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greetings' AND INDEX_NAME = 'idx_greetings_pair_time'
  ) THEN
    ALTER TABLE greetings ADD INDEX idx_greetings_pair_time (family_id, sender_id, receiver_id, created_at);
  END IF;
END;

CALL gm_add_greetings_batch();

DROP PROCEDURE IF EXISTS gm_add_greetings_batch;
