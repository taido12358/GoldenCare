-- Golden Memories — TÁCH ADMIN khỏi người dùng thường.
-- Admin hệ thống nay là 1 tài khoản CỐ ĐỊNH khai báo bằng biến môi trường (ADMIN_LOGIN_EMAIL /
-- ADMIN_PASSWORD_HASH), đăng nhập riêng ở /v1/admin/auth/login, KHÔNG nằm trong bảng `users`.
--  1. admin_audit_log: nhật ký đăng nhập/thao tác admin (không chứa mật khẩu/token).
--  2. Thu hồi mọi quyền admin cũ: các cột users.is_admin / users.can_view_reports không còn được
--     dùng. Cột GIỮ NGUYÊN (không DROP) để có thể đối chiếu/hoàn tác; chỉ đặt về 0 để không còn ai
--     "mang quyền admin ngầm".
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event      VARCHAR(32)     NOT NULL,
  ip         VARCHAR(64)     NOT NULL,
  detail     VARCHAR(255)    NULL,
  INDEX idx_admin_audit_created (created_at),
  INDEX idx_admin_audit_event   (event, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE users SET is_admin = 0, can_view_reports = 0
WHERE is_admin <> 0 OR can_view_reports <> 0;
