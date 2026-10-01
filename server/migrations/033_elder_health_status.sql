-- Golden Memories — trạng thái sức khỏe tự báo của ông bà (3 trạng thái)
-- healthy | tired | call_me — cập nhật khi bấm nút "Tôi đang khỏe / hơi mệt / cần gọi"
-- Lưu ở users để đơn giản; hiển thị trên Family Dashboard của con cháu.
-- Idempotent: ADD COLUMN IF NOT EXISTS hoạt động trên MySQL 8+.

USE golden_memories;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS health_status  ENUM('healthy','tired','call_me') DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS health_status_at DATETIME DEFAULT NULL;
