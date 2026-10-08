-- Golden Memories — trạng thái sức khỏe tự báo của ông bà (3 trạng thái)
-- healthy | tired | call_me — cập nhật khi bấm nút "Tôi đang khỏe / hơi mệt / cần gọi"
-- Lưu ở users để đơn giản; hiển thị trên Family Dashboard của con cháu.
-- Idempotent: dùng stored procedure kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN
-- (MySQL không hỗ trợ ALTER TABLE ... ADD COLUMN IF NOT EXISTS).

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_health_status;

CREATE PROCEDURE gm_add_health_status()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'health_status'
  ) THEN
    ALTER TABLE users ADD COLUMN health_status ENUM('healthy','tired','call_me') DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'health_status_at'
  ) THEN
    ALTER TABLE users ADD COLUMN health_status_at DATETIME DEFAULT NULL;
  END IF;
END;

CALL gm_add_health_status();

DROP PROCEDURE IF EXISTS gm_add_health_status;
