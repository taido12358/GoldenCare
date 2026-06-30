-- Golden Memories — Dữ liệu mẫu thực tế (gia đình Việt Nam)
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
('u-ong-002',   '0912345679', 'Ông Trần Văn Hùng', 'elder',      'large',   NOW());

-- ═══════════════════════════════════════════════════════════════
-- FAMILIES
-- ═══════════════════════════════════════════════════════════════
INSERT INTO families (id, name, invite_code, created_by, created_at) VALUES
('fam-nguyen', 'Gia đình Nguyễn', 'NGU001', 'u-tuan-001', NOW()),
('fam-tran',   'Gia đình Trần',   'TRN002', 'u-minh-002', NOW());

-- ═══════════════════════════════════════════════════════════════
-- FAMILY MEMBERS
-- ═══════════════════════════════════════════════════════════════
INSERT INTO family_members (id, family_id, user_id, role, nickname) VALUES
('fm-01', 'fam-nguyen', 'u-tuan-001', 'admin',  'Con Tuấn'),
('fm-02', 'fam-nguyen', 'u-ba-001',   'elder',  'Bà Nội'),
('fm-03', 'fam-tran',   'u-minh-002', 'admin',  'Con Quân'),
('fm-04', 'fam-tran',   'u-ong-002',  'elder',  'Ông Nội');

-- ═══════════════════════════════════════════════════════════════
-- SUBSCRIPTIONS (mặc định Free)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes, storage_used_bytes, storage_percent) VALUES
('sub-nguyen', 'fam-nguyen', 'free', 1073741824, 52428800, 4.88),  -- dùng 50MB / 1GB
('sub-tran',   'fam-tran',   'free', 1073741824, 10485760, 0.98);  -- dùng 10MB / 1GB

-- ═══════════════════════════════════════════════════════════════
-- MEMORIES — kỷ niệm gia đình
-- ═══════════════════════════════════════════════════════════════
INSERT INTO memories (id, family_id, created_by, title, description, event_date, cover_photo_url, photo_count) VALUES
('mem-01', 'fam-nguyen', 'u-tuan-001',
  'Tết Nguyên Đán 2024',
  'Cả gia đình sum họp, cùng nhau gói bánh chưng và đón giao thừa.',
  '2024-02-10',
  'https://picsum.photos/seed/tet2024/800/600',
  12),
('mem-02', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Bà lần thứ 70',
  'Bữa tiệc nhỏ ấm cúng mừng sinh nhật bà, con cháu từ Sài Gòn về đông đủ.',
  '2024-05-15',
  'https://picsum.photos/seed/binhday70/800/600',
  8),
('mem-03', 'fam-nguyen', 'u-tuan-001',
  'Chuyến du lịch Đà Lạt',
  'Gia đình đi chơi Đà Lạt 3 ngày 2 đêm, thời tiết mát mẻ tuyệt vời.',
  '2024-08-20',
  'https://picsum.photos/seed/dalat2024/800/600',
  24),
('mem-04', 'fam-tran', 'u-minh-002',
  'Giỗ Tổ Hùng Vương 2024',
  'Cả nhà đi lễ chùa cầu bình an cho gia đình.',
  '2024-04-18',
  'https://picsum.photos/seed/gioTo2024/800/600',
  5);

-- ═══════════════════════════════════════════════════════════════
-- CALENDAR EVENTS — ngày giỗ, sinh nhật, lễ truyền thống
-- ═══════════════════════════════════════════════════════════════
INSERT INTO calendar_events (id, family_id, created_by, title, event_type, solar_date, lunar_month, lunar_day, use_lunar, recur_yearly, notes) VALUES
-- Gia đình Nguyễn
('ev-01', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Bà Nội', 'birthday',
  '2025-05-15', 4, 18, 1, 1,
  'Bà thích ăn bánh kem dâu tây'),
('ev-02', 'fam-nguyen', 'u-tuan-001',
  'Giỗ Ông Nội', 'death_anniversary',
  '2025-07-22', 6, 7, 1, 1,
  'Cúng lúc 10 giờ sáng, nhớ mua hoa cúc vàng'),
('ev-03', 'fam-nguyen', 'u-tuan-001',
  'Tết Nguyên Đán 2026', 'traditional',
  '2026-01-29', 1, 1, 1, 1,
  'Năm Ngọ, về quê sớm từ 27 tháng Chạp'),
('ev-04', 'fam-nguyen', 'u-tuan-001',
  'Sinh nhật Tuấn Anh', 'birthday',
  '2025-09-03', 7, 11, 0, 1,
  NULL),
-- Gia đình Trần
('ev-05', 'fam-tran', 'u-minh-002',
  'Giỗ Bà Cố', 'death_anniversary',
  '2025-08-10', 6, 25, 1, 1,
  'Cúng giỗ tại nhà Bác Hai, đường Lê Lợi'),
('ev-06', 'fam-tran', 'u-minh-002',
  'Sinh nhật Ông Nội', 'birthday',
  '2025-11-20', 10, 10, 1, 1,
  'Ông thích ăn bún bò Huế'),
('ev-07', 'fam-tran', 'u-minh-002',
  'Trung Thu 2025', 'traditional',
  '2025-10-06', 8, 15, 1, 1,
  'Mua đèn lồng cho các em nhỏ');

