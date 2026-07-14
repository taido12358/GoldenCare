-- Golden Memories — quét đơn thuốc bằng OCR (Google Vision), lưu ảnh gốc + văn bản nhận dạng
-- + danh sách thuốc AI tách được, chờ người dùng xem lại/sửa trước khi tạo lịch uống thuốc
-- thật (bảng `medications`). Không tự động lưu thẳng vào `medications` — đây là dữ liệu y tế,
-- luôn cần xác nhận của con cháu trước khi áp dụng.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

CREATE TABLE IF NOT EXISTS prescription_scans (
  id           VARCHAR(36) PRIMARY KEY,
  user_id      VARCHAR(36) NOT NULL,        -- ông/bà sẽ uống thuốc trong đơn này
  scanned_by   VARCHAR(36) NOT NULL,        -- con cháu thực hiện quét
  image_url    VARCHAR(500) NOT NULL,
  raw_text     TEXT NULL,                   -- văn bản OCR thô, giữ để đối chiếu khi người dùng sửa sai
  parsed_json  JSON NULL,                   -- danh sách thuốc AI tách được (trước khi người dùng sửa)
  status       ENUM('pending','confirmed','discarded') NOT NULL DEFAULT 'pending',
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (scanned_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_prescription_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
