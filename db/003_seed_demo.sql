-- ═══════════════════════════════════════════════════════════════════════════
-- Golden Memories — Dữ liệu Demo cho Giáo Viên
-- Chạy SAU khi đã có schema + 002_seed.sql (không xung đột vì dùng id mới)
-- 3 gia đình · 10 người dùng · 15 kỷ niệm · 25+ lời chúc · 18 sự kiện · 20 template
-- ═══════════════════════════════════════════════════════════════════════════
SET NAMES utf8mb4;
USE golden_memories;

-- ═══════════════════════════════════════════════════════════════
-- USERS — 3 gia đình, mỗi gia đình đủ thành viên thật
-- ═══════════════════════════════════════════════════════════════
INSERT INTO users (id, phone, name, role, font_size, birth_date, created_at) VALUES
-- ── Gia đình Phạm (Hà Nội) ──────────────────────────────────────
('u-hung-p',  '0908111222', 'Phạm Việt Hùng',    'grandchild', 'normal',   '1992-09-03', NOW() - INTERVAL 90 DAY),
('u-thu-p',   '0908111223', 'Trần Thị Thu',       'grandchild', 'normal',   '1994-03-18', NOW() - INTERVAL 90 DAY),
('u-ba-p',    '0908111224', 'Bà Phạm Thị Hoa',   'elder',      'x-large',  '1954-05-20', NOW() - INTERVAL 90 DAY),
('u-ong-p',   '0908111225', 'Ông Phạm Văn Đức',  'elder',      'large',    '1950-11-12', NOW() - INTERVAL 90 DAY),
-- ── Gia đình Lê (TP.HCM) ────────────────────────────────────────
('u-linh-l',  '0917222333', 'Lê Thanh Linh',      'grandchild', 'normal',   '1990-07-25', NOW() - INTERVAL 60 DAY),
('u-nam-l',   '0917222334', 'Nguyễn Văn Nam',     'grandchild', 'normal',   '1988-12-01', NOW() - INTERVAL 60 DAY),
('u-ba-l',    '0917222335', 'Bà Lê Thị Bình',    'elder',      'x-large',  '1948-02-14', NOW() - INTERVAL 60 DAY),
-- ── Gia đình Võ (Đà Nẵng) ───────────────────────────────────────
('u-mai-v',   '0932333444', 'Võ Thị Mai',         'grandchild', 'normal',   '1995-04-08', NOW() - INTERVAL 45 DAY),
('u-ba-v',    '0932333445', 'Bà Võ Thị Kim',      'elder',      'x-large',  '1952-08-30', NOW() - INTERVAL 45 DAY),
('u-ong-v',   '0932333446', 'Ông Võ Văn Tâm',    'elder',      'large',    '1949-06-15', NOW() - INTERVAL 45 DAY)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILY GROUPS (dòng họ)
-- ═══════════════════════════════════════════════════════════════
INSERT INTO family_groups (id, name, invite_code, subscription_plan, storage_quota_bytes, subscription_owner_id, created_at) VALUES
('grp-pham', 'Dòng họ Phạm Hà Nội',  'GRPPHAM01', 'premium',    53687091200, 'u-hung-p',  NOW() - INTERVAL 90 DAY),
('grp-le',   'Dòng họ Lê Sài Gòn',   'GRPLE0002', 'basic',      21474836480, 'u-linh-l',  NOW() - INTERVAL 60 DAY),
('grp-vo',   'Dòng họ Võ Đà Nẵng',   'GRPVO0003', 'free',       3221225472,  'u-mai-v',   NOW() - INTERVAL 45 DAY)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILIES
-- ═══════════════════════════════════════════════════════════════
INSERT INTO families (id, name, invite_code, subscription_plan, created_by, family_group_id, created_at) VALUES
('fam-pham', 'Gia đình Phạm - Hà Nội',  'FAMPHAM1', 'premium', 'u-hung-p',  'grp-pham', NOW() - INTERVAL 90 DAY),
('fam-le',   'Gia đình Lê - TP.HCM',    'FAMLE001', 'basic',   'u-linh-l',  'grp-le',   NOW() - INTERVAL 60 DAY),
('fam-vo',   'Gia đình Võ - Đà Nẵng',   'FAMVO001', 'free',    'u-mai-v',   'grp-vo',   NOW() - INTERVAL 45 DAY)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ═══════════════════════════════════════════════════════════════
-- FAMILY MEMBERS
-- ═══════════════════════════════════════════════════════════════
INSERT INTO family_members (id, family_id, user_id, role) VALUES
('fm-p01', 'fam-pham', 'u-hung-p',  'admin'),
('fm-p02', 'fam-pham', 'u-thu-p',   'member'),
('fm-p03', 'fam-pham', 'u-ba-p',    'elder'),
('fm-p04', 'fam-pham', 'u-ong-p',   'elder'),
('fm-l01', 'fam-le',   'u-linh-l',  'admin'),
('fm-l02', 'fam-le',   'u-nam-l',   'member'),
('fm-l03', 'fam-le',   'u-ba-l',    'elder'),
('fm-v01', 'fam-vo',   'u-mai-v',   'admin'),
('fm-v02', 'fam-vo',   'u-ba-v',    'elder'),
('fm-v03', 'fam-vo',   'u-ong-v',   'elder')
ON DUPLICATE KEY UPDATE role=VALUES(role);

INSERT INTO group_members (id, group_id, user_id, role) VALUES
('gm-p01', 'grp-pham', 'u-hung-p', 'group_admin'),
('gm-l01', 'grp-le',   'u-linh-l', 'group_admin'),
('gm-v01', 'grp-vo',   'u-mai-v',  'group_admin')
ON DUPLICATE KEY UPDATE role=VALUES(role);

-- ═══════════════════════════════════════════════════════════════
-- SUBSCRIPTIONS
-- ═══════════════════════════════════════════════════════════════
INSERT INTO subscriptions (id, family_id, plan, storage_limit_bytes, storage_used_bytes) VALUES
('sub-pham', 'fam-pham', 'premium', 53687091200, 2684354560),  -- dùng 2.5 GB / 50 GB
('sub-le',   'fam-le',   'basic',   21474836480,  838860800),  -- dùng 800 MB / 20 GB
('sub-vo',   'fam-vo',   'free',     3221225472,   52428800)   -- dùng 50 MB / 3 GB
ON DUPLICATE KEY UPDATE plan=VALUES(plan);

-- ═══════════════════════════════════════════════════════════════
-- MEMORIES — 15 kỷ niệm đẹp, cảm xúc, đủ loại
-- ═══════════════════════════════════════════════════════════════
INSERT INTO memories (id, family_id, created_by, title, description, event_date, location, cover_photo_url) VALUES

-- Gia đình Phạm (Hà Nội) — 6 kỷ niệm
('dmem-01', 'fam-pham', 'u-hung-p',
  'Tết Giáp Thìn 2024 — Cả nhà sum vầy',
  'Năm nay là lần đầu tiên sau 5 năm cả nhà đủ mặt đón giao thừa tại Hà Nội. Anh Hùng từ TP.HCM bay về sớm, chị Thu từ Nhật về thăm bà nội. Ông bà ngồi giữa sân nhìn các cháu chạy pháo bông, nụ cười không tắt cả đêm. Bà nội nói: "Năm nay Tết ý nghĩa nhất đời bà rồi!"',
  '2024-02-10', 'Hà Nội',
  'https://picsum.photos/seed/tet-pham-2024/800/600'),