-- ═══════════════════════════════════════════════════════════════
-- GREETINGS — lời chúc đã gửi
-- ═══════════════════════════════════════════════════════════════
INSERT INTO greetings (id, family_id, sender_id, receiver_id, content, occasion, is_read, sent_at) VALUES
('gr-01', 'fam-nguyen', 'u-tuan-001', 'u-ba-001',
  'Bà ơi, con chúc bà sinh nhật vui vẻ, sức khoẻ dồi dào! 🎂 Con nhớ bà lắm, cuối tuần này con về thăm bà nhé!',
  'birthday', 1, NOW() - INTERVAL 10 DAY),
('gr-02', 'fam-nguyen', 'u-ba-001',   'u-tuan-001',
  'Bà cảm ơn con Tuấn nhiều lắm. Bà khoẻ lắm, con đừng lo. Nhớ ăn uống đầy đủ nha con! ❤️',
  'birthday', 1, NOW() - INTERVAL 9 DAY),
('gr-03', 'fam-nguyen', 'u-tuan-001', 'u-ba-001',
  'Chào buổi sáng bà! Hôm nay trời đẹp bà có đi bộ không? Con đang ở Sài Gòn nhớ bà quá 🌸',
  NULL, 0, NOW() - INTERVAL 1 DAY),
('gr-04', 'fam-tran', 'u-minh-002',  'u-ong-002',
  'Ông ơi, con gửi ông mấy tấm ảnh chụp hồi đi Đà Lạt. Ông xem thử có đẹp không ạ? 📸',
  NULL, 1, NOW() - INTERVAL 5 DAY);

-- ═══════════════════════════════════════════════════════════════
-- GREETING TEMPLATES
-- ═══════════════════════════════════════════════════════════════
INSERT INTO greeting_templates (occasion, content) VALUES
('birthday',
  '🎂 Chúc mừng sinh nhật! Chúc Ông/Bà luôn mạnh khoẻ, vui vẻ và bình an. Con yêu Ông/Bà nhiều lắm! ❤️'),
('birthday',
  '🌸 Sinh nhật Ông/Bà hôm nay, con chúc Ông/Bà trường thọ, phúc lộc đầy nhà. Cuối tuần con về thăm Ông/Bà nha!'),
('traditional',
  '🧧 Chúc mừng năm mới! Kính chúc Ông/Bà năm mới vạn sự như ý, sức khoẻ dồi dào, gia đình hạnh phúc!'),
('traditional',
  '🏮 Tết đến rồi! Con chúc Ông/Bà một năm mới nhiều sức khoẻ, bình an và niềm vui bên gia đình.'),
('morning',
  '☀️ Chào buổi sáng Ông/Bà! Ông/Bà có ngủ ngon không ạ? Hôm nay trời đẹp, nhớ ra ngoài đi dạo cho khoẻ nha!'),
('morning',
  '🌺 Buổi sáng tốt lành Ông/Bà ơi! Con đang nghĩ đến Ông/Bà. Chúc Ông/Bà ngày mới vui vẻ và khoẻ mạnh!'),
('health',
  '💊 Ông/Bà ơi, nhớ uống thuốc đúng giờ nha! Con lo cho sức khoẻ của Ông/Bà lắm. Ông/Bà cần gì cứ gọi cho con!'),
('general',
  '❤️ Con nghĩ đến Ông/Bà nhiều lắm. Ông/Bà có khoẻ không ạ? Con đang bận một chút nhưng cuối tuần sẽ về thăm!'),
('general',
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
('hr-ong-07', 'u-ong-002', CURDATE(),                  2100, 5000, 900,  2000, NULL, NULL);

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
  NULL);

-- ═══════════════════════════════════════════════════════════════
-- MEDICATION LOGS — log hôm nay
-- ═══════════════════════════════════════════════════════════════
INSERT INTO medication_logs (id, reminder_id, user_id, scheduled_time, status, taken_at) VALUES
('ml-01', 'med-ba-01', 'u-ba-001',
  CONCAT(CURDATE(), ' 07:00:00'), 'taken', CONCAT(CURDATE(), ' 07:12:00')),
('ml-02', 'med-ba-02', 'u-ba-001',
  CONCAT(CURDATE(), ' 12:00:00'), 'pending', NULL),
('ml-03', 'med-ong-01', 'u-ong-002',
  CONCAT(CURDATE(), ' 07:30:00'), 'taken', CONCAT(CURDATE(), ' 07:35:00')),
('ml-04', 'med-ong-02', 'u-ong-002',
  CONCAT(CURDATE(), ' 08:00:00'), 'skipped', NULL);

-- ═══════════════════════════════════════════════════════════════
-- WIDGET STATES — dữ liệu hiển thị widget cho ông bà
-- ═══════════════════════════════════════════════════════════════
INSERT INTO widget_states (id, user_id, photo_url, greeting_content, greeting_sender_name, event_reminder) VALUES
('ws-01', 'u-ba-001',
  'https://picsum.photos/seed/binhday70/400/400',
  'Chào buổi sáng bà! Hôm nay trời đẹp bà có đi bộ không? Con đang ở Sài Gòn nhớ bà quá 🌸',
  'Con Tuấn Anh',
  '🎂 Sinh nhật Bà còn 127 ngày nữa!'),
('ws-02', 'u-ong-002',
  'https://picsum.photos/seed/gioTo2024/400/400',
  'Ông ơi, con gửi ông mấy tấm ảnh chụp hồi đi Đà Lạt. Ông xem thử có đẹp không ạ? 📸',
  'Con Minh Quân',
  NULL);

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
