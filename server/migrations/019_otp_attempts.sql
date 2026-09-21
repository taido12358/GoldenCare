-- Golden Memories — đếm số lần nhập SAI theo từng mã OTP (chặn brute-force 1 triệu khả năng).
-- Rate-limit theo IP/số điện thoại (middleware/rateLimit.ts) chỉ nằm trong RAM và reset khi server
-- khởi động lại; cột `attempts` lưu bền trong DB — mã bị khoá (used=1) sau OTP_MAX_ATTEMPTS lần sai.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='otp_codes' AND column_name='attempts');
SET @sql := IF(@needs,
  'ALTER TABLE otp_codes ADD COLUMN attempts TINYINT UNSIGNED NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='email_otp_codes' AND column_name='attempts');
SET @sql := IF(@needs,
  'ALTER TABLE email_otp_codes ADD COLUMN attempts TINYINT UNSIGNED NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