('dmem-02', 'fam-pham', 'u-hung-p',
  'Sinh nhật Bà Nội tròn 70 tuổi',
  'Bữa tiệc sinh nhật bà nội tại nhà hàng Hương Việt. Con cháu chuẩn bị bí mật suốt 1 tháng: đặt bánh kem hình hoa sen, dàn dựng slideshow ảnh 70 năm cuộc đời bà. Khi ánh đèn tắt và bài Happy Birthday vang lên, bà khóc vì hạnh phúc. Đây là khoảnh khắc không ai có thể quên.',
  '2024-05-20', 'Nhà hàng Hương Việt, Hà Nội',
  'https://picsum.photos/seed/birthday-ba-70/800/600'),

('dmem-03', 'fam-pham', 'u-thu-p',
  'Chuyến về quê Hải Dương — Thăm mộ tổ tiên',
  'Mồng 3 Tết, cả nhà cùng nhau về quê Hải Dương thắp hương mộ tổ tiên. Bọn trẻ được nghe ông nội kể chuyện về gia đình từ hồi xưa, về những năm tháng khó khăn và sự vươn lên của dòng họ. Ông nội dạy: "Nhớ gốc gác, nhớ tổ tiên — đó là cái gốc của người Việt mình."',
  '2024-02-13', 'Hải Dương',
  'https://picsum.photos/seed/ve-que-haidal/800/600'),

('dmem-04', 'fam-pham', 'u-hung-p',
  'Lễ cưới của anh Hùng và chị Thu',
  'Ngày hạnh phúc nhất của gia đình! Bà nội tự tay thêu chiếc khăn tặng cháu dâu, ông nội đọc thơ chúc mừng tự sáng tác. Tiệc cưới tổ chức tại vườn nhà, 120 khách mời, hoa tươi trang trí khắp nơi. Bà nội nói: "Từ nay nhà mình thêm con gái rồi!"',
  '2023-10-28', 'Hà Nội',
  'https://picsum.photos/seed/cuoi-hung-thu/800/600'),

('dmem-05', 'fam-pham', 'u-thu-p',
  'Mùa hè ở Sầm Sơn — Lần đầu ông bà tắm biển',
  'Lần đầu tiên trong đời, ông bà nội được đi tắm biển Sầm Sơn. Ông 74 tuổi, bà 70 tuổi, hai ông bà nắm tay nhau bước xuống nước, cười như trẻ con. Các con cháu chụp ảnh không ngừng. Ông nói: "Hóa ra biển đẹp vậy, sao mình không đi sớm hơn!"',
  '2024-07-15', 'Biển Sầm Sơn, Thanh Hóa',
  'https://picsum.photos/seed/sam-son-pham/800/600'),

('dmem-06', 'fam-pham', 'u-hung-p',
  'Giỗ Ông Nội — 1 năm ngày mất',
  'Cả gia đình quây quần làm mâm cỗ giỗ theo đúng truyền thống. Mỗi người mang một món ông yêu thích lúc còn sống: bánh cuốn Thanh Trì, nem rán, canh cua. Ông nội kể lại chuyện ngày xưa của ông nội, bọn nhỏ nghe với đôi mắt ướt. Nghĩ đến ông, lòng vừa nhớ vừa ấm.',
  '2024-09-10', 'Nhà số 15, ngõ 32, Hà Nội',
  'https://picsum.photos/seed/gio-ong-pham/800/600'),

-- Gia đình Lê (TP.HCM) — 5 kỷ niệm
('dmem-07', 'fam-le', 'u-linh-l',
  'Sinh nhật Bà Ngoại 76 tuổi — Bất ngờ từ Mỹ',
  'Chị Lan (con gái lớn của bà) từ Mỹ bay về bất ngờ cho sinh nhật mẹ. Bà không biết gì, cứ tưởng chỉ ăn cơm bình thường với con gái ở nhà. Khi chị Lan bước vào, bà khóc không nói được lời nào. Hai mẹ con ôm nhau đứng giữa phòng khách mà cả nhà nhìn không ai cầm được nước mắt.',
  '2024-02-14', 'Quận 3, TP.HCM',
  'https://picsum.photos/seed/birthday-ba-le76/800/600'),

('dmem-08', 'fam-le', 'u-linh-l',
  'Chuyến du lịch Phú Quốc — 3 thế hệ',
  'Chuyến đi đầu tiên 3 thế hệ cùng nhau: bà ngoại, ba mẹ và 2 đứa cháu nhỏ. Bà ngoại lần đầu ngồi máy bay, hồi hộp giữ chặt tay cháu gái Linh. Ở Phú Quốc, bà được ăn hải sản tươi sống, ngắm hoàng hôn trên biển. Bà cứ nói: "Già rồi mà còn được đi chơi thế này, bà mãn nguyện lắm!"',
  '2024-04-28', 'Phú Quốc, Kiên Giang',
  'https://picsum.photos/seed/phuquoc-le/800/600'),

('dmem-09', 'fam-le', 'u-nam-l',
  'Lễ thôi nôi bé Khôi — Cháu đích tôn',
  'Bé Khôi — cháu đích tôn đầu tiên của dòng họ Lê — tròn 1 tuổi. Bà ngoại tự tay nấu chè trôi nước, xôi gấc, gà luộc theo đúng nghi thức truyền thống. Bé Khôi bắt được quyển sách trong lễ bắt bông, bà vui mừng nói cháu sau này sẽ học giỏi. Nhà tràn ngập tiếng cười và mùi hương đặc trưng ngày hội gia đình.',
  '2024-06-05', 'Quận Bình Thạnh, TP.HCM',
  'https://picsum.photos/seed/thoinoi-khoi/800/600'),

('dmem-10', 'fam-le', 'u-linh-l',
  'Trung Thu 2024 — Đêm rước đèn của cháu nhỏ',
  'Bà ngoại tự làm đèn ông sao bằng tre và giấy màu cho hai đứa cháu. Cả xóm rước đèn, trẻ con hát bài Rước Đèn Tháng Tám. Bà ngoại ngồi trên ghế nhìn cháu rước đèn, mỉm cười hạnh phúc. Sau đó cả nhà phá cỗ: bánh nướng, bánh dẻo, kẹo bưởi — đúng như hồi nhỏ bà đã làm cho ba mẹ chúng.',
  '2024-09-17', 'Quận 3, TP.HCM',
  'https://picsum.photos/seed/trungtu-le/800/600'),

('dmem-11', 'fam-le', 'u-linh-l',
  'Giỗ Tổ Hùng Vương — Lễ dâng hương gia đình',
  'Dù ở thành phố nhưng gia đình Lê vẫn giữ truyền thống làm mâm cỗ dâng hương Giỗ Tổ. Bà ngoại kể lại cho các cháu nghe câu chuyện Lạc Long Quân và Âu Cơ, dặn con cháu không được quên nguồn gốc. Cả nhà mặc áo dài truyền thống, chụp ảnh lưu niệm trước bàn thờ tổ tiên.',
  '2024-04-18', 'Quận 3, TP.HCM',
  'https://picsum.photos/seed/gioto-le/800/600'),

-- Gia đình Võ (Đà Nẵng) — 4 kỷ niệm
('dmem-12', 'fam-vo', 'u-mai-v',
  'Kỷ niệm 50 năm ngày cưới Ông Bà Nội',
  'Đám cưới vàng của ông bà Võ — 50 năm bên nhau. Con cháu từ Hà Nội, Sài Gòn, Mỹ đều về đủ mặt. Ông bà mặc lại bộ áo dài chụp ảnh như ngày cưới xưa. Ông cầm tay bà nói: "Nếu cho ông sống lại, ông vẫn sẽ chọn bà." Cả phòng vỗ tay và khóc. Đây là kỷ niệm thiêng liêng nhất dòng họ Võ.',
  '2024-03-15', 'Đà Nẵng',
  'https://picsum.photos/seed/50nam-cuoi-vo/800/600'),

