-- Golden Memories — ảnh header (ảnh bìa) theo từng người dùng.
--   header_mode      : default (ảnh mặc định của web) | memories (xoay theo ảnh kỷ niệm gia đình) | custom (một ảnh đã chọn)
--   header_preset    : khoá ảnh mặc định (vd 'binh-minh'), chỉ có nghĩa khi header_mode='default'; NULL = ảnh đầu tiên
--   header_photo_url : ảnh đã chọn, chỉ có nghĩa khi header_mode='custom'
-- Chỉ THÊM cột, không đụng dữ liệu cũ (mọi người dùng hiện có mặc định 'default').
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN (migration chạy lại mỗi lần khởi động).

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_user_header_theme;

CREATE PROCEDURE gm_add_user_header_theme()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'header_mode'
  ) THEN
    ALTER TABLE users ADD COLUMN header_mode ENUM('default','memories','custom') NOT NULL DEFAULT 'default';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'header_preset'
  ) THEN
    ALTER TABLE users ADD COLUMN header_preset VARCHAR(30) DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'header_photo_url'
  ) THEN
    ALTER TABLE users ADD COLUMN header_photo_url VARCHAR(500) DEFAULT NULL;
  END IF;
END;

CALL gm_add_user_header_theme();

DROP PROCEDURE IF EXISTS gm_add_user_header_theme;
