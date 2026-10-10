-- ═══════════════════════════════════════════════════════════════════════════════
-- GOLDEN MEMORIES — DỮ LIỆU MẪU TEST (v2)
-- Tạo: 2026-10-03 | Idempotent: xoá rồi re-insert toàn bộ test data
-- Toàn bộ tài khoản nằm trong gia đình của: taidotien12358@gmail.com
--
-- Cách chạy trên VPS:
--   docker exec -i goldencare-mysql-1 \
--     mysql --default-character-set=utf8mb4 -u goldencare -pHQUlREDqud4RjGiOKjAkj0dxc5Ty golden_memories \
--     < test_data.sql
-- ═══════════════════════════════════════════════════════════════════════════════

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;
USE golden_memories;

-- ─── 0. TÌM GIA ĐÌNH CỦA CHỦ TÀI KHOẢN ────────────────────────────────────────
SET @owner_email = 'taidotien12358@gmail.com';
SET @owner_id    = (SELECT id FROM users WHERE email = @owner_email LIMIT 1);
SET @group_id    = (SELECT group_id  FROM group_members  WHERE user_id = @owner_id LIMIT 1);
SET @family_id   = (SELECT family_id FROM family_members WHERE user_id = @owner_id LIMIT 1);

SELECT
  @owner_id  AS 'owner_user_id',
  @group_id  AS 'family_group_id',
  @family_id AS 'family_id';

-- ─── 1. XOÁ DATA CŨ BỊ LỖI ENCODING (theo thứ tự FK) ──────────────────────────
DELETE FROM medication_logs WHERE medication_id LIKE 'ee000000-0002%';
DELETE FROM medications      WHERE id           LIKE 'ee000000-0002%';
DELETE FROM health_records   WHERE user_id      LIKE 'ee000000%';
DELETE FROM bmi_records      WHERE user_id      LIKE 'ee000000%';
DELETE FROM memories         WHERE id           LIKE 'ee000000-0003%';
DELETE FROM calendar_events  WHERE id           LIKE 'ee000000-0004%';
DELETE FROM group_members    WHERE user_id      LIKE 'ee000000%';
DELETE FROM family_members   WHERE user_id      LIKE 'ee000000%';
DELETE FROM users            WHERE id           LIKE 'ee000000%';

-- ─── 2. TẠO TÀI KHOẢN TEST ─────────────────────────────────────────────────────

-- 2a. Ông bà (managed — đăng nhập bằng mã ghép, không có phone/email)
INSERT INTO users (id, name, phone, email, role, is_managed, birth_date, gender, font_size) VALUES
  ('ee000000-0001-0001-0001-000000000001', 'Nguyễn Văn Tuấn', NULL, NULL, 'elder', 1, '1952-03-15', 'male',   'large'),
  ('ee000000-0001-0001-0001-000000000002', 'Nguyễn Thị Hoa',  NULL, NULL, 'elder', 1, '1956-07-22', 'female', 'large'),
  ('ee000000-0001-0001-0001-000000000003', 'Trần Văn Minh',   NULL, NULL, 'elder', 1, '1954-11-08', 'male',   'large'),
  ('ee000000-0001-0001-0001-000000000004', 'Lê Thị Lan',      NULL, NULL, 'elder', 1, '1958-04-30', 'female', 'large');

-- 2b. Bố mẹ (role='parent')
INSERT INTO users (id, name, phone, email, role, birth_date, gender) VALUES
  ('ee000000-0001-0001-0001-000000000005', 'Nguyễn Văn Nam',   '0909000001', NULL, 'parent', '1978-05-10', 'male'),
  ('ee000000-0001-0001-0001-000000000006', 'Trần Thị Mai',     '0909000002', NULL, 'parent', '1980-09-18', 'female'),
  ('ee000000-0001-0001-0001-000000000007', 'Nguyễn Thị Thanh', '0909000005', NULL, 'parent', '1975-02-28', 'female');

-- 2c. Con cháu (role='grandchild')
INSERT INTO users (id, name, phone, email, role, birth_date, gender) VALUES
  ('ee000000-0001-0001-0001-000000000008', 'Nguyễn Văn Hùng', '0909000003', NULL, 'grandchild', '2000-12-25', 'male'),
  ('ee000000-0001-0001-0001-000000000009', 'Nguyễn Thị Linh', '0909000004', NULL, 'grandchild', '2003-06-14', 'female'),
  ('ee000000-0001-0001-0001-000000000010', 'Nguyễn Văn Long',  '0909000006', NULL, 'grandchild', '1982-08-07', 'male');

