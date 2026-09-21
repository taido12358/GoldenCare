-- Golden Memories — ghép ông bà bằng link/QR (tài khoản do con cháu tạo, không cần email/SĐT/OTP).
--  * pairing_tokens : mã đăng nhập MỘT LẦN, hết hạn 24 giờ — chỉ lưu SHA-256 của token (lộ bảng này không lộ link).
--  * users.is_managed   : 1 = tài khoản do con cháu tạo hộ (không có email/SĐT đăng nhập).
--  * users.contact_phone: số liên hệ để con cháu gọi nhanh. KHÔNG dùng users.phone (UNIQUE + dùng cho đăng nhập SĐT).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

CREATE TABLE IF NOT EXISTS pairing_tokens (
  id             VARCHAR(36) PRIMARY KEY,
  family_id      VARCHAR(36) NOT NULL,
  elder_user_id  VARCHAR(36) NOT NULL,
  created_by     VARCHAR(36) NOT NULL,
  token_hash     CHAR(64)    NOT NULL,
  expires_at     DATETIME    NOT NULL,
  used_at        DATETIME    NULL,
  created_at     TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pairing_token_hash (token_hash),
  INDEX idx_pairing_elder (elder_user_id),
  INDEX idx_pairing_expires (expires_at),
  FOREIGN KEY (family_id)     REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (elder_user_id) REFERENCES users(id)    ON DELETE CASCADE
);

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='is_managed');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN is_managed TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='contact_phone');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD COLUMN contact_phone VARCHAR(20) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
