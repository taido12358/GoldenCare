-- Golden Memories — Web Push (thông báo đẩy tới trình duyệt/PWA của con cháu). ADR-0010, giai đoạn 2.
-- Mỗi (người dùng × trình duyệt/thiết bị) một dòng. endpoint_hash = SHA-256(endpoint) để UNIQUE gọn
-- (endpoint là URL dài, không index trực tiếp được). Khoá p256dh/auth là bí mật của subscription — không trả ra API.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id             VARCHAR(36) PRIMARY KEY,
  user_id        VARCHAR(36)  NOT NULL,
  endpoint_hash  CHAR(64)     NOT NULL,
  endpoint       TEXT         NOT NULL,
  p256dh         VARCHAR(255) NOT NULL,
  auth           VARCHAR(255) NOT NULL,
  user_agent     VARCHAR(255) NULL,
  failed_count   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_push_endpoint (endpoint_hash),
  INDEX idx_push_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