-- ─── 3. THÊM VÀO DÒNG HỌ + GIA ĐÌNH ───────────────────────────────────────────
INSERT INTO group_members (id, group_id, user_id, role) VALUES
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000001', 'group_elder'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000002', 'group_elder'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000003', 'group_elder'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000004', 'group_elder'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000005', 'group_member'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000006', 'group_member'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000007', 'group_member'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000008', 'group_member'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000009', 'group_member'),
  (UUID(), @group_id, 'ee000000-0001-0001-0001-000000000010', 'group_member');

INSERT INTO family_members (id, family_id, user_id, role) VALUES
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000001', 'elder'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000002', 'elder'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000003', 'elder'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000004', 'elder'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000005', 'member'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000006', 'member'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000007', 'member'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000008', 'member'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000009', 'member'),
  (UUID(), @family_id, 'ee000000-0001-0001-0001-000000000010', 'member');

-- ─── 4. DỮ LIỆU SỨC KHỎE (stored procedures) ──────────────────────────────────

DROP PROCEDURE IF EXISTS _seed_health;
DROP PROCEDURE IF EXISTS _seed_med_logs;

DELIMITER $$

CREATE PROCEDURE _seed_health(
  p_uid     VARCHAR(36),
  p_steps   INT,   -- bước chân trung bình/ngày
  p_water   INT,   -- nước uống ml/ngày
  p_days    INT    -- số ngày cần tạo
)
BEGIN
  DECLARE i INT DEFAULT 0;
  WHILE i < p_days DO
    INSERT IGNORE INTO health_records
      (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml)
    VALUES (
      UUID(), p_uid,
      DATE_SUB(CURDATE(), INTERVAL i DAY),
      GREATEST(LEAST(p_steps + FLOOR(RAND()*2000) - 1000, 15000), 200),
      CASE WHEN p_steps > 5000 THEN 8000 ELSE 5000 END,
      GREATEST(LEAST(p_water + FLOOR(RAND()*500) - 250, 3000), 300),
      CASE WHEN p_water > 1500 THEN 2000 ELSE 1500 END
    );
    SET i = i + 1;
  END WHILE;
END$$

-- Sinh medication_logs cho 1 thuốc × 1 giờ uống × p_days ngày
CREATE PROCEDURE _seed_med_logs(
  p_mid    VARCHAR(36),
  p_uid    VARCHAR(36),
  p_time   VARCHAR(10),
  p_days   INT
)
BEGIN
  DECLARE i INT DEFAULT 0;
  DECLARE v_status VARCHAR(10);
  DECLARE v_taken  TIMESTAMP;
  WHILE i < p_days DO
    IF i = 0 THEN
      SET v_status = 'pending'; SET v_taken = NULL;
    ELSEIF RAND() < 0.82 THEN
      SET v_status = 'taken';
      SET v_taken  = TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL i DAY),
                               CONCAT(p_time, ':00'));
    ELSEIF RAND() < 0.6 THEN
      SET v_status = 'skipped'; SET v_taken = NULL;
    ELSE
      SET v_status = 'pending'; SET v_taken = NULL;
    END IF;
    INSERT IGNORE INTO medication_logs
      (id, medication_id, user_id, scheduled_time, log_date, taken_at, status)
    VALUES (UUID(), p_mid, p_uid, p_time,
            DATE_SUB(CURDATE(), INTERVAL i DAY), v_taken, v_status);
    SET i = i + 1;
  END WHILE;
END$$

DELIMITER ;

