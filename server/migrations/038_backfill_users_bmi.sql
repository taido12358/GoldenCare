-- Golden Memories — backfill snapshot BMI lên users từ bmi_records (lần tính mới nhất của mỗi user)
-- Chỉ cập nhật user nào chưa có bmi (NULL) nhưng đã từng tính BMI trước migration 037.

USE golden_memories;

UPDATE users u
JOIN (
  SELECT br.user_id, br.weight_kg, br.height_cm, br.bmi, br.bmi_category, br.tdee_kcal, br.recorded_at
  FROM bmi_records br
  INNER JOIN (
    SELECT user_id, MAX(recorded_at) AS latest
    FROM bmi_records
    GROUP BY user_id
  ) latest_br ON br.user_id = latest_br.user_id AND br.recorded_at = latest_br.latest
) src ON src.user_id = u.id
SET
  u.weight_kg     = src.weight_kg,
  u.height_cm     = src.height_cm,
  u.bmi           = src.bmi,
  u.bmi_category  = src.bmi_category,
  u.tdee_kcal     = src.tdee_kcal,
  u.bmi_updated_at = src.recorded_at
WHERE u.bmi IS NULL;
