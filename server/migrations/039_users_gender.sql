-- Golden Memories — lưu giới tính người dùng vào bảng users
-- Nguồn: người dùng chọn trên trang BMI → lưu cùng lúc với snapshot BMI.
-- Ngoài ra backfill từ bmi_records mới nhất cho user đã tính trước.

USE golden_memories;

SET @db = DATABASE();

SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='gender'),
  'SELECT 1',
  "ALTER TABLE users ADD COLUMN gender ENUM('male','female') NULL"
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Backfill từ bmi_records mới nhất cho user chưa có gender
UPDATE users u
JOIN (
  SELECT br.user_id, br.gender
  FROM bmi_records br
  INNER JOIN (
    SELECT user_id, MAX(recorded_at) AS latest
    FROM bmi_records
    GROUP BY user_id
  ) lbr ON br.user_id = lbr.user_id AND br.recorded_at = lbr.latest
) src ON src.user_id = u.id
SET u.gender = src.gender
WHERE u.gender IS NULL;