('dmem-13', 'fam-vo', 'u-mai-v',
  'Chuyến leo núi Sơn Trà — Ông bà và cháu gái',
  'Ông Tâm 75 tuổi vẫn leo được lên đỉnh núi Sơn Trà cùng cháu gái Mai. Ông đeo ba lô nhỏ, đi giày thể thao mới, bước từng bước chắc chắn. Lên đến nơi, ông ngồi nhìn ra biển Đông, thở phào nói: "Đẹp quá con ơi! Già rồi mà ông còn chinh phục được thì còn trẻ lắm!" Chuyến đi này cháu Mai sẽ nhớ mãi.',
  '2024-10-20', 'Bán đảo Sơn Trà, Đà Nẵng',
  'https://picsum.photos/seed/sontra-vo/800/600'),

('dmem-14', 'fam-vo', 'u-mai-v',
  'Học làm bánh nướng Trung Thu — Bà dạy cháu',
  'Bà Kim dạy cháu gái Mai làm bánh nướng Trung Thu theo công thức cũ truyền từ 3 đời. Hai bà cháu cùng nhào bột, làm nhân đậu xanh và thịt lạp, in khuôn rồi đem nướng. Bánh đầu tiên ra lò không đẹp, nhưng bà cháu cười nghiêng ngả. Bà nói: "Công thức này bà sẽ truyền cho con, con truyền cho cháu — đó là cách gia đình mình gắn kết."',
  '2024-09-14', 'Đà Nẵng',
  'https://picsum.photos/seed/banh-nuong-vo/800/600'),

('dmem-15', 'fam-vo', 'u-mai-v',
  'Xuân về — Ông trồng cây đào trước sân',
  'Mỗi năm Tết đến, ông Tâm đều tự tay chăm cây đào nhà mình. Năm nay ông và cháu Mai cùng nhau trồng thêm 1 cây đào mới, dặn: "Cây này là của bà cháu mình, năm sau nó ra hoa cũng là lúc nhà mình đón Tết vui vẻ." Hình ảnh ông cúi xuống đất trồng cây cùng cháu gái bé nhỏ là khoảnh khắc đẹp nhất mùa Xuân.',
  '2024-01-20', 'Đà Nẵng',
  'https://picsum.photos/seed/trong-dao-vo/800/600')

ON DUPLICATE KEY UPDATE title=VALUES(title);

-- ═══════════════════════════════════════════════════════════════
-- CALENDAR EVENTS — 18 sự kiện phong phú
-- ═══════════════════════════════════════════════════════════════
INSERT INTO calendar_events (id, family_id, created_by, title, event_type, solar_date, lunar_month, lunar_day, recurrence, notes) VALUES

-- Gia đình Phạm (Hà Nội)
('dev-p01', 'fam-pham', 'u-hung-p',
  'Sinh nhật Bà Nội Hoa', 'birthday',
  '2025-05-20', 4, 3, 'lunar_yearly',
  'Bà thích hoa hồng đỏ. Đặt bánh kem trước 1 ngày. Nhớ làm bữa cơm gia đình đầy đủ.'),

('dev-p02', 'fam-pham', 'u-hung-p',
  'Giỗ Cụ Nội (ông nội của ông)', 'death_anniversary',
  '2025-07-10', 5, 25, 'lunar_yearly',
  'Cúng lúc 9 giờ sáng. Mua hương trầm, hoa cúc vàng, giấy tiền vàng. Làm cỗ đủ 7 món.'),

('dev-p03', 'fam-pham', 'u-hung-p',
  'Sinh nhật Ông Nội Đức', 'birthday',
  '2025-11-12', NULL, NULL, 'yearly',
  'Ông thích ăn bánh cuốn Thanh Trì và uống trà sen. Đặt bàn nhà hàng trước 3 ngày.'),

('dev-p04', 'fam-pham', 'u-hung-p',
  'Tết Nguyên Đán 2026', 'holiday',
  '2026-01-29', 1, 1, 'lunar_yearly',
  'Về quê từ 27 Tháng Chạp. Mua quà biếu cho bà con nội ngoại. Nhớ chuẩn bị bao lì xì đỏ.'),

('dev-p05', 'fam-pham', 'u-thu-p',
  'Kỷ niệm ngày cưới Hùng - Thu', 'anniversary',
  '2025-10-28', NULL, NULL, 'yearly',
  'Đặt bàn ăn tối lãng mạn. Mua hoa hồng cho vợ. Làm album ảnh gia đình năm đầu tiên.'),

('dev-p06', 'fam-pham', 'u-hung-p',
  'Rằm Tháng Giêng — Lễ chùa cầu an', 'holiday',
  '2026-02-12', 1, 15, 'lunar_yearly',
  'Đi chùa Hà cả gia đình. Thắp hương, cầu bình an cho ông bà. Ăn chay cả ngày.'),

-- Gia đình Lê (TP.HCM)
('dev-l01', 'fam-le', 'u-linh-l',
  'Sinh nhật Bà Ngoại Bình', 'birthday',
  '2025-02-14', 1, 16, 'lunar_yearly',
  'Bà thích bánh bò dừa và chè đậu xanh. Cả con cháu từ nước ngoài về đông đủ nếu có thể.'),

('dev-l02', 'fam-le', 'u-linh-l',
  'Giỗ Ông Ngoại', 'death_anniversary',
  '2025-08-25', 7, 10, 'lunar_yearly',
  'Làm giỗ tại nhà. Nấu các món ông yêu thích lúc còn sống: canh khổ qua, cá kho tộ, dưa cải. Mời bà con họ hàng.'),

('dev-l03', 'fam-le', 'u-nam-l',
  'Sinh nhật bé Khôi tròn 2 tuổi', 'birthday',
  '2025-06-05', NULL, NULL, 'yearly',
  'Bé Khôi tròn 2 tuổi. Làm tiệc nhỏ, đặt bánh kem hình gấu bông. Chuẩn bị quà đồ chơi phát triển.'),

('dev-l04', 'fam-le', 'u-linh-l',
  'Lễ Vu Lan — Báo hiếu cha mẹ', 'holiday',
  '2025-08-10', 7, 15, 'lunar_yearly',
  'Đi chùa cả nhà dịp lễ Vu Lan. Cài hoa hồng đỏ cho bà ngoại. Tặng quà báo hiếu.'),

('dev-l05', 'fam-le', 'u-linh-l',
  'Trung Thu — Rước đèn và phá cỗ', 'holiday',
  '2025-10-06', 8, 15, 'lunar_yearly',
  'Mua đèn ông sao cho bé Khôi. Làm mâm cỗ Trung Thu: bánh nướng, bánh dẻo, kẹo bưởi. Tổ chức rước đèn hẻm.'),

-- Gia đình Võ (Đà Nẵng)
('dev-v01', 'fam-vo', 'u-mai-v',
  'Kỷ niệm 51 năm ngày cưới Ông Bà', 'anniversary',
  '2025-03-15', 1, 25, 'lunar_yearly',
  'Năm ngoái mừng vàng (50 năm), năm nay mừng thêm. Chụp ảnh gia đình 3 thế hệ. Ăn ở nhà hàng ven biển.'),