-- Health records: 30 ngày cho ông bà, 21 ngày cho bố mẹ, 14 ngày cho con cháu
CALL _seed_health('ee000000-0001-0001-0001-000000000001', 3500, 1100, 30); -- Ông Tuấn
CALL _seed_health('ee000000-0001-0001-0001-000000000002', 2300, 1350, 30); -- Bà Hoa
CALL _seed_health('ee000000-0001-0001-0001-000000000003', 2900, 1200, 30); -- Ông Minh
CALL _seed_health('ee000000-0001-0001-0001-000000000004', 2100, 1400, 30); -- Bà Lan
CALL _seed_health('ee000000-0001-0001-0001-000000000005', 7200, 1800, 21); -- Bố Nam
CALL _seed_health('ee000000-0001-0001-0001-000000000006', 6500, 2100, 21); -- Mẹ Mai
CALL _seed_health('ee000000-0001-0001-0001-000000000007', 5800, 1900, 21); -- Cô Thanh
CALL _seed_health('ee000000-0001-0001-0001-000000000008', 9500, 2400, 14); -- Anh Hùng
CALL _seed_health('ee000000-0001-0001-0001-000000000009', 8200, 2200, 14); -- Em Linh
CALL _seed_health('ee000000-0001-0001-0001-000000000010', 6800, 2000, 14); -- Chú Long

DROP PROCEDURE IF EXISTS _seed_health;

-- ─── 5. CHỈ SỐ BMI (6 lần đo × 4 ông bà, trải 6 tháng) ────────────────────────
INSERT INTO bmi_records (id, user_id, weight_kg, height_cm, bmi, bmi_category, tdee_kcal, activity_level, gender, recorded_at) VALUES
  -- Ông Tuấn (168cm, giảm từ 72→69.5kg — đang ăn kiêng tốt)
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 72.1, 168.0, 25.6, 'Thừa cân nhẹ', 1660, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 180 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 71.5, 168.0, 25.3, 'Thừa cân nhẹ', 1655, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 120 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 70.8, 168.0, 25.1, 'Thừa cân nhẹ', 1648, 'light_exercise','male',   DATE_SUB(NOW(), INTERVAL 90  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 70.3, 168.0, 24.9, 'Bình thường',  1645, 'light_exercise','male',   DATE_SUB(NOW(), INTERVAL 60  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 70.0, 168.0, 24.8, 'Bình thường',  1642, 'light_exercise','male',   DATE_SUB(NOW(), INTERVAL 30  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000001', 69.5, 168.0, 24.6, 'Bình thường',  1638, 'light_exercise','male',   DATE_SUB(NOW(), INTERVAL 7   DAY)),
  -- Bà Hoa (155cm, ổn định ~58kg)
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 60.0, 155.0, 25.0, 'Bình thường',  1320, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 180 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 59.5, 155.0, 24.8, 'Bình thường',  1315, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 120 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 59.2, 155.0, 24.7, 'Bình thường',  1312, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 90  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 58.8, 155.0, 24.5, 'Bình thường',  1308, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 60  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 58.5, 155.0, 24.4, 'Bình thường',  1305, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 30  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000002', 58.2, 155.0, 24.2, 'Bình thường',  1301, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 7   DAY)),
  -- Ông Minh (165cm, thừa cân — đang cố giảm)
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 76.0, 165.0, 27.9, 'Thừa cân',     1700, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 180 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 75.2, 165.0, 27.6, 'Thừa cân',     1692, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 120 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 74.5, 165.0, 27.3, 'Thừa cân',     1685, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 90  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 74.0, 165.0, 27.2, 'Thừa cân',     1680, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 60  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 73.5, 165.0, 27.0, 'Thừa cân',     1675, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 30  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000003', 73.0, 165.0, 26.8, 'Thừa cân',     1670, 'sedentary',     'male',   DATE_SUB(NOW(), INTERVAL 7   DAY)),
  -- Bà Lan (152cm, ổn định ~52kg — bình thường)
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 53.5, 152.0, 23.1, 'Bình thường',  1260, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 180 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 53.0, 152.0, 22.9, 'Bình thường',  1256, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 120 DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 52.8, 152.0, 22.8, 'Bình thường',  1253, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 90  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 52.5, 152.0, 22.7, 'Bình thường',  1250, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 60  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 52.3, 152.0, 22.6, 'Bình thường',  1248, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 30  DAY)),
  (UUID(), 'ee000000-0001-0001-0001-000000000004', 52.0, 152.0, 22.5, 'Bình thường',  1244, 'sedentary',     'female', DATE_SUB(NOW(), INTERVAL 7   DAY));

-- Cập nhật snapshot BMI trên bảng users
UPDATE users SET weight_kg=69.5, height_cm=168.0, bmi=24.6, gender='male'   WHERE id='ee000000-0001-0001-0001-000000000001';
UPDATE users SET weight_kg=58.2, height_cm=155.0, bmi=24.2, gender='female' WHERE id='ee000000-0001-0001-0001-000000000002';
UPDATE users SET weight_kg=73.0, height_cm=165.0, bmi=26.8, gender='male'   WHERE id='ee000000-0001-0001-0001-000000000003';
UPDATE users SET weight_kg=52.0, height_cm=152.0, bmi=22.5, gender='female' WHERE id='ee000000-0001-0001-0001-000000000004';

-- ─── 6. THUỐC ───────────────────────────────────────────────────────────────────

-- Ông Tuấn: huyết áp + tim mạch + vitamin
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000001', 'ee000000-0001-0001-0001-000000000001', @owner_id,
   'Amlodipine', '5mg', '["07:00"]',
   DATE_SUB(CURDATE(), INTERVAL 45 DAY), NULL, 1,
   'Thuốc huyết áp — uống buổi sáng sau ăn. Không ngừng đột ngột.', 90, 45),
  ('ee000000-0002-0001-0001-000000000002', 'ee000000-0001-0001-0001-000000000001', @owner_id,
   'Aspirin', '81mg', '["08:00"]',
   DATE_SUB(CURDATE(), INTERVAL 45 DAY), NULL, 1,
   'Chống đông máu — uống sau ăn sáng.', 60, 15),  -- ⚠️ sắp hết
  ('ee000000-0002-0001-0001-000000000003', 'ee000000-0001-0001-0001-000000000001', @owner_id,
   'Vitamin D3', '1000IU', '["12:00"]',
   DATE_SUB(CURDATE(), INTERVAL 20 DAY), NULL, 1,
   'Bổ sung canxi và vitamin D — uống giữa buổi trưa.', 30, 10),
  ('ee000000-0002-0001-0001-000000000004', 'ee000000-0001-0001-0001-000000000001', @owner_id,
   'Bisoprolol', '2.5mg', '["21:00"]',
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 1,
   'Kiểm soát nhịp tim — uống tối trước ngủ.', 60, 30);

