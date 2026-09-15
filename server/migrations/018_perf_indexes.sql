-- Golden Memories — vá hiệu năng (đợt tối ưu chống request trùng lặp, xem log phiên):
--   1. calendar_events(family_id, solar_date) — getOccurrences() (routes/calendar.ts) trước đây
--      luôn lấy HẾT sự kiện của gia đình rồi lọc khoảng ngày bằng JS; nay đã đẩy điều kiện lọc
--      xuống SQL nhưng vẫn thiếu index hỗ trợ, endpoint bận nhất (xem lịch tháng, sắp tới, tìm
--      kiếm, dashboard, cron nhắc giọng nói hằng ngày) vẫn full-scan nếu không có index này.
--   2. upload_tokens(file_name, expires_at) — PUT /v1/upload/:filename tra
--      `WHERE file_name=? AND expires_at > NOW()` mỗi lần upload ảnh nhưng bảng này trước đây
--      không có index nào ngoài PRIMARY KEY(id) — full scan mỗi lần upload.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();

-- 1. calendar_events(family_id, solar_date)
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='calendar_events' AND index_name='idx_events_family_date');
SET @sql := IF(@needs,
  'CREATE INDEX idx_events_family_date ON calendar_events (family_id, solar_date)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 2. upload_tokens(file_name, expires_at)
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='upload_tokens' AND index_name='idx_upload_tokens_filename');
SET @sql := IF(@needs,
  'CREATE INDEX idx_upload_tokens_filename ON upload_tokens (file_name, expires_at)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