('dev-v02', 'fam-vo', 'u-mai-v',
  'Sinh nhật Bà Nội Kim', 'birthday',
  '2025-08-30', 7, 7, 'lunar_yearly',
  'Bà thích hoa mai vàng và chè hạt sen. Mời các chị em bà đến ăn tiệc nhỏ ấm cúng tại nhà.'),

('dev-v03', 'fam-vo', 'u-mai-v',
  'Sinh nhật Ông Nội Tâm', 'birthday',
  '2025-06-15', 5, 19, 'lunar_yearly',
  'Ông thích ăn mì Quảng và uống cà phê đen. Dẫn ông đi dạo bờ biển Mỹ Khê buổi sáng.'),

('dev-v04', 'fam-vo', 'u-mai-v',
  'Giỗ Tổ Tiên dòng họ Võ', 'death_anniversary',
  '2025-05-05', 3, 18, 'lunar_yearly',
  'Giỗ họ hàng năm tại nhà thờ tộc. Cả dòng họ về đông đủ. Nấu cỗ 20 mâm.'),

('dev-v05', 'fam-vo', 'u-mai-v',
  'Thanh Minh — Tảo mộ ông bà', 'holiday',
  '2026-04-04', 2, 17, 'lunar_yearly',
  'Đi tảo mộ buổi sáng sớm. Mang theo hoa tươi, nhang, vàng mã. Dọn dẹp sạch sẽ phần mộ. Cả nhà cùng đi.'),

('dev-v06', 'fam-vo', 'u-mai-v',
  'Đông Chí — Ăn chè trôi nước gia đình', 'holiday',
  '2025-12-22', 11, 3, 'lunar_yearly',
  'Truyền thống nhà Võ: ngày Đông Chí cả nhà làm chè trôi nước cùng nhau. Ông bà dạy cháu gói viên trôi.'),

('dev-v07', 'fam-vo', 'u-mai-v',
  'Sinh nhật Mai — Con gái duy nhất', 'birthday',
  '2025-04-08', NULL, NULL, 'yearly',
  'Sinh nhật Mai. Ông bà tặng vòng vàng truyền thống. Cả nhà ăn tối ở nhà hàng Bà Lan Đà Nẵng.')

ON DUPLICATE KEY UPDATE title=VALUES(title);

-- ═══════════════════════════════════════════════════════════════
-- GREETINGS — 25+ lời chúc cảm động, đủ loại dịp
-- ═══════════════════════════════════════════════════════════════
INSERT INTO greetings (id, family_id, sender_id, receiver_id, content, occasion, read_at, created_at) VALUES

-- Gia đình Phạm — lời chúc đến ông bà
('dgr-p01', 'fam-pham', 'u-hung-p', 'u-ba-p',
  'Bà ơi, con chúc bà sinh nhật vui vẻ, khoẻ mạnh và hạnh phúc! 🎂 Hôm nay bà tròn 70 tuổi — đây là sinh nhật đặc biệt nhất trong đời. Con nhớ hồi nhỏ bà hay kể chuyện cổ tích cho con nghe mỗi tối. Con lớn lên được nhờ tình yêu thương vô bờ bến của bà. Con yêu bà nhiều lắm! Cuối tuần này cả nhà về đông đủ ăn bữa cơm sum vầy với bà nhé bà ơi! ❤️',
  'birthday', NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 10 DAY),

('dgr-p02', 'fam-pham', 'u-thu-p', 'u-ba-p',
  'Bà ơi, con Thu chúc bà sinh nhật thật vui và nhiều sức khoẻ! 🌸 Con là con dâu nhưng bà thương con như con đẻ. Bà dạy con nấu ăn, dạy con cách yêu thương chồng, dạy con trở thành người vợ hiền mẹ tốt. Chưa có ngôn từ nào đủ để nói hết lòng biết ơn của con với bà. Con hứa sẽ luôn ở bên chăm sóc bà! 💕',
  'birthday', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 10 DAY),

('dgr-p03', 'fam-pham', 'u-ba-p', 'u-hung-p',
  'Con Hùng ơi! Bà cảm ơn con và con Thu đã chuẩn bị sinh nhật đẹp cho bà. Bà không nghĩ các con lại làm bà bất ngờ như thế. Hôm nay bà vui nhất đời rồi. Con cứ lo làm việc, giữ gìn sức khoẻ, bà khoẻ lắm đừng lo. Bà nhớ con mà — khi nào bận con cứ gọi điện bà nghe là được rồi! ❤️',
  'birthday', NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 9 DAY),

('dgr-p04', 'fam-pham', 'u-hung-p', 'u-ong-p',
  'Ông ơi, con chào buổi sáng! ☀️ Hôm nay trời Hà Nội đẹp lắm. Ông có ngủ ngon không? Ông nhớ uống thuốc huyết áp đúng giờ nha! Con mới mua gửi về một hộp trà sen Tây Hồ ông thích, chị Thu sẽ mang về cuối tuần. Bữa cơm cuối tuần con về ăn cùng ông bà nhé! Con nhớ ông lắm! 💚',
  NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),

('dgr-p05', 'fam-pham', 'u-ong-p', 'u-hung-p',
  'Con Hùng! Ông khoẻ lắm con đừng lo. Hôm qua ông đi bộ được 4000 bước rồi đó. Trà sen con gửi thơm lắm, ông uống sáng nay rồi. Cuối tuần về nhớ dẫn vợ về sớm, bà nội nấu cơm đợi cả chiều. Ông thương con nhiều lắm!',
  NULL, NOW() - INTERVAL 1 DAY, NOW()),

('dgr-p06', 'fam-pham', 'u-thu-p', 'u-ong-p',
  'Ông ơi, con Thu chào ông buổi sáng! 🌺 Hôm nay con gửi ông mấy tấm ảnh chụp hồi đi Sầm Sơn. Ông xem thấy vui không? Con thích nhất tấm ảnh ông và bà nắm tay nhau đứng ở mép biển — đẹp lắm ông ơi! Con sẽ in ra và đóng khung để trên bàn thờ tổ tiên nhé! ❤️',
  NULL, NULL, NOW() - INTERVAL 3 DAY),

-- Gia đình Lê — lời chúc đa dạng
('dgr-l01', 'fam-le', 'u-linh-l', 'u-ba-l',
  'Bà ngoại ơi, con Linh nhớ bà quá! 💛 Con đang ở chỗ làm mà nhớ đến hôm qua bà gọi điện hỏi thăm, con thấy ấm lòng lắm bà ơi. Hồi nhỏ con hay bệnh, bà thức suốt đêm chườm khăn ướt cho con. Bây giờ con lớn, con muốn được chăm sóc bà như bà đã chăm con. Cuối tuần con về thăm bà nhé! Con yêu bà nhiều lắm! 🌸',
  NULL, NULL, NOW() - INTERVAL 2 DAY),

('dgr-l02', 'fam-le', 'u-ba-l', 'u-linh-l',
  'Con Linh ơi! Bà đọc tin nhắn con gửi mà bà khóc đó. Bà già rồi nhưng thấy con cháu khoẻ mạnh, hạnh phúc là bà mãn nguyện lắm rồi. Con đừng lo cho bà quá mà ảnh hưởng công việc. Bà đây có anh Nam chăm sóc. Con cứ làm việc tốt, bà tự hào về con lắm!',
  NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),

('dgr-l03', 'fam-le', 'u-nam-l', 'u-ba-l',
  'Bà ơi, anh Nam chúc bà một ngày vui và nhiều sức khoẻ! ☀️ Hôm nay trời TP.HCM đẹp. Bà có muốn đi bộ trong công viên không? Anh đưa bà đi, hai bà cháu vừa đi vừa nói chuyện. Bé Khôi nhà anh cũng nhớ bà lắm, nó cứ hỏi "Bà ngoại đâu?" hoài à! 😊',
  NULL, NOW(), NOW()),