-- Bà Hoa: tiểu đường + xương khớp + mỡ máu
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000005', 'ee000000-0001-0001-0001-000000000002', @owner_id,
   'Metformin', '500mg', '["07:30","18:00"]',
   DATE_SUB(CURDATE(), INTERVAL 60 DAY), NULL, 1,
   'Tiểu đường type 2 — uống ngay sau bữa ăn sáng và tối.', 120, 60),
  ('ee000000-0002-0001-0001-000000000006', 'ee000000-0001-0001-0001-000000000002', @owner_id,
   'Calci + Vitamin D', '600mg/400IU', '["21:00"]',
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 1,
   'Bổ sung canxi chống loãng xương — uống tối trước ngủ.', 60, 30),
  ('ee000000-0002-0001-0001-000000000007', 'ee000000-0001-0001-0001-000000000002', @owner_id,
   'Glucosamine', '1500mg', '["07:30"]',
   DATE_SUB(CURDATE(), INTERVAL 15 DAY), NULL, 1,
   'Đau khớp gối — uống buổi sáng.', 30, 15),
  ('ee000000-0002-0001-0001-000000000008', 'ee000000-0001-0001-0001-000000000002', @owner_id,
   'Rosuvastatin', '10mg', '["21:00"]',
   DATE_SUB(CURDATE(), INTERVAL 60 DAY), NULL, 1,
   'Mỡ máu — uống buổi tối.', 60, 2);  -- ⚠️ còn 2 liều → test cảnh báo nguy hiểm

-- Ông Minh: huyết áp + mỡ máu + dạ dày + thần kinh
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000009', 'ee000000-0001-0001-0001-000000000003', @owner_id,
   'Losartan', '50mg', '["07:00"]',
   DATE_SUB(CURDATE(), INTERVAL 90 DAY), NULL, 1,
   'Huyết áp cao — uống buổi sáng.', 90, 0),   -- ⚠️ đã hết
  ('ee000000-0002-0001-0001-000000000010', 'ee000000-0001-0001-0001-000000000003', @owner_id,
   'Atorvastatin', '20mg', '["21:00"]',
   DATE_SUB(CURDATE(), INTERVAL 90 DAY), NULL, 1,
   'Mỡ máu cao — uống buổi tối trước ngủ.', 90, 45),
  ('ee000000-0002-0001-0001-000000000011', 'ee000000-0001-0001-0001-000000000003', @owner_id,
   'Omeprazole', '20mg', '["06:30"]',
   DATE_SUB(CURDATE(), INTERVAL 14 DAY), DATE_ADD(CURDATE(), INTERVAL 14 DAY), 1,
   'Bảo vệ dạ dày — uống trước ăn sáng 30 phút.', 28, 14),
  ('ee000000-0002-0001-0001-000000000012', 'ee000000-0001-0001-0001-000000000003', @owner_id,
   'Mecobalamin', '500mcg', '["07:00","12:00","19:00"]',
   DATE_SUB(CURDATE(), INTERVAL 21 DAY), DATE_ADD(CURDATE(), INTERVAL 9 DAY), 1,
   'Bổ sung B12 — điều trị tê bì tay chân.', 90, 27);

