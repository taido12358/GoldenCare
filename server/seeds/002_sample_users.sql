USE golden_memories;

-- ── Users mẫu ────────────────────────────────────────────────────────────────
-- Mật khẩu không dùng — đăng nhập qua OTP
-- Ở chế độ dev, OTP bất kỳ 6 chữ số đều được (hoặc dùng script login bên dưới)

INSERT IGNORE INTO users (id, phone, name, role, font_size) VALUES
  ('u-grandchild-1', '0901000001', 'Nguyễn Minh Tuấn',  'grandchild', 'normal'),
  ('u-grandchild-2', '0901000002', 'Trần Thị Hoa',      'grandchild', 'normal'),
  ('u-elder-1',      '0901000003', 'Nguyễn Văn Bình',   'elder',      'large'),
  ('u-elder-2',      '0901000004', 'Lê Thị Mai',        'elder',      'large');

-- ── Dòng họ mẫu (ADR-0011) — families.family_group_id NOT NULL từ migration 026 ─────────────────
INSERT IGNORE INTO family_groups (id, name, invite_code, subscription_plan, subscription_owner_id) VALUES
  ('grp-001', 'Dòng họ Nguyễn', 'GRPNGUYEN', 'premium', 'u-grandchild-1');

-- ── Gia đình mẫu ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO families (id, name, invite_code, subscription_plan, created_by, family_group_id) VALUES
  ('fam-001', 'Gia đình Nguyễn', 'NGUYEN', 'premium', 'u-grandchild-1', 'grp-001');

-- ── Thành viên ───────────────────────────────────────────────────────────────
INSERT IGNORE INTO family_members (id, family_id, user_id, role) VALUES
  ('fm-001', 'fam-001', 'u-grandchild-1', 'admin'),
  ('fm-002', 'fam-001', 'u-grandchild-2', 'member'),
  ('fm-003', 'fam-001', 'u-elder-1',      'elder'),
  ('fm-004', 'fam-001', 'u-elder-2',      'elder');

-- ── Vai trò cấp dòng họ (group_members) — admin gia đình mẫu cũng là group_admin ────────────────
INSERT IGNORE INTO group_members (id, group_id, user_id, role) VALUES
  ('gm-001', 'grp-001', 'u-grandchild-1', 'group_admin');

-- ── Subscription premium cho gia đình mẫu ────────────────────────────────────
INSERT IGNORE INTO subscriptions (id, family_id, plan, storage_limit_bytes, expires_at) VALUES
  ('sub-001', 'fam-001', 'premium', 10737418240, DATE_ADD(NOW(), INTERVAL 30 DAY));

-- ── Kỷ niệm mẫu ──────────────────────────────────────────────────────────────
INSERT IGNORE INTO memories (id, family_id, title, description, event_date, created_by) VALUES
  ('mem-001', 'fam-001', 'Sinh nhật ông Bình 2024',
   'Cả gia đình quây quần tổ chức sinh nhật lần thứ 70 cho ông. Một buổi tối thật ấm áp và đáng nhớ.',
   '2024-03-15', 'u-grandchild-1'),
  ('mem-002', 'fam-001', 'Tết Nguyên Đán 2025',
   'Năm nay cả nhà về đông đủ, cùng nhau gói bánh chưng và đón giao thừa.',
   '2025-01-29', 'u-grandchild-1'),
  ('mem-003', 'fam-001', 'Đám cưới vàng ông bà 2023',
   'Kỷ niệm 50 năm ngày cưới của ông bà. Con cháu tổ chức tiệc bất ngờ.',
   '2023-11-20', 'u-grandchild-2');