('dgr-l04', 'fam-le', 'u-linh-l', 'u-ba-l',
  'Bà ngoại ơi! 🧧 Chúc mừng năm mới! Chúc bà năm mới sức khoẻ dồi dào, bình an vô sự, con cháu luôn ở bên. Năm nay bà đã 76 tuổi nhưng vẫn khoẻ như 60. Con chúc bà sống thọ trăm tuổi để con cháu còn được báo hiếu! Lì xì Tết bà nhé! 🎊',
  'traditional', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 300 DAY),

('dgr-l05', 'fam-le', 'u-ba-l', 'u-linh-l',
  'Bà cảm ơn con Linh nhiều lắm. Bà nhận lì xì con gửi rồi. Tết này cả nhà về đông đủ bà vui lắm. Bà cầu mong con cháu sang năm mới bình an, công việc thuận lợi, gia đình hạnh phúc. Bà thương con nhiều lắm đó nha!',
  'traditional', NOW() - INTERVAL 299 DAY, NOW() - INTERVAL 299 DAY),

('dgr-l06', 'fam-le', 'u-linh-l', 'u-ba-l',
  'Bà ơi hôm nay là Lễ Vu Lan! 🌹 Con cài lên áo bà bông hồng đỏ — để nhớ bà vẫn còn đó, để con được tiếp tục yêu thương và chăm sóc bà. Con không có lời nào hay hơn, con chỉ muốn nói: Con biết ơn bà vô cùng vô tận. Bà là điều may mắn nhất trong đời con!',
  'traditional', NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 90 DAY),

('dgr-l07', 'fam-le', 'u-ba-l', 'u-linh-l',
  'Con ơi! Bà đọc tin Vu Lan con gửi mà bà khóc ngay. Bà cũng cài hoa hồng đỏ lên áo rồi. Bà còn đây, bà còn khoẻ — đó là phúc đức tổ tiên để lại và do con cháu chăm sóc bà tốt. Bà yêu con lắm đó nha!',
  'traditional', NOW() - INTERVAL 89 DAY, NOW() - INTERVAL 89 DAY),

-- Gia đình Võ — lời chúc ấm áp
('dgr-v01', 'fam-vo', 'u-mai-v', 'u-ba-v',
  'Bà ơi! 🌺 Hôm nay con gửi bà tấm ảnh hai bà cháu chụp hồi học làm bánh Trung Thu. Con nhớ buổi chiều hôm đó lắm bà ơi — bà dạy con từng bước một, bà kiên nhẫn không la mắng dù con vụng về. Bà là người thầy đầu tiên dạy con nữ công gia chánh. Bà là kho báu của con! 💛',
  NULL, NULL, NOW() - INTERVAL 5 DAY),

('dgr-v02', 'fam-vo', 'u-ba-v', 'u-mai-v',
  'Con Mai ơi! Bà cũng nhớ buổi chiều làm bánh hôm đó lắm. Bà dạy con không phải vì con cần biết — bà dạy vì bà muốn truyền lại cái bà được nhận từ bà nội bà. Mỗi lần nhìn con làm bếp, bà thấy tuổi trẻ của bà hiện ra. Con là niềm tự hào lớn nhất của bà đó con!',
  NULL, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),

('dgr-v03', 'fam-vo', 'u-mai-v', 'u-ong-v',
  'Ông ơi! 🏔️ Con vừa xem lại mấy tấm ảnh leo núi Sơn Trà hồi tháng trước. Ông 75 tuổi mà leo khoẻ hơn con luôn! Con tự hào về ông lắm. Ông là tấm gương về nghị lực và tinh thần lạc quan cho con. Con chúc ông luôn khoẻ mạnh để còn leo nhiều núi nữa cùng con nha! 💪',
  NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),

('dgr-v04', 'fam-vo', 'u-ong-v', 'u-mai-v',
  'Con Mai! Hôm qua ông đi bộ ven biển Mỹ Khê buổi sáng, trời đẹp lắm. Ông nghĩ đến hôm leo Sơn Trà cùng con. Ông già rồi nhưng còn khoẻ được ngày nào thì ông muốn tận hưởng ngày đó cùng con cháu. Con đừng lo cho ông quá — ông sẽ sống thọ để xem con lấy chồng, xem cháu ông ra đời! 😊',
  NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),

('dgr-v05', 'fam-vo', 'u-mai-v', 'u-ong-v',
  'Ông ơi, con chúc mừng sinh nhật ông! 🎂 Chúc ông trường thọ, khoẻ mạnh, bình an. Ông là người đàn ông con ngưỡng mộ nhất trong đời — 50 năm yêu thương bà, nuôi dưỡng ba mẹ con lớn khôn, luôn điềm tĩnh và vui vẻ. Con muốn sau này lớn lên được như ông — bình dị mà ý nghĩa!',
  'birthday', NOW() - INTERVAL 150 DAY, NOW() - INTERVAL 150 DAY),

('dgr-v06', 'fam-vo', 'u-ba-v', 'u-ong-v',
  'Ông ơi! Hôm nay sinh nhật ông, bà nấu tô mì Quảng thịt gà ông thích rồi đó. 🍜 50 năm qua bà được ở bên ông, bà không xin gì hơn. Chỉ mong hai ông bà còn được cùng nhau thêm nhiều năm nữa, nhìn con cháu khôn lớn, nhìn hoa đào nhà mình nở mỗi Tết.',
  'birthday', NOW() - INTERVAL 150 DAY, NOW() - INTERVAL 150 DAY),

-- Thêm lời chúc buổi sáng và hàng ngày
('dgr-p07', 'fam-pham', 'u-hung-p', 'u-ba-p',
  'Bà ơi, con chào bà buổi sáng! ☀️ Hôm nay trời Hà Nội lạnh, bà nhớ mặc thêm áo ấm nha. Con đang trên đường đi làm mà nhớ đến bà. Bà có ngủ ngon không? Nhớ ăn sáng đầy đủ, uống thuốc đúng giờ. Con yêu bà!',
  'morning', NULL, NOW()),

('dgr-p08', 'fam-pham', 'u-thu-p', 'u-ong-p',
  'Ông ơi, con Thu gửi ông 1 tấm ảnh cháu Khôi mới chụp hôm qua. 👶 Cháu hay hỏi "Ông Nội ở đâu?" lắm đó ông. Lần này về con dắt cháu về thăm ông bà nhé! Ông trông khoẻ ra nhé, cháu Khôi đang chờ ông ẵm đó!',
  NULL, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),

('dgr-l08', 'fam-le', 'u-nam-l', 'u-ba-l',
  'Bà ơi, hôm nay bé Khôi nói câu đầu tiên rõ ràng: "Bà ngoại ơi"! 🥺 Bà đoán xem con có khóc không? Con khóc ngay lập tức. Con quay video lại rồi đây, bà xem thử! Bé nhớ bà lắm, lúc nào cũng hướng mặt về phía ảnh bà trên tường. Mau mau lại thăm cháu đi bà!',
  NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),

('dgr-v07', 'fam-vo', 'u-mai-v', 'u-ba-v',
  'Bà ơi! 🌸 Hôm nay là ngày Phụ nữ Việt Nam 20/10. Con muốn nói với bà: Bà là người phụ nữ đẹp nhất, mạnh mẽ nhất, yêu thương nhất mà con từng biết. Bà sống qua những năm khó khăn, nuôi ba đứa con lớn khôn, và vẫn luôn mỉm cười. Con muốn trở thành người phụ nữ mạnh mẽ như bà!',
  'traditional', NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 15 DAY),