-- Bà Lan: xương khớp + huyết áp + vitamin
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000013', 'ee000000-0001-0001-0001-000000000004', @owner_id,
   'Calci Corbiere', '1g', '["07:30","20:00"]',
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 1,
   'Bổ sung canxi — uống sáng và tối sau ăn.', 60, 3),   -- ⚠️ còn 3 liều
  ('ee000000-0002-0001-0001-000000000014', 'ee000000-0001-0001-0001-000000000004', @owner_id,
   'Vitamin B Complex', '1 viên', '["12:00"]',
   DATE_SUB(CURDATE(), INTERVAL 20 DAY), NULL, 1,
   'Bổ sung vitamin nhóm B.', 30, 10),
  ('ee000000-0002-0001-0001-000000000015', 'ee000000-0001-0001-0001-000000000004', @owner_id,
   'Arcoxia', '60mg', '["12:00"]',
   DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 9 DAY), 1,
   'Giảm đau khớp — uống sau ăn trưa. Chỉ dùng 14 ngày.', 14, 9),
  ('ee000000-0002-0001-0001-000000000016', 'ee000000-0001-0001-0001-000000000004', @owner_id,
   'Amlodipine', '5mg', '["07:30"]',
   DATE_SUB(CURDATE(), INTERVAL 45 DAY), NULL, 1,
   'Huyết áp — uống sáng sau ăn.', 90, 45);

-- Bố Nam: tiểu đường nhẹ + vitamin
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000017', 'ee000000-0001-0001-0001-000000000005', @owner_id,
   'Metformin', '500mg', '["07:00","19:00"]',
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), NULL, 1,
   'Tiểu đường nhẹ — uống sau ăn.', 60, 30),
  ('ee000000-0002-0001-0001-000000000018', 'ee000000-0001-0001-0001-000000000005', @owner_id,
   'Omega-3', '1000mg', '["12:00"]',
   DATE_SUB(CURDATE(), INTERVAL 14 DAY), NULL, 1,
   'Bổ sung omega-3 — uống sau ăn trưa.', 30, 16);

-- Mẹ Mai: vitamin tổng hợp
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, end_date, is_active, notes, quantity_total, quantity_remaining) VALUES
  ('ee000000-0002-0001-0001-000000000019', 'ee000000-0001-0001-0001-000000000006', @owner_id,
   'Centrum Silver', '1 viên', '["08:00"]',
   DATE_SUB(CURDATE(), INTERVAL 10 DAY), NULL, 1,
   'Vitamin tổng hợp — uống sau ăn sáng.', 30, 20);

-- ─── 7. LỊCH UỐNG THUỐC (medication_logs — 21 ngày) ───────────────────────────

