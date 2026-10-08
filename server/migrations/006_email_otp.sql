-- Golden Memories — đăng nhập bằng OTP qua email (song song SĐT+OTP và Google).
-- Bảng riêng, không đụng `otp_codes` (khóa theo phone) để giữ nguyên luồng SMS đang chạy.
-- Mỗi lần yêu cầu sinh 1 mã 6 số (code) + 1 token ngẫu nhiên cho link xác nhận (magic link);
-- người dùng có thể xác thực bằng 1 trong 2 cách.
-- Idempotent: CREATE TABLE IF NOT EXISTS, chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS email_otp_codes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(255) NOT NULL,
  code        VARCHAR(10)  NOT NULL,
  token       VARCHAR(64)  NOT NULL,
  used        TINYINT(1)   DEFAULT 0,
  expires_at  TIMESTAMP    NOT NULL,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_otp_email (email),
  INDEX idx_email_otp_token (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