('dgr-v08', 'fam-vo', 'u-ba-v', 'u-mai-v',
  'Con Mai ơi! Bà đọc tin nhắn 20/10 con gửi mà bà cảm động lắm. Bà tự hào nhất là con gái của bà đã lớn lên thành người tử tế, biết yêu thương gia đình. Bà không cần con làm gì lớn lao — chỉ cần con khoẻ mạnh, hạnh phúc là bà mãn nguyện rồi. Bà thương con nhiều lắm đó!',
  'traditional', NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 14 DAY)

ON DUPLICATE KEY UPDATE content=VALUES(content);

-- ═══════════════════════════════════════════════════════════════
-- GREETING TEMPLATES — 20 mẫu lời chúc đa dịp
-- ═══════════════════════════════════════════════════════════════
INSERT IGNORE INTO greeting_templates (occasion, style, content) VALUES
-- Sinh nhật
('birthday', 'warm',
  '🎂 Chúc mừng sinh nhật Ông/Bà! Chúc Ông/Bà thêm tuổi thêm sức khoẻ, thêm nụ cười và thêm niềm vui bên con cháu. Con yêu Ông/Bà nhiều lắm! ❤️'),
('birthday', 'warm',
  '🌸 Sinh nhật Ông/Bà — ngày đặc biệt nhất năm! Con chúc Ông/Bà sức khoẻ dồi dào, trường thọ hạnh phúc. Con hứa sẽ luôn ở bên Ông/Bà! 💕'),
('birthday', 'formal',
  '🎊 Kính chúc Ông/Bà nhân ngày sinh nhật: Phúc như Đông Hải, Thọ như Nam Sơn. Con cháu xin dâng lên Ông/Bà tấm lòng thành kính và biết ơn sâu sắc nhất!'),
('birthday', 'funny',
  '🎈 Hôm nay là sinh nhật Ông/Bà! Con muốn nói: Ông/Bà không có tuổi — Ông/Bà có "kinh nghiệm sống"! 😄 Chúc Ông/Bà luôn trẻ trung, vui tươi và thật nhiều sức khoẻ!'),

-- Tết Nguyên Đán
('traditional', 'warm',
  '🧧 Chúc mừng năm mới! Con kính chúc Ông/Bà năm mới vạn sự như ý, sức khoẻ dồi dào, bình an mọi nẻo. Con yêu Ông/Bà! 🌸'),
('traditional', 'formal',
  '🏮 Xuân về — Con kính dâng lên Ông/Bà lời chúc: Phúc — Lộc — Thọ — An. Cầu mong Ông/Bà năm mới sức khoẻ vẹn toàn, an khang thịnh vượng!'),
('traditional', 'warm',
  '🎊 Tết đến! Con chúc Ông/Bà một năm mới thật nhiều niềm vui, sức khoẻ và những khoảnh khắc hạnh phúc bên gia đình. Lì xì Ông/Bà nhiều sức khoẻ!'),

-- Lễ Vu Lan
('traditional', 'warm',
  '🌹 Mùa Vu Lan về — Con cài lên áo Ông/Bà bông hồng đỏ. Con biết ơn Ông/Bà đã sinh ra ba/mẹ, đã nuôi dưỡng và yêu thương cả gia đình. Ông/Bà là điều tuyệt vời nhất cuộc đời con!'),
('traditional', 'formal',
  '🕯️ Lễ Vu Lan — Con hướng lòng thành kính về Ông/Bà. Ơn sinh thành dưỡng dục cao hơn núi Thái, sâu hơn biển Đông. Con nguyện sẽ hiếu thuận và chăm sóc Ông/Bà trọn đời!'),

-- Buổi sáng hàng ngày
('morning', 'warm',
  '☀️ Chào buổi sáng Ông/Bà! Hôm nay trời đẹp, Ông/Bà nhớ ra ngoài hít thở không khí trong lành nha! Con đang nghĩ đến Ông/Bà. Chúc Ông/Bà ngày mới vui vẻ!'),
('morning', 'warm',
  '🌺 Buổi sáng tốt lành! Con gửi Ông/Bà tin nhắn nhỏ để hỏi thăm: Ông/Bà có ngủ ngon không? Nhớ ăn sáng đầy đủ trước khi uống thuốc nha! Con yêu Ông/Bà!'),
('morning', 'funny',
  '🐓 Ông/Bà ơi chim hót rồi kìa, dậy thôi! 😄 Con chúc Ông/Bà buổi sáng thật tươi vui, khoẻ mạnh và vui vẻ cả ngày. Hôm nay trời đẹp, đi dạo chút đi Ông/Bà!'),

-- Nhắc nhở sức khoẻ
('health', 'warm',
  '💊 Ông/Bà ơi, giờ uống thuốc rồi đó! Con lo cho sức khoẻ Ông/Bà lắm. Nhớ uống đúng giờ, đủ liều nhé. Ông/Bà khoẻ là con yên tâm rồi! ❤️'),
('health', 'warm',
  '🚶 Hôm nay Ông/Bà đi bộ chưa? Thời tiết đẹp lắm! Đi bộ 20-30 phút mỗi ngày rất tốt cho tim mạch và khớp. Con muốn Ông/Bà sống thọ để ở bên con cháu thật lâu! 💚'),
('health', 'formal',
  '🏥 Con nhắc nhở Ông/Bà: Tuần này có lịch tái khám bác sĩ. Con đã đặt xe đón Ông/Bà rồi. Ông/Bà cứ chuẩn bị, con sẽ đưa đi. Sức khoẻ của Ông/Bà là điều quan trọng nhất!'),

-- Nhớ nhà, nghĩ đến
('general', 'warm',
  '❤️ Con đang bận công việc nhưng lại nhớ đến Ông/Bà. Con gửi tin nhắn này để Ông/Bà biết: Con luôn nghĩ đến Ông/Bà, luôn thương Ông/Bà dù ở xa. Hẹn gặp nhau cuối tuần!'),
('general', 'warm',
  '🌻 Gửi Ông/Bà những yêu thương và nhớ nhung từ xa! Con không có nhiều thời gian nhưng lòng con luôn hướng về Ông/Bà. Ông/Bà có khoẻ không ạ? Con nhớ Ông/Bà lắm!'),
('general', 'warm',
  '🤗 Ông/Bà ơi! Hôm nay con làm được việc tốt, con muốn chia sẻ với Ông/Bà đầu tiên. Ông/Bà là người con muốn kể mọi chuyện nhất. Ông/Bà có muốn nghe không? 😊'),
('general', 'funny',
  '👴👵 Ông/Bà có biết không — con đang giải thích cho bạn bè nghe về Ông/Bà và ai cũng nói Ông/Bà là "idol" của con! 😄 Con tự hào có Ông/Bà lắm đó! Yêu Ông/Bà nhiều!');

-- ═══════════════════════════════════════════════════════════════
-- HEALTH RECORDS — 30+ bản ghi sức khoẻ, 2 tuần dữ liệu
-- ═══════════════════════════════════════════════════════════════
INSERT INTO health_records (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml, weight_kg, height_cm) VALUES