-- Ông Tuấn
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000001', 'ee000000-0001-0001-0001-000000000001', '07:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000002', 'ee000000-0001-0001-0001-000000000001', '08:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000003', 'ee000000-0001-0001-0001-000000000001', '12:00', 20);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000004', 'ee000000-0001-0001-0001-000000000001', '21:00', 21);
-- Bà Hoa (2 lần/ngày cho Metformin)
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000005', 'ee000000-0001-0001-0001-000000000002', '07:30', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000005', 'ee000000-0001-0001-0001-000000000002', '18:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000006', 'ee000000-0001-0001-0001-000000000002', '21:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000007', 'ee000000-0001-0001-0001-000000000002', '07:30', 15);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000008', 'ee000000-0001-0001-0001-000000000002', '21:00', 21);
-- Ông Minh (3 lần/ngày cho Mecobalamin)
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000009', 'ee000000-0001-0001-0001-000000000003', '07:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000010', 'ee000000-0001-0001-0001-000000000003', '21:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000011', 'ee000000-0001-0001-0001-000000000003', '06:30', 14);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000012', 'ee000000-0001-0001-0001-000000000003', '07:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000012', 'ee000000-0001-0001-0001-000000000003', '12:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000012', 'ee000000-0001-0001-0001-000000000003', '19:00', 21);
-- Bà Lan
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000013', 'ee000000-0001-0001-0001-000000000004', '07:30', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000013', 'ee000000-0001-0001-0001-000000000004', '20:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000014', 'ee000000-0001-0001-0001-000000000004', '12:00', 20);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000015', 'ee000000-0001-0001-0001-000000000004', '12:00', 5);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000016', 'ee000000-0001-0001-0001-000000000004', '07:30', 21);
-- Bố Nam
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000017', 'ee000000-0001-0001-0001-000000000005', '07:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000017', 'ee000000-0001-0001-0001-000000000005', '19:00', 21);
CALL _seed_med_logs('ee000000-0002-0001-0001-000000000018', 'ee000000-0001-0001-0001-000000000005', '12:00', 14);

DROP PROCEDURE IF EXISTS _seed_med_logs;

-- ─── 8. SỰ KIỆN LỊCH GIA ĐÌNH ──────────────────────────────────────────────────
INSERT INTO calendar_events (id, family_id, title, event_type, solar_date, lunar_month, lunar_day, recurrence, remind_days_before, remind_morning, notes, created_by) VALUES
  ('ee000000-0004-0001-0001-000000000001', @family_id,
   'Sinh nhật Ông Tuấn', 'birthday', '1952-03-15', NULL, NULL, 'yearly', 7, 1,
   'Ông thích bánh trung thu và chè đậu xanh', @owner_id),
  ('ee000000-0004-0001-0001-000000000002', @family_id,
   'Sinh nhật Bà Hoa', 'birthday', '1956-07-22', NULL, NULL, 'yearly', 7, 1,
   'Bà Hoa thích hoa cúc vàng và bánh kem trà xanh', @owner_id),
  ('ee000000-0004-0001-0001-000000000003', @family_id,
   'Sinh nhật Ông Minh', 'birthday', '1954-11-08', NULL, NULL, 'yearly', 7, 1,
   'Ông Minh sinh ở Hà Nội, thích đi câu cá', @owner_id),
  ('ee000000-0004-0001-0001-000000000004', @family_id,
   'Sinh nhật Bà Lan', 'birthday', '1958-04-30', NULL, NULL, 'yearly', 7, 1,
   'Bà Lan thích ăn chè và nghe nhạc cách mạng', @owner_id),
  ('ee000000-0004-0001-0001-000000000005', @family_id,
   'Sinh nhật Anh Hùng', 'birthday', '2000-12-25', NULL, NULL, 'yearly', 3, 1,
   NULL, @owner_id),
  ('ee000000-0004-0001-0001-000000000006', @family_id,
   'Sinh nhật Em Linh', 'birthday', '2003-06-14', NULL, NULL, 'yearly', 3, 1,
   NULL, @owner_id),
  ('ee000000-0004-0001-0001-000000000007', @family_id,
   'Sinh nhật Bố Nam', 'birthday', '1978-05-10', NULL, NULL, 'yearly', 3, 1,
   NULL, @owner_id),
  ('ee000000-0004-0001-0001-000000000008', @family_id,
   'Giỗ Cụ Nội (âm lịch 15/8)', 'death_anniversary', NULL, 8, 15, 'yearly', 7, 1,
   'Làm giỗ trọng — mời đầy đủ họ hàng, nấu cỗ', @owner_id),
  ('ee000000-0004-0001-0001-000000000009', @family_id,
   'Kỷ niệm ngày cưới Ông Bà Nội', 'anniversary', '1975-01-20', NULL, NULL, 'yearly', 5, 1,
   'Năm nay ông bà tròn 51 năm chung sống', @owner_id),
  ('ee000000-0004-0001-0001-000000000010', @family_id,
   'Tết Nguyên Đán — họp mặt đại gia đình', 'holiday', NULL, 1, 1, 'yearly', 14, 1,
   'Về quê ăn tết, nấu bánh chưng từ 3 giờ sáng', @owner_id);

