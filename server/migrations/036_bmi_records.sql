-- Golden Memories — lưu lịch sử tính BMI (bmi_records)
-- Mỗi lần bấm "Tính toán" → 1 bản ghi; không ghi đè như health_records (1 record/ngày).
-- weight/height lưu đủ để vẽ biểu đồ thay đổi; activity_level + gender giữ context tính TDEE.

USE golden_memories;

CREATE TABLE IF NOT EXISTS bmi_records (
  id            VARCHAR(36)    NOT NULL PRIMARY KEY,
  user_id       VARCHAR(36)    NOT NULL,
  weight_kg     DECIMAL(5,2)   NOT NULL,
  height_cm     DECIMAL(5,2)   NOT NULL,
  bmi           DECIMAL(4,1)   NOT NULL,
  bmi_category  VARCHAR(50)    NOT NULL,
  tdee_kcal     INT            NOT NULL,
  activity_level VARCHAR(50)   NOT NULL,
  gender        VARCHAR(10)    NOT NULL,
  recorded_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_bmi_user_date (user_id, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