-- Bà Hoa (gia đình Phạm) — ít đi bộ, cần khuyến khích
('hr-ba-p01', 'u-ba-p', CURDATE() - INTERVAL 13 DAY, 1800, 3000, 700,  1500, 54.2, 157.0),
('hr-ba-p02', 'u-ba-p', CURDATE() - INTERVAL 12 DAY, 2500, 3000, 900,  1500, NULL, NULL),
('hr-ba-p03', 'u-ba-p', CURDATE() - INTERVAL 11 DAY, 3100, 3000, 1100, 1500, NULL, NULL),
('hr-ba-p04', 'u-ba-p', CURDATE() - INTERVAL 10 DAY, 1500, 3000, 800,  1500, NULL, NULL),
('hr-ba-p05', 'u-ba-p', CURDATE() - INTERVAL  9 DAY, 2200, 3000, 950,  1500, 54.0, 157.0),
('hr-ba-p06', 'u-ba-p', CURDATE() - INTERVAL  8 DAY, 3500, 3000, 1300, 1500, NULL, NULL),
('hr-ba-p07', 'u-ba-p', CURDATE() - INTERVAL  7 DAY, 2800, 3000, 1100, 1500, NULL, NULL),
('hr-ba-p08', 'u-ba-p', CURDATE() - INTERVAL  6 DAY, 4100, 3000, 1400, 1500, NULL, NULL),
('hr-ba-p09', 'u-ba-p', CURDATE() - INTERVAL  5 DAY, 2600, 3000, 1000, 1500, 53.8, 157.0),
('hr-ba-p10', 'u-ba-p', CURDATE() - INTERVAL  4 DAY, 3200, 3000, 1200, 1500, NULL, NULL),
('hr-ba-p11', 'u-ba-p', CURDATE() - INTERVAL  3 DAY, 1900, 3000, 850,  1500, NULL, NULL),
('hr-ba-p12', 'u-ba-p', CURDATE() - INTERVAL  2 DAY, 3800, 3000, 1350, 1500, NULL, NULL),
('hr-ba-p13', 'u-ba-p', CURDATE() - INTERVAL  1 DAY, 4500, 3000, 1500, 1500, NULL, NULL),
('hr-ba-p14', 'u-ba-p', CURDATE(),                   1200, 3000, 500,  1500, NULL, NULL),

-- Ông Đức (gia đình Phạm) — năng động, hay đi bộ công viên
('hr-ong-p01', 'u-ong-p', CURDATE() - INTERVAL 13 DAY, 5200, 5000, 1700, 2000, 65.5, 165.0),
('hr-ong-p02', 'u-ong-p', CURDATE() - INTERVAL 12 DAY, 6800, 5000, 2100, 2000, NULL, NULL),
('hr-ong-p03', 'u-ong-p', CURDATE() - INTERVAL 11 DAY, 4500, 5000, 1800, 2000, NULL, NULL),
('hr-ong-p04', 'u-ong-p', CURDATE() - INTERVAL 10 DAY, 7200, 5000, 2200, 2000, 65.3, 165.0),
('hr-ong-p05', 'u-ong-p', CURDATE() - INTERVAL  9 DAY, 5800, 5000, 1900, 2000, NULL, NULL),
('hr-ong-p06', 'u-ong-p', CURDATE() - INTERVAL  8 DAY, 3900, 5000, 1500, 2000, NULL, NULL),
('hr-ong-p07', 'u-ong-p', CURDATE() - INTERVAL  7 DAY, 6100, 5000, 2000, 2000, NULL, NULL),
('hr-ong-p08', 'u-ong-p', CURDATE() - INTERVAL  6 DAY, 7500, 5000, 2300, 2000, 65.0, 165.0),
('hr-ong-p09', 'u-ong-p', CURDATE() - INTERVAL  5 DAY, 4800, 5000, 1700, 2000, NULL, NULL),
('hr-ong-p10', 'u-ong-p', CURDATE() - INTERVAL  4 DAY, 8100, 5000, 2400, 2000, NULL, NULL),
('hr-ong-p11', 'u-ong-p', CURDATE() - INTERVAL  3 DAY, 6300, 5000, 2000, 2000, NULL, NULL),
('hr-ong-p12', 'u-ong-p', CURDATE() - INTERVAL  2 DAY, 5100, 5000, 1850, 2000, NULL, NULL),
('hr-ong-p13', 'u-ong-p', CURDATE() - INTERVAL  1 DAY, 7400, 5000, 2200, 2000, NULL, NULL),
('hr-ong-p14', 'u-ong-p', CURDATE(),                   2500, 5000, 900,  2000, NULL, NULL),

-- Bà Bình (gia đình Lê) — 76 tuổi, sức khoẻ trung bình
('hr-ba-l01', 'u-ba-l', CURDATE() - INTERVAL  7 DAY, 1500, 2500, 800,  1200, 48.5, 150.0),
('hr-ba-l02', 'u-ba-l', CURDATE() - INTERVAL  6 DAY, 2000, 2500, 950,  1200, NULL, NULL),
('hr-ba-l03', 'u-ba-l', CURDATE() - INTERVAL  5 DAY, 1700, 2500, 700,  1200, NULL, NULL),
('hr-ba-l04', 'u-ba-l', CURDATE() - INTERVAL  4 DAY, 2800, 2500, 1100, 1200, 48.3, 150.0),
('hr-ba-l05', 'u-ba-l', CURDATE() - INTERVAL  3 DAY, 1200, 2500, 650,  1200, NULL, NULL),
('hr-ba-l06', 'u-ba-l', CURDATE() - INTERVAL  2 DAY, 2300, 2500, 900,  1200, NULL, NULL),
('hr-ba-l07', 'u-ba-l', CURDATE() - INTERVAL  1 DAY, 3100, 2500, 1200, 1200, NULL, NULL),
('hr-ba-l08', 'u-ba-l', CURDATE(),                    900, 2500, 400,  1200, NULL, NULL),

-- Ông Tâm (gia đình Võ) — 75 tuổi nhưng rất khoẻ, hay leo núi
('hr-ong-v01', 'u-ong-v', CURDATE() - INTERVAL  7 DAY, 6800, 6000, 2000, 2000, 67.0, 170.0),
('hr-ong-v02', 'u-ong-v', CURDATE() - INTERVAL  6 DAY, 8500, 6000, 2400, 2000, NULL, NULL),
('hr-ong-v03', 'u-ong-v', CURDATE() - INTERVAL  5 DAY, 5200, 6000, 1800, 2000, NULL, NULL),
('hr-ong-v04', 'u-ong-v', CURDATE() - INTERVAL  4 DAY, 9100, 6000, 2600, 2000, 66.8, 170.0),
('hr-ong-v05', 'u-ong-v', CURDATE() - INTERVAL  3 DAY, 7300, 6000, 2200, 2000, NULL, NULL),
('hr-ong-v06', 'u-ong-v', CURDATE() - INTERVAL  2 DAY, 6100, 6000, 2000, 2000, NULL, NULL),
('hr-ong-v07', 'u-ong-v', CURDATE() - INTERVAL  1 DAY, 7800, 6000, 2300, 2000, NULL, NULL),
('hr-ong-v08', 'u-ong-v', CURDATE(),                   3200, 6000, 1100, 2000, NULL, NULL)

ON DUPLICATE KEY UPDATE steps=VALUES(steps);

-- ═══════════════════════════════════════════════════════════════
-- MEDICATIONS — lịch thuốc đầy đủ cho cả 4 ông bà
-- ═══════════════════════════════════════════════════════════════
INSERT INTO medications (id, user_id, created_by, medication_name, dosage, reminder_times, start_date, is_active, notes) VALUES
-- Bà Hoa (gia đình Phạm) — 70 tuổi
('dmed-ba-p01', 'u-ba-p', 'u-hung-p',
  'Huyết áp Amlodipine', '5mg — 1 viên/ngày',
  '["07:00"]',
  CURDATE() - INTERVAL 60 DAY, 1,
  'Uống sau ăn sáng. Không được bỏ liều. Tái khám mỗi 3 tháng.'),
