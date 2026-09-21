-- Golden Memories — vòng "chăm sóc" giữa ông bà và con cháu (ADR-0010, giai đoạn 2).
--  * users.share_health          : 1 = thành viên khác trong gia đình được xem/nhận thông báo về sức khỏe của người này
--                                  (thuốc, nước, bước chân, lần hoạt động cuối). 0 = chỉ mình người đó thấy.
--  * users.health_consent_at     : lúc người dùng TỰ trả lời câu hỏi đồng ý (NULL = chưa được hỏi; mặc định giữ hành vi cũ = chia sẻ).
--  * users.last_inactive_alert_at: lần gần nhất đã báo con cháu "ông bà lâu chưa mở ứng dụng" (chống báo lặp trong 24 giờ).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='share_health');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN share_health TINYINT(1) NOT NULL DEFAULT 1', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='health_consent_at');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN health_consent_at DATETIME NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='last_inactive_alert_at');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN last_inactive_alert_at DATETIME NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
