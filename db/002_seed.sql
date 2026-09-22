-- Golden Memories — Dữ liệu mẫu thực tế (gia đình Việt Nam)
-- Khớp với schema thật ở `001_schema.sql` (bản gộp của server/migrations/*) — bản seed trước đây
-- dùng vài cột không còn tồn tại (family_members.nickname, subscriptions.storage_percent,
-- calendar_events.use_lunar/recur_yearly, medication_logs.reminder_id, widget_states số nhiều...),
-- đã sửa lại cho khớp thật.
SET NAMES utf8mb4;
USE golden_memories;

-- ═══════════════════════════════════════════════════════════════
-- USERS — 2 gia đình, mỗi gia đình 1 con cháu + 1 ông/bà
-- ═══════════════════════════════════════════════════════════════
INSERT INTO users (id, phone, name, role, font_size, created_at) VALUES
-- Gia đình Nguyễn
('u-tuan-001',  '0901234567', 'Nguyễn Tuấn Anh',  'grandchild', 'normal',  NOW()),
('u-ba-001',    '0901234568', 'Bà Nguyễn Thị Lan', 'elder',      'x-large', NOW()),
-- Gia đình Trần
('u-minh-002',  '0912345678', 'Trần Minh Quân',   'grandchild', 'normal',  NOW()),
('u-ong-002',   '0912345679', 'Ông Trần Văn Hùng', 'elder',      'large',   NOW())
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILY GROUPS ("dòng họ", ADR-0011) — mỗi gia đình mẫu 1 dòng họ riêng (1-1), giống backfill thật
-- ═══════════════════════════════════════════════════════════════
INSERT INTO family_groups (id, name, invite_code, subscription_owner_id, created_at) VALUES
('grp-nguyen', 'Dòng họ Nguyễn', 'GRPNGU01', 'u-tuan-001', NOW()),
('grp-tran',   'Dòng họ Trần',   'GRPTRN02', 'u-minh-002', NOW())
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILIES
-- ═══════════════════════════════════════════════════════════════
INSERT INTO families (id, name, invite_code, created_by, family_group_id, created_at) VALUES
('fam-nguyen', 'Gia đình Nguyễn', 'NGU001', 'u-tuan-001', 'grp-nguyen', NOW()),
('fam-tran',   'Gia đình Trần',   'TRN002', 'u-minh-002', 'grp-tran',   NOW())
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILY MEMBERS
-- ═══════════════════════════════════════════════════════════════
INSERT INTO family_members (id, family_id, user_id, role) VALUES
('fm-01', 'fam-nguyen', 'u-tuan-001', 'admin'),
('fm-02', 'fam-nguyen', 'u-ba-001',   'elder'),
('fm-03', 'fam-tran',   'u-minh-002', 'admin'),
('fm-04', 'fam-tran',   'u-ong-002',  'elder')
ON DUPLICATE KEY UPDATE role=VALUES(role);

-- ═══════════════════════════════════════════════════════════════
-- GROUP MEMBERS (role cấp dòng họ — admin gia đình mẫu cũng là group_admin, khớp backfill thật)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO group_members (id, group_id, user_id, role) VALUES
('gm-01', 'grp-nguyen', 'u-tuan-001', 'group_admin'),
('gm-02', 'grp-tran',   'u-minh-002', 'group_admin')
ON DUPLICATE KEY UPDATE role=VALUES(role);

-- ═══════════════════════════════════════════════════════════════
-- SUBSCRIPTIONS (mặc định Free)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes, storage_used_bytes) VALUES
('sub-nguyen', 'fam-nguyen', 'free', 1073741824, 52428800),  -- dùng 50MB / 1GB
('sub-tran',   'fam-tran',   'free', 1073741824, 10485760)   -- dùng 10MB / 1GB
ON DUPLICATE KEY UPDATE plan=VALUES(plan);

-- ═══════════════════════════════════════════════════════════════
-- MEMORIES — kỷ niệm gia đình
-- ═══════════════════════════════════════════════════════════════
INSERT INTO memories (id, family_id, created_by, title, description, event_date, cover_photo_url) VALUES
('mem-01', 'fam-nguyen', 'u-tuan-001',
  'Tết Nguyên Đán 2024',
  'Cả gia đình sum họp, cùng nhau gói bánh chưng và đón giao thừa.',
  '2024-02-10',
  'https://picsum.photos/seed/tet2024/800/600'),
('mem-02', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Bà lần thứ 70',
  'Bữa tiệc nhỏ ấm cúng mừng sinh nhật bà, con cháu từ Sài Gòn về đông đủ.',
  '2024-05-15',
  'https://picsum.photos/seed/binhday70/800/600'),
('mem-03', 'fam-nguyen', 'u-tuan-001',
  'Chuyến du lịch Đà Lạt',
  'Gia đình đi chơi Đà Lạt 3 ngày 2 đêm, thời tiết mát mẻ tuyệt vời.',
  '2024-08-20',
  'https://picsum.photos/seed/dalat2024/800/600'),
('mem-04', 'fam-tran', 'u-minh-002',
  'Giỗ Tổ Hùng Vương 2024',
  'Cả nhà đi lễ chùa cầu bình an cho gia đình.',
  '2024-04-18',
  'https://picsum.photos/seed/gioTo2024/800/600')
ON DUPLICATE KEY UPDATE title=VALUES(title);

-- ═══════════════════════════════════════════════════════════════
-- CALENDAR EVENTS — ngày giỗ, sinh nhật, lễ truyền thống
-- (recurrence='lunar_yearly' cho sự kiện tính theo Âm lịch lặp hàng năm, 'yearly' cho Dương lịch)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO calendar_events (id, family_id, created_by, title, event_type, solar_date, lunar_month, lunar_day, recurrence, notes) VALUES
-- Gia đình Nguyễn
('ev-01', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Bà Nội', 'birthday',
  '2025-05-15', 4, 18, 'lunar_yearly',
  'Bà thích ăn bánh kem dâu tây'),
('ev-02', 'fam-nguyen', 'u-tuan-001',
  'Giỗ Ông Nội', 'death_anniversary',
  '2025-07-22', 6, 7, 'lunar_yearly',
  'Cúng lúc 10 giờ sáng, nhớ mua hoa cúc vàng'),
('ev-03', 'fam-nguyen', 'u-tuan-001',
  'Tết Nguyên Đán 2026', 'holiday',
  '2026-01-29', 1, 1, 'lunar_yearly',
  'Năm Ngọ, về quê sớm từ 27 tháng Chạp'),
('ev-04', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Tuấn Anh', 'birthday',
  '2025-09-03', NULL, NULL, 'yearly',
  NULL),
-- Gia đình Trần
('ev-05', 'fam-tran', 'u-minh-002',
  'Giỗ Bà Cố', 'death_anniversary',
  '2025-08-10', 6, 25, 'lunar_yearly',
  'Cúng giỗ tại nhà Bác Hai, đường Lê Lợi'),
('ev-06', 'fam-tran', 'u-minh-002',
  'Sinh nhật Ông Nội', 'birthday',
  '2025-11-20', 10, 10, 'lunar_yearly',
  'Ông thích ăn bún bò Huế'),
('ev-07', 'fam-tran', 'u-minh-002',
  'Trung Thu 2025', 'holiday',
  '2025-10-06', 8, 15, 'lunar_yearly',
  'Mua đèn lồng cho các em nhỏ')
ON DUPLICATE KEY UPDATE title=VALUES(title);

-- ═══════════════════════════════════════════════════════════════
-- GREETINGS — lời chúc đã gửi
-- ═══════════════════════════════════════════════════════════════
INSERT INTO greetings (id, family_id, sender_id, receiver_id, content, occasion, read_at, created_at) VALUES
('gr-01', 'fam-nguyen', 'u-tuan-001', 'u-ba-001',
  'Bà ơi, con chúc bà sinh nhật vui vẻ, sức khoẻ dồi dào! 🎂 Con nhớ bà lắm, cuối tuần này con về thăm bà nhé!',
  'birthday', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
('gr-02', 'fam-nguyen', 'u-ba-001',   'u-tuan-001',
  'Bà cảm ơn con Tuấn nhiều lắm. Bà khoẻ lắm, con đừng lo. Nhớ ăn uống đầy đủ nha con! ❤️',
  'birthday', NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 9 DAY),
('gr-03', 'fam-nguyen', 'u-tuan-001', 'u-ba-001',
  'Chào buổi sáng bà! Hôm nay trời đẹp bà có đi bộ không? Con đang ở Sài Gòn nhớ bà quá 🌸',
  NULL, NULL, NOW() - INTERVAL 1 DAY),
('gr-04', 'fam-tran', 'u-minh-002',  'u-ong-002',
  'Ông ơi, con gửi ông mấy tấm ảnh chụp hồi đi Đà Lạt. Ông xem thử có đẹp không ạ? 📸',
  NULL, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY)
ON DUPLICATE KEY UPDATE content=VALUES(content);

-- ═══════════════════════════════════════════════════════════════
-- GREETING TEMPLATES
-- ═══════════════════════════════════════════════════════════════
INSERT IGNORE INTO greeting_templates (occasion, style, content) VALUES
('birthday', 'warm',
  '🎂 Chúc mừng sinh nhật! Chúc Ông/Bà luôn mạnh khoẻ, vui vẻ và bình an. Con yêu Ông/Bà nhiều lắm! ❤️'),
('birthday', 'warm',
  '🌸 Sinh nhật Ông/Bà hôm nay, con chúc Ông/Bà trường thọ, phúc lộc đầy nhà. Cuối tuần con về thăm Ông/Bà nha!'),
('traditional', 'formal',
  '🧧 Chúc mừng năm mới! Kính chúc Ông/Bà năm mới vạn sự như ý, sức khoẻ dồi dào, gia đình hạnh phúc!'),
('traditional', 'warm',
  '🏮 Tết đến rồi! Con chúc Ông/Bà một năm mới nhiều sức khoẻ, bình an và niềm vui bên gia đình.'),
('morning', 'warm',
  '☀️ Chào buổi sáng Ông/Bà! Ông/Bà có ngủ ngon không ạ? Hôm nay trời đẹp, nhớ ra ngoài đi dạo cho khoẻ nha!'),
('morning', 'funny',
  '🌺 Buổi sáng tốt lành Ông/Bà ơi! Con đang nghĩ đến Ông/Bà. Chúc Ông/Bà ngày mới vui vẻ và khoẻ mạnh!'),
('health', 'warm',
  '💊 Ông/Bà ơi, nhớ uống thuốc đúng giờ nha! Con lo cho sức khoẻ của Ông/Bà lắm. Ông/Bà cần gì cứ gọi cho con!'),
('general', 'warm',
  '❤️ Con nghĩ đến Ông/Bà nhiều lắm. Ông/Bà có khoẻ không ạ? Con đang bận một chút nhưng cuối tuần sẽ về thăm!'),
('general', 'warm',
  '🌻 Gửi Ông/Bà những điều tốt đẹp nhất trong ngày hôm nay. Con yêu Ông/Bà!');

-- ═══════════════════════════════════════════════════════════════
-- HEALTH RECORDS — dữ liệu sức khoẻ 7 ngày gần nhất
-- ═══════════════════════════════════════════════════════════════
INSERT INTO health_records (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm) VALUES
-- Bà Lan (gia đình Nguyễn) — đi bộ ít, uống nước cũng ít
('hr-ba-01', 'u-ba-001', CURDATE() - INTERVAL 6 DAY, 2100, 3000, 800,  1500, 52.5, 155.0),
('hr-ba-02', 'u-ba-001', CURDATE() - INTERVAL 5 DAY, 3200, 3000, 1200, 1500, 52.5, 155.0),
('hr-ba-03', 'u-ba-001', CURDATE() - INTERVAL 4 DAY, 1800, 3000, 900,  1500, NULL, NULL),
('hr-ba-04', 'u-ba-001', CURDATE() - INTERVAL 3 DAY, 3500, 3000, 1500, 1500, NULL, NULL),
('hr-ba-05', 'u-ba-001', CURDATE() - INTERVAL 2 DAY, 2800, 3000, 1100, 1500, NULL, NULL),
('hr-ba-06', 'u-ba-001', CURDATE() - INTERVAL 1 DAY, 4100, 3000, 1400, 1500, NULL, NULL),
('hr-ba-07', 'u-ba-001', CURDATE(),                  1200, 3000, 600,  1500, NULL, NULL),
-- Ông Hùng (gia đình Trần) — năng động hơn
('hr-ong-01', 'u-ong-002', CURDATE() - INTERVAL 6 DAY, 4500, 5000, 1800, 2000, 68.0, 168.0),
('hr-ong-02', 'u-ong-002', CURDATE() - INTERVAL 5 DAY, 6200, 5000, 2200, 2000, 68.0, 168.0),
('hr-ong-03', 'u-ong-002', CURDATE() - INTERVAL 4 DAY, 5100, 5000, 1900, 2000, NULL, NULL),
('hr-ong-04', 'u-ong-002', CURDATE() - INTERVAL 3 DAY, 3800, 5000, 1600, 2000, NULL, NULL),
('hr-ong-05', 'u-ong-002', CURDATE() - INTERVAL 2 DAY, 7200, 5000, 2400, 2000, NULL, NULL),
('hr-ong-06', 'u-ong-002', CURDATE() - INTERVAL 1 DAY, 5800, 5000, 2000, 2000, NULL, NULL),
('hr-ong-07', 'u-ong-002', CURDATE(),                  2100, 5000, 900,  2000, NULL, NULL)
ON DUPLICATE KEY UPDATE steps=VALUES(steps);

-- ═══════════════════════════════════════════════════════════════
-- MEDICATIONS — lịch uống thuốc của ông bà
-- ═══════════════════════════════════════════════════════════════
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, is_active, notes) VALUES
('med-ba-01', 'u-ba-001', 'u-tuan-001',
  'Huyết áp Amlodipine', '5mg — 1 viên',
  '["07:00"]',
  CURDATE() - INTERVAL 30 DAY, 1,
  'Uống sau ăn sáng, không bỏ bữa'),
('med-ba-02', 'u-ba-001', 'u-tuan-001',
  'Canxi D3', '1 viên',
  '["12:00", "20:00"]',
  CURDATE() - INTERVAL 14 DAY, 1,
  'Uống cùng bữa cơm'),
('med-ong-01', 'u-ong-002', 'u-minh-002',
  'Tiểu đường Metformin', '500mg — 1 viên',
  '["07:30", "19:30"]',
  CURDATE() - INTERVAL 60 DAY, 1,
  'Uống ngay sau bữa ăn, không được bỏ'),
('med-ong-02', 'u-ong-002', 'u-minh-002',
  'Vitamin tổng hợp', '1 viên',
  '["08:00"]',
  CURDATE() - INTERVAL 7 DAY, 1,
  NULL)
ON DUPLICATE KEY UPDATE medication_name=VALUES(medication_name);

-- ═══════════════════════════════════════════════════════════════
-- MEDICATION LOGS — log hôm nay (medication_id + scheduled_time "HH:MM" + log_date, khớp
-- server/src/services/medicationLogs.ts — KHÔNG phải reminder_id/DATETIME như bản seed cũ)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status, taken_at) VALUES
('ml-01', 'med-ba-01', 'u-ba-001', '07:00', CURDATE(), 'taken', CONCAT(CURDATE(), ' 07:12:00')),
('ml-02', 'med-ba-02', 'u-ba-001', '12:00', CURDATE(), 'pending', NULL),
('ml-03', 'med-ong-01', 'u-ong-002', '07:30', CURDATE(), 'taken', CONCAT(CURDATE(), ' 07:35:00')),
('ml-04', 'med-ong-02', 'u-ong-002', '08:00', CURDATE(), 'skipped', NULL)
ON DUPLICATE KEY UPDATE status=VALUES(status);

-- ═══════════════════════════════════════════════════════════════
-- WIDGET STATE — 1 dòng/gia đình (data JSON), KHÔNG phải 1 dòng/user như bản seed cũ
-- (khớp server/src/routes/widget.ts + cron 23:00 ở server/src/index.ts)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO widget_state (id, family_id, data) VALUES
('ws-nguyen', 'fam-nguyen', JSON_OBJECT(
  'upcoming_events', JSON_ARRAY(JSON_OBJECT('title', 'Sinh nhật Bà Nội', 'solar_date', '2025-05-15', 'event_type', 'birthday')),
  'updated_at', NOW())),
('ws-tran', 'fam-tran', JSON_OBJECT(
  'upcoming_events', JSON_ARRAY(JSON_OBJECT('title', 'Giỗ Bà Cố', 'solar_date', '2025-08-10', 'event_type', 'death_anniversary')),
  'updated_at', NOW()))
ON DUPLICATE KEY UPDATE data=VALUES(data);

-- ═══════════════════════════════════════════════════════════════
-- KIỂM TRA NHANH
-- ═══════════════════════════════════════════════════════════════
SELECT '✅ Seed hoàn tất!' AS status;
SELECT CONCAT('Users: ', COUNT(*))    AS summary FROM users;
SELECT CONCAT('Families: ', COUNT(*)) AS summary FROM families;
SELECT CONCAT('Memories: ', COUNT(*)) AS summary FROM memories;
SELECT CONCAT('Events: ', COUNT(*))   AS summary FROM calendar_events;
SELECT CONCAT('Greetings: ', COUNT(*))AS summary FROM greetings;
SELECT CONCAT('Health records: ', COUNT(*)) AS summary FROM health_records;
SELECT CONCAT('Medications: ', COUNT(*))    AS summary FROM medications;