('dmed-ba-p02', 'u-ba-p', 'u-hung-p',
  'Canxi D3 (Bone-Q)', '1 viên/ngày',
  '["12:00"]',
  CURDATE() - INTERVAL 30 DAY, 1,
  'Uống cùng bữa trưa, không uống lúc đói'),
('dmed-ba-p03', 'u-ba-p', 'u-hung-p',
  'Vitamin tổng hợp Centrum Silver', '1 viên/ngày',
  '["08:00"]',
  CURDATE() - INTERVAL 14 DAY, 1,
  NULL),
-- Ông Đức (gia đình Phạm) — 74 tuổi
('dmed-ong-p01', 'u-ong-p', 'u-hung-p',
  'Tiểu đường Metformin', '500mg — 2 lần/ngày',
  '["07:30", "19:30"]',
  CURDATE() - INTERVAL 90 DAY, 1,
  'Uống ngay sau bữa ăn. Không được bỏ. Theo dõi đường huyết hàng tuần.'),
('dmed-ong-p02', 'u-ong-p', 'u-hung-p',
  'Mỡ máu Atorvastatin', '10mg — 1 viên/tối',
  '["21:00"]',
  CURDATE() - INTERVAL 45 DAY, 1,
  'Uống tối muộn trước ngủ. Không được uống cùng nước bưởi.'),
-- Bà Bình (gia đình Lê) — 76 tuổi
('dmed-ba-l01', 'u-ba-l', 'u-linh-l',
  'Huyết áp Losartan', '50mg — 1 viên/ngày',
  '["08:00"]',
  CURDATE() - INTERVAL 120 DAY, 1,
  'Uống sáng sau ăn. Đo huyết áp mỗi sáng trước khi uống thuốc.'),
('dmed-ba-l02', 'u-ba-l', 'u-linh-l',
  'Khớp Glucosamine', '500mg — 2 viên/ngày',
  '["08:00", "20:00"]',
  CURDATE() - INTERVAL 20 DAY, 1,
  'Uống đủ nước. Thường cần 4-8 tuần mới thấy tác dụng.'),
-- Ông Tâm (gia đình Võ) — 75 tuổi
('dmed-ong-v01', 'u-ong-v', 'u-mai-v',
  'Aspirin bảo vệ tim', '81mg — 1 viên/ngày',
  '["08:00"]',
  CURDATE() - INTERVAL 180 DAY, 1,
  'Uống sau ăn sáng để tránh kích ứng dạ dày. Không ngừng đột ngột.'),
('dmed-ong-v02', 'u-ong-v', 'u-mai-v',
  'Vitamin D3 2000 IU', '1 viên/ngày',
  '["12:00"]',
  CURDATE() - INTERVAL 60 DAY, 1,
  'Uống cùng bữa trưa có chất béo để hấp thu tốt hơn.')
ON DUPLICATE KEY UPDATE medication_name=VALUES(medication_name);

-- ═══════════════════════════════════════════════════════════════
-- MEDICATION LOGS — log hôm nay
-- ═══════════════════════════════════════════════════════════════
INSERT INTO medication_logs (id, medication_id, user_id, scheduled_time, log_date, status, taken_at) VALUES
('dml-01', 'dmed-ba-p01',  'u-ba-p',   '07:00', CURDATE(), 'taken',   CONCAT(CURDATE(), ' 07:08:00')),
('dml-02', 'dmed-ba-p02',  'u-ba-p',   '12:00', CURDATE(), 'pending', NULL),
('dml-03', 'dmed-ba-p03',  'u-ba-p',   '08:00', CURDATE(), 'taken',   CONCAT(CURDATE(), ' 08:15:00')),
('dml-04', 'dmed-ong-p01', 'u-ong-p',  '07:30', CURDATE(), 'taken',   CONCAT(CURDATE(), ' 07:32:00')),
('dml-05', 'dmed-ong-p02', 'u-ong-p',  '21:00', CURDATE(), 'pending', NULL),
('dml-06', 'dmed-ba-l01',  'u-ba-l',   '08:00', CURDATE(), 'taken',   CONCAT(CURDATE(), ' 08:05:00')),
('dml-07', 'dmed-ba-l02',  'u-ba-l',   '08:00', CURDATE(), 'skipped', NULL),
('dml-08', 'dmed-ong-v01', 'u-ong-v',  '08:00', CURDATE(), 'taken',   CONCAT(CURDATE(), ' 08:02:00')),
('dml-09', 'dmed-ong-v02', 'u-ong-v',  '12:00', CURDATE(), 'pending', NULL)
ON DUPLICATE KEY UPDATE status=VALUES(status);

-- ═══════════════════════════════════════════════════════════════
-- WIDGET STATES — cập nhật cho 3 gia đình mới
-- ═══════════════════════════════════════════════════════════════
INSERT INTO widget_state (id, family_id, data) VALUES
('dws-pham', 'fam-pham', JSON_OBJECT(
  'upcoming_events', JSON_ARRAY(
    JSON_OBJECT('title', 'Sinh nhật Bà Nội Hoa',  'solar_date', '2025-05-20', 'event_type', 'birthday'),
    JSON_OBJECT('title', 'Sinh nhật Ông Nội Đức', 'solar_date', '2025-11-12', 'event_type', 'birthday')
  ),
  'updated_at', NOW()
)),
('dws-le', 'fam-le', JSON_OBJECT(
  'upcoming_events', JSON_ARRAY(
    JSON_OBJECT('title', 'Sinh nhật Bà Ngoại Bình', 'solar_date', '2025-02-14', 'event_type', 'birthday'),
    JSON_OBJECT('title', 'Trung Thu 2025', 'solar_date', '2025-10-06', 'event_type', 'holiday')
  ),
  'updated_at', NOW()
)),
('dws-vo', 'fam-vo', JSON_OBJECT(
  'upcoming_events', JSON_ARRAY(
    JSON_OBJECT('title', 'Sinh nhật Ông Nội Tâm', 'solar_date', '2025-06-15', 'event_type', 'birthday'),
    JSON_OBJECT('title', 'Sinh nhật Bà Nội Kim',  'solar_date', '2025-08-30', 'event_type', 'birthday')
  ),
  'updated_at', NOW()
))
ON DUPLICATE KEY UPDATE data=VALUES(data);

-- ═══════════════════════════════════════════════════════════════
-- KIỂM TRA
-- ═══════════════════════════════════════════════════════════════
SELECT '✅ Demo seed hoàn tất!' AS status;
SELECT CONCAT('Users: ',     COUNT(*)) AS summary FROM users;
SELECT CONCAT('Families: ',  COUNT(*)) AS summary FROM families;
SELECT CONCAT('Memories: ',  COUNT(*)) AS summary FROM memories;
SELECT CONCAT('Events: ',    COUNT(*)) AS summary FROM calendar_events;
SELECT CONCAT('Greetings: ', COUNT(*)) AS summary FROM greetings;
SELECT CONCAT('Templates: ', COUNT(*)) AS summary FROM greeting_templates;
SELECT CONCAT('Health records: ', COUNT(*)) AS summary FROM health_records;
SELECT CONCAT('Medications: ', COUNT(*)) AS summary FROM medications;
