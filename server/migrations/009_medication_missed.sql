-- Golden Memories — thêm trạng thái 'missed' (bỏ lỡ) cho nhật ký uống thuốc.
-- Log 'pending' quá giờ (cron quét mỗi 30 phút, ân hạn 2 tiếng) sẽ chuyển thành 'missed'
-- để con cháu biết ông bà quên uống thuốc — khác với 'skipped' (chủ động bỏ qua).
-- Idempotent: MODIFY COLUMN chạy lại nhiều lần không lỗi, dữ liệu cũ giữ nguyên.

USE golden_memories;

ALTER TABLE medication_logs
  MODIFY COLUMN status ENUM('taken','skipped','pending','missed') DEFAULT 'pending';