-- ─── 9. KỶ NIỆM GIA ĐÌNH ───────────────────────────────────────────────────────
INSERT INTO memories (id, family_id, title, description, event_date, location, created_by) VALUES
  ('ee000000-0003-0001-0001-000000000001', @family_id,
   'Tết Nguyên Đán 2024 — Đại gia đình sum họp',
   'Cả nhà về quê ăn tết. Ông Tuấn kể chuyện hồi trẻ đi bộ đội. Bà Hoa nấu bánh chưng từ 3 giờ sáng. Bọn nhỏ chơi bài tiến lên thâu đêm.',
   '2024-02-10', 'Làng Yên Mỹ, Hưng Yên', @owner_id),
  ('ee000000-0003-0001-0001-000000000002', @family_id,
   'Mừng thọ 70 tuổi Ông Tuấn',
   'Tổ chức mừng thọ cho ông tại nhà hàng Bắc Kinh. Cả họ hàng đến chúc mừng, hơn 30 người. Ông vui lắm, nói đây là ngày hạnh phúc nhất trong đời.',
   '2022-03-15', 'Nhà hàng Bắc Kinh, Hà Nội', @owner_id),
  ('ee000000-0003-0001-0001-000000000003', @family_id,
   'Chuyến du lịch biển Sầm Sơn hè 2023',
   'Gia đình 3 thế hệ cùng đi nghỉ mát 4 ngày tại Sầm Sơn. Ông bà lần đầu thấy biển sau hơn 20 năm. Bà Hoa bảo nước biển mặn hơn bà nghĩ.',
   '2023-07-15', 'Sầm Sơn, Thanh Hoá', @owner_id),
  ('ee000000-0003-0001-0001-000000000004', @family_id,
   'Anh Hùng tốt nghiệp Đại học Bách Khoa',
   'Ngày vui lớn của gia đình. Ông Tuấn không khỏe nhưng vẫn nhất định đến dự lễ tốt nghiệp của cháu. Cả nhà chụp ảnh trước cổng trường.',
   '2023-06-20', 'Đại học Bách Khoa Hà Nội', @owner_id),
  ('ee000000-0003-0001-0001-000000000005', @family_id,
   'Trung thu 2024 — Phá cỗ trăng',
   'Tụ họp tại nhà ông bà nội. Lũ trẻ rước đèn trong ngõ, ông kể truyện Chú Cuội. Bà Hoa làm bánh trung thu nhân đậu xanh trứng muối.',
   '2024-09-17', 'Nhà ông bà nội, Hà Nội', @owner_id);

-- ─── KẾT QUẢ CUỐI ──────────────────────────────────────────────────────────────
SELECT 'Seed v2 hoan thanh - du lieu da duoc tai tao voi encoding UTF-8 dung:' AS '';
SELECT COUNT(*) AS 'users test'        FROM users           WHERE id LIKE 'ee000000%';
SELECT COUNT(*) AS 'group_members'     FROM group_members   WHERE user_id LIKE 'ee000000%';
SELECT COUNT(*) AS 'family_members'    FROM family_members  WHERE user_id LIKE 'ee000000%';
SELECT COUNT(*) AS 'health_records'    FROM health_records  WHERE user_id LIKE 'ee000000%';
SELECT COUNT(*) AS 'bmi_records'       FROM bmi_records     WHERE user_id LIKE 'ee000000%';
SELECT COUNT(*) AS 'medications'       FROM medications     WHERE user_id LIKE 'ee000000%';
SELECT COUNT(*) AS 'medication_logs'   FROM medication_logs WHERE medication_id LIKE 'ee000000-0002%';
SELECT COUNT(*) AS 'calendar_events'   FROM calendar_events WHERE id LIKE 'ee000000-0004%';
SELECT COUNT(*) AS 'memories'          FROM memories        WHERE id LIKE 'ee000000-0003%';

SELECT
  u.name,
  u.role,
  IFNULL(u.phone, '(managed)') AS login,
  COUNT(DISTINCT m.id)  AS thuoc,
  COUNT(DISTINCT hr.id) AS ngay_sk
FROM users u
LEFT JOIN medications  m  ON m.user_id = u.id
LEFT JOIN health_records hr ON hr.user_id = u.id
WHERE u.id LIKE 'ee000000%'
GROUP BY u.id
ORDER BY u.role DESC, u.birth_date ASC;
