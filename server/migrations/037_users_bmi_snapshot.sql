-- Golden Memories — snapshot chỉ số BMI mới nhất lên bảng users
-- Mỗi lần tính BMI → cập nhật luôn vào users.weight_kg / height_cm / bmi / tdee_kcal / bmi_category / bmi_updated_at
-- để trang Profile và màn hình khác hiển thị chỉ số mà không cần join bmi_records.

USE golden_memories;

SET @db = DATABASE();

-- weight_kg
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='weight_kg'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN weight_kg DECIMAL(5,2) NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- height_cm
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='height_cm'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN height_cm DECIMAL(5,2) NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- bmi
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='bmi'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN bmi DECIMAL(4,1) NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- bmi_category
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='bmi_category'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN bmi_category VARCHAR(50) NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- tdee_kcal
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='tdee_kcal'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN tdee_kcal INT NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- bmi_updated_at
SET @s = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE table_schema=@db AND table_name='users' AND column_name='bmi_updated_at'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN bmi_updated_at DATETIME NULL'
);
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;