-- ── Sự kiện lịch mẫu ─────────────────────────────────────────────────────────
INSERT IGNORE INTO calendar_events (id, family_id, title, event_type, solar_date, lunar_month, lunar_day, recurrence, remind_days_before, created_by) VALUES
  ('ev-001', 'fam-001', 'Sinh nhật ông Bình',   'birthday',          '2026-03-15', 2,  15, 'yearly', 3, 'u-grandchild-1'),
  ('ev-002', 'fam-001', 'Sinh nhật bà Mai',     'birthday',          '2026-07-20', 6,  18, 'yearly', 3, 'u-grandchild-1'),
  ('ev-003', 'fam-001', 'Giỗ cụ nội',          'death_anniversary', '2026-09-05', 7,  12, 'yearly', 7, 'u-grandchild-1'),
  ('ev-004', 'fam-001', 'Tết Nguyên Đán 2027', 'holiday',           '2027-01-29', 1,   1, 'yearly', 7, 'u-grandchild-1'),
  ('ev-005', 'fam-001', 'Kỷ niệm ngày cưới',   'anniversary',       '2026-11-20', 10,  8, 'yearly', 3, 'u-grandchild-2');

-- ── Lời chúc mẫu ─────────────────────────────────────────────────────────────
INSERT IGNORE INTO greetings (id, family_id, sender_id, receiver_id, occasion, content, created_at) VALUES
  ('gr-001', 'fam-001', 'u-grandchild-1', 'u-elder-1', 'Sinh nhật',
   'Chúc mừng sinh nhật ông! Con chúc ông luôn mạnh khoẻ, vui vẻ. Cả nhà nhớ ông lắm!',
   DATE_SUB(NOW(), INTERVAL 5 DAY)),
  ('gr-002', 'fam-001', 'u-grandchild-2', 'u-elder-2', 'Vu Lan',
   'Nhân mùa Vu Lan, con kính chúc bà sức khoẻ dồi dào, tâm an hạnh phúc. Con yêu bà!',
   DATE_SUB(NOW(), INTERVAL 2 DAY)),
  ('gr-003', 'fam-001', 'u-grandchild-1', 'u-elder-2', 'Tết Nguyên Đán',
   'Chúc mừng năm mới bà! Chúc bà năm mới vạn sự như ý, gia đình sum vầy.',
   DATE_SUB(NOW(), INTERVAL 10 DAY));

-- ── Dữ liệu sức khoẻ mẫu (ông Bình) ─────────────────────────────────────────
INSERT IGNORE INTO health_records (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm) VALUES
  ('hr-001', 'u-elder-1', CURDATE(),                    4200, 6000, 1200, 1500, 68.5, 165.0),
  ('hr-002', 'u-elder-1', DATE_SUB(CURDATE(),INTERVAL 1 DAY), 5800, 6000, 1800, 1500, 68.5, 165.0),
  ('hr-003', 'u-elder-1', DATE_SUB(CURDATE(),INTERVAL 2 DAY), 3100, 6000,  900, 1500, 68.5, 165.0);

-- ── Thuốc mẫu (ông Bình) ─────────────────────────────────────────────────────
INSERT IGNORE INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, is_active, notes) VALUES
  ('med-001', 'u-elder-1', 'u-grandchild-1', 'Amlodipine 5mg',
   '1 viên / ngày', '["07:00"]', DATE_SUB(CURDATE(), INTERVAL 30 DAY), 1,
   'Thuốc huyết áp — uống sau bữa sáng'),
  ('med-002', 'u-elder-1', 'u-grandchild-1', 'Vitamin D3 1000IU',
   '1 viên / ngày', '["12:00"]', DATE_SUB(CURDATE(), INTERVAL 14 DAY), 1,
   'Uống sau bữa trưa'),
  ('med-003', 'u-elder-1', 'u-grandchild-1', 'Aspirin 81mg',
   '1 viên / ngày', '["07:30"]', DATE_SUB(CURDATE(), INTERVAL 60 DAY), 1,
   'Uống cùng bữa sáng');

-- ── OTP sẵn sàng dùng ngay (code=111111, hết hạn 1 năm) ─────────────────────
-- Dùng để đăng nhập nhanh khi test mà không cần đọc terminal
INSERT IGNORE INTO otp_codes (phone, code, expires_at) VALUES
  ('0901000001', '111111', DATE_ADD(NOW(), INTERVAL 1 YEAR)),
  ('0901000002', '111111', DATE_ADD(NOW(), INTERVAL 1 YEAR)),
  ('0901000003', '111111', DATE_ADD(NOW(), INTERVAL 1 YEAR)),
  ('0901000004', '111111', DATE_ADD(NOW(), INTERVAL 1 YEAR));
