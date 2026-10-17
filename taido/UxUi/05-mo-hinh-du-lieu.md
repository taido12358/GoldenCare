# 05 — Mô hình dữ liệu (MySQL)

> Tự trích từ `server/migrations/001…052` (CREATE TABLE + ALTER … ADD/MODIFY COLUMN theo thứ tự). **47 bảng**. Cột "từ" = số migration thêm cột. Kiểu dữ liệu giữ nguyên như trong SQL. Khoá ngoại ghi dạng `cột → bảng.cột`.

## Quan hệ cốt lõi

```
users ──< family_members >── families >── family_groups ──< group_members >── users
                                 │              │
                                 │              └── persons ──< person_parents / person_unions   (CÂY DÒNG HỌ, theo dòng họ)
                                 │                     └── person_claims (nhận nút ↔ users) · memory_persons (↔ memories)
                                 ├──< memories ──< photos · memory_audio · memory_comments · memory_reactions
                                 ├──< calendar_events ──< event_todos · event_invitees
                                 ├──< greetings (người gửi/nhận = users)
                                 ├──< subscriptions · transactions (gói; billing ở cấp dòng họ)
                                 └──< notifications · weekly_digests · task_acks
users ──< health_records · medications ──< medication_logs · bmi_records · elder_checkins · prescription_scans
users ──< greeting_cards (trang thiệp, công khai theo id)
```
Mô hình 2 cấp (ADR-0011): một **dòng họ** (`family_groups`) chứa nhiều **gia đình nhỏ** (`families`); một người dùng có thể thuộc nhiều gia đình. Vai trò tách theo phạm vi: `family_members.role` (gia đình nhỏ) và `group_members.role` (dòng họ).

### `users`

Tài khoản. Vai trò `grandchild`/`parent`/`elder`; đăng nhập SĐT/email/Google (`phone`, `email`, `google_id`); hồ sơ (`name`, `avatar_url`, `birth_date`, `gender`, `font_size`); chia sẻ sức khoẻ (`share_health`, `health_share_scope`, `health_consent_at`); ảnh bìa (`header_mode`…); ảnh chụp chỉ số cơ thể (`weight_kg`, `height_cm`, `bmi`); cờ quản trị (`is_admin`, `can_view_reports`, `is_locked`); tài khoản được tạo hộ (`is_managed`, `contact_phone`); `last_active_at`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `phone` | VARCHAR(20) NULL | 004 |
| `name` | VARCHAR(100) | 001 |
| `role` | ENUM('grandchild','parent','elder') | 032 |
| `avatar_url` | VARCHAR(500) | 001 |
| `font_size` | ENUM('normal','large','x-large') DEFAULT 'normal' | 001 |
| `push_token` | VARCHAR(500) | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 001 |
| `birth_date` | DATE NULL | 003 |
| `google_id` | VARCHAR(255) NULL UNIQUE | 004 |
| `email` | VARCHAR(255) NULL | 004 |
| `is_admin` | TINYINT(1) NOT NULL DEFAULT 0 | 007 |
| `is_locked` | TINYINT(1) NOT NULL DEFAULT 0 | 007 |
| `last_active_at` | TIMESTAMP NULL DEFAULT NULL | 007 |
| `can_view_reports` | TINYINT(1) NOT NULL DEFAULT 0 | 016 |
| `is_managed` | TINYINT(1) NOT NULL DEFAULT 0 | 021 |
| `contact_phone` | VARCHAR(20) NULL | 021 |
| `share_health` | TINYINT(1) NOT NULL DEFAULT 1 | 022 |
| `health_consent_at` | DATETIME NULL | 022 |
| `last_inactive_alert_at` | DATETIME NULL | 022 |
| `health_share_scope` | ENUM('family','group') NOT NULL DEFAULT 'family' | 028 |
| `health_status` | ENUM('healthy','tired','call_me') DEFAULT NULL | 033 |
| `health_status_at` | DATETIME DEFAULT NULL | 033 |
| `weight_kg` | DECIMAL(5,2) NULL | 037 |
| `height_cm` | DECIMAL(5,2) NULL | 037 |
| `bmi` | DECIMAL(4,1) NULL | 037 |
| `bmi_category` | VARCHAR(50) NULL | 037 |
| `tdee_kcal` | INT NULL | 037 |
| `bmi_updated_at` | DATETIME NULL | 037 |
| `gender` | ENUM('male','female') NULL | 039 |
| `digest_opt_in` | TINYINT(1) NOT NULL DEFAULT 1 | 043 |
| `header_mode` | ENUM('default','memories','custom') NOT NULL DEFAULT 'default' | 048 |
| `header_preset` | VARCHAR(30) DEFAULT NULL | 048 |
| `header_photo_url` | VARCHAR(500) DEFAULT NULL | 048 |

### `refresh_tokens`

Refresh token của phiên đăng nhập.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | INT AUTO_INCREMENT PRIMARY KEY | 001 |
| `user_id` | VARCHAR(36) NOT NULL | 001 |
| `token` | VARCHAR(512) NOT NULL UNIQUE | 001 |
| `expires_at` | TIMESTAMP NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `user_id → users.id (cascade)`

### `otp_codes`

Mã OTP gửi qua SMS.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | INT AUTO_INCREMENT PRIMARY KEY | 001 |
| `phone` | VARCHAR(20) NOT NULL | 001 |
| `code` | VARCHAR(10) NOT NULL | 001 |
| `expires_at` | TIMESTAMP NOT NULL | 001 |
| `used` | TINYINT(1) DEFAULT 0 | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `attempts` | TINYINT UNSIGNED NOT NULL DEFAULT 0 | 019 |

### `email_otp_codes`

Mã 6 số + token magic link gửi qua email (dùng 1 lần, hết hạn 10 phút).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | INT AUTO_INCREMENT PRIMARY KEY | 006 |
| `email` | VARCHAR(255) NOT NULL | 006 |
| `code` | VARCHAR(10) NOT NULL | 006 |
| `token` | VARCHAR(64) NOT NULL | 006 |
| `used` | TINYINT(1) DEFAULT 0 | 006 |
| `expires_at` | TIMESTAMP NOT NULL | 006 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 006 |
| `attempts` | TINYINT UNSIGNED NOT NULL DEFAULT 0 | 019 |

### `pairing_tokens`

Token ghép tài khoản ông bà (link/QR dùng 1 lần, hết hạn 24 giờ).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 021 |
| `family_id` | VARCHAR(36) NOT NULL | 021 |
| `elder_user_id` | VARCHAR(36) NOT NULL | 021 |
| `created_by` | VARCHAR(36) NOT NULL | 021 |
| `token_hash` | CHAR(64) NOT NULL | 021 |
| `expires_at` | DATETIME NOT NULL | 021 |
| `used_at` | DATETIME NULL | 021 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 021 |

**Khoá ngoại:** `family_id → families.id (cascade)`, `elder_user_id → users.id (cascade)`

### `family_groups`

DÒNG HỌ (cấp trên). Có mã tham gia riêng và gói đăng ký (billing đặt ở cấp dòng họ).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 026 |
| `name` | VARCHAR(100) NOT NULL | 026 |
| `invite_code` | VARCHAR(20) NOT NULL UNIQUE | 026 |
| `subscription_plan` | ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free' | 029 |
| `storage_quota_bytes` | BIGINT NOT NULL DEFAULT 1073741824 | 026 |
| `subscription_owner_id` | VARCHAR(36) NULL | 026 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 026 |

**Khoá ngoại:** `subscription_owner_id → users.id`

### `group_members`

Thành viên dòng họ + vai trò `group_admin`/`group_elder`/`group_member`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 026 |
| `group_id` | VARCHAR(36) NOT NULL | 026 |
| `user_id` | VARCHAR(36) NOT NULL | 026 |
| `role` | ENUM('group_admin','group_elder','group_member') NOT NULL DEFAULT 'group_member' | 026 |
| `joined_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 026 |

**Khoá ngoại:** `group_id → family_groups.id (cascade)`, `user_id → users.id (cascade)`

### `families`

GIA ĐÌNH NHỎ (nhánh): tên, mã mời, gói, dung lượng đã dùng, thuộc một dòng họ, cờ bật AI.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `name` | VARCHAR(100) NOT NULL | 001 |
| `invite_code` | VARCHAR(20) NOT NULL UNIQUE | 001 |
| `subscription_plan` | ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free' | 029 |
| `created_by` | VARCHAR(36) NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `family_group_id` | VARCHAR(36) NOT NULL | 026 |
| `status` | ENUM('active','archived') NOT NULL DEFAULT 'active' | 026 |
| `ai_enabled` | TINYINT(1) NOT NULL DEFAULT 0 | 041 |
| `ai_enabled_at` | DATETIME DEFAULT NULL | 041 |

**Khoá ngoại:** `created_by → users.id`

### `family_members`

Thành viên gia đình nhỏ + vai trò `admin`/`member`/`elder`; rời nhóm đặt `status=left`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL | 001 |
| `user_id` | VARCHAR(36) NOT NULL | 001 |
| `role` | ENUM('admin','member','elder') DEFAULT 'member' | 001 |
| `joined_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `status` | ENUM('active','left') NOT NULL DEFAULT 'active' | 026 |
| `left_at` | TIMESTAMP NULL | 026 |

**Khoá ngoại:** `family_id → families.id (cascade)`, `user_id → users.id (cascade)`

### `memories`

Kỷ niệm: tiêu đề, mô tả, ngày, địa điểm, ảnh bìa; phạm vi xem `family`/`group`; có thể gắn một sự kiện (`event_id`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL | 001 |
| `title` | VARCHAR(200) NOT NULL | 001 |
| `description` | TEXT | 001 |
| `event_date` | DATE | 001 |
| `location` | VARCHAR(200) | 001 |
| `cover_photo_url` | VARCHAR(500) | 001 |
| `created_by` | VARCHAR(36) NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 001 |
| `visibility_scope` | ENUM('family','group') NOT NULL DEFAULT 'family' | 027 |
| `family_group_id` | VARCHAR(36) NULL | 027 |
| `event_id` | VARCHAR(36) NULL DEFAULT NULL | 034 |

**Khoá ngoại:** `family_id → families.id (cascade)`, `created_by → users.id`

### `photos`

Ảnh của kỷ niệm (URL ảnh đầy đủ + thumbnail, kích thước, người tải).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `memory_id` | VARCHAR(36) NOT NULL | 001 |
| `original_url` | VARCHAR(500) NOT NULL | 001 |
| `thumbnail_url` | VARCHAR(500) | 001 |
| `file_size_bytes` | BIGINT DEFAULT 0 | 001 |
| `taken_at` | TIMESTAMP NULL | 001 |
| `uploaded_by` | VARCHAR(36) NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `memory_id → memories.id (cascade)`, `uploaded_by → users.id`

### `memory_audio`

Ghi âm "Kể chuyện" của kỷ niệm + văn bản (`transcript`, nguồn/trạng thái nhận dạng).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 024 |
| `memory_id` | VARCHAR(36) NOT NULL | 024 |
| `family_id` | VARCHAR(36) NOT NULL | 024 |
| `audio_url` | VARCHAR(500) NOT NULL | 024 |
| `duration_sec` | INT UNSIGNED NOT NULL DEFAULT 0 | 024 |
| `file_size_bytes` | BIGINT UNSIGNED NOT NULL DEFAULT 0 | 024 |
| `transcript` | TEXT NULL | 024 |
| `created_by` | VARCHAR(36) NOT NULL | 024 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 024 |
| `transcript_source` | ENUM('none','browser','ai','manual') NOT NULL DEFAULT 'none' | 042 |
| `transcript_status` | ENUM('none','pending','done','failed') NOT NULL DEFAULT 'none' | 042 |
| `transcript_model` | VARCHAR(80) DEFAULT NULL | 042 |
| `transcript_error` | VARCHAR(200) DEFAULT NULL | 042 |

**Khoá ngoại:** `memory_id → memories.id (cascade)`, `family_id → families.id (cascade)`, `created_by → users.id`

### `memory_comments`

Bình luận (chỉ con cháu viết).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 014 |
| `memory_id` | VARCHAR(36) NOT NULL | 014 |
| `family_id` | VARCHAR(36) NOT NULL | 014 |
| `user_id` | VARCHAR(36) NOT NULL | 014 |
| `content` | VARCHAR(1000) NOT NULL | 014 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 014 |

**Khoá ngoại:** `memory_id → memories.id (cascade)`, `family_id → families.id (cascade)`, `user_id → users.id (cascade)`

### `memory_reactions`

Cảm xúc `heart`/`smile`/`wow`.

| Cột | Kiểu | Từ |
|---|---|---|
| `memory_id` | VARCHAR(36) NOT NULL | 014 |
| `user_id` | VARCHAR(36) NOT NULL | 014 |
| `reaction` | ENUM('heart','smile','wow') NOT NULL DEFAULT 'heart' | 014 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 014 |

**Khoá ngoại:** `memory_id → memories.id (cascade)`, `user_id → users.id (cascade)`

### `upload_tokens`

Presigned upload (URL PUT tạm).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `file_name` | VARCHAR(200) NOT NULL | 001 |
| `public_url` | VARCHAR(500) NOT NULL | 001 |
| `expires_at` | TIMESTAMP NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `created_by` | VARCHAR(36) NULL | 012 |

### `calendar_events`

Sự kiện lịch: loại (`birthday`, `death_anniversary`, `anniversary`, `holiday`, `other`), ngày dương + ngày âm (kèm tháng nhuận), lặp lại (gồm `lunar_yearly`), nhắc trước, phạm vi xem.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL | 001 |
| `title` | VARCHAR(200) NOT NULL | 001 |
| `event_type` | ENUM('birthday','death_anniversary','anniversary','holiday','other') DEFAULT 'other' | 001 |
| `solar_date` | DATE | 001 |
| `lunar_month` | TINYINT | 001 |
| `lunar_day` | TINYINT | 001 |
| `is_leap_month` | TINYINT(1) DEFAULT 0 | 001 |
| `recurrence` | ENUM('none','daily','weekly','monthly','yearly','lunar_yearly') DEFAULT 'none' | 002 |
| `remind_days_before` | INT DEFAULT 3 | 001 |
| `remind_morning` | TINYINT(1) DEFAULT 1 | 001 |
| `notes` | TEXT | 001 |
| `created_by` | VARCHAR(36) NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `recurrence_interval` | INT DEFAULT 1 | 002 |
| `recurrence_weekday` | TINYINT NULL | 002 |
| `recurrence_week_of_month` | TINYINT NULL | 002 |
| `recurrence_end_date` | DATE NULL | 002 |
| `category_id` | VARCHAR(36) NULL | 002 |
| `is_private` | TINYINT(1) DEFAULT 0 | 002 |
| `visibility_scope` | ENUM('family','group') NOT NULL DEFAULT 'family' | 027 |
| `family_group_id` | VARCHAR(36) NULL | 027 |
| `person_id` | VARCHAR(36) NULL | 045 |
| `auto_generated` | TINYINT(1) NOT NULL DEFAULT 0 | 045 |

**Khoá ngoại:** `family_id → families.id (cascade)`, `created_by → users.id`

### `event_categories`

Danh mục sự kiện (màu + icon).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 002 |
| `family_id` | VARCHAR(36) NOT NULL | 002 |
| `name` | VARCHAR(100) NOT NULL | 002 |
| `color` | VARCHAR(20) NOT NULL DEFAULT '#2563EB' | 002 |
| `icon` | VARCHAR(20) NOT NULL DEFAULT '📅' | 002 |
| `created_by` | VARCHAR(36) | 002 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 002 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `event_todos`

Việc cần làm của sự kiện.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 002 |
| `event_id` | VARCHAR(36) NOT NULL | 002 |
| `title` | VARCHAR(200) NOT NULL | 002 |
| `is_done` | TINYINT(1) DEFAULT 0 | 002 |
| `sort_order` | INT DEFAULT 0 | 002 |
| `created_by` | VARCHAR(36) | 002 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 002 |

**Khoá ngoại:** `event_id → calendar_events.id (cascade)`

### `event_invitees`

Người được mời + trạng thái `pending`/`invited`/`confirmed`/`declined`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 002 |
| `event_id` | VARCHAR(36) NOT NULL | 002 |
| `name` | VARCHAR(100) NOT NULL | 002 |
| `phone` | VARCHAR(20) NULL | 002 |
| `status` | ENUM('pending','invited','confirmed','declined') DEFAULT 'pending' | 002 |
| `note` | VARCHAR(200) NULL | 002 |
| `created_by` | VARCHAR(36) | 002 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 002 |

**Khoá ngoại:** `event_id → calendar_events.id (cascade)`

### `event_reminder_log`

Nhật ký đã nhắc (tránh nhắc trùng).

| Cột | Kiểu | Từ |
|---|---|---|
| `event_id` | VARCHAR(36) NOT NULL | 049 |
| `occurrence_date` | DATE NOT NULL | 049 |
| `user_id` | VARCHAR(36) NOT NULL | 049 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 049 |

### `voice_reminders`

Nhắc bằng giọng nói hằng ngày.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 002 |
| `family_id` | VARCHAR(36) NOT NULL | 002 |
| `reminder_date` | DATE NOT NULL | 002 |
| `text` | TEXT NOT NULL | 002 |
| `audio_url` | VARCHAR(500) NULL | 002 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 002 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `greetings`

Tin nhắn/lời chúc giữa hai người hoặc cả nhà (`batch_id` cho gửi nhiều người), kèm ảnh, cảm xúc, trạng thái đọc, có thể gắn sự kiện.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL | 001 |
| `sender_id` | VARCHAR(36) NOT NULL | 001 |
| `receiver_id` | VARCHAR(36) NOT NULL | 001 |
| `occasion` | VARCHAR(100) | 001 |
| `content` | TEXT NOT NULL | 001 |
| `photo_url` | VARCHAR(500) | 001 |
| `reaction` | ENUM('heart','smile','thanks') | 001 |
| `read_at` | TIMESTAMP NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `event_id` | VARCHAR(36) NULL DEFAULT NULL | 035 |
| `batch_id` | CHAR(36) DEFAULT NULL | 050 |

**Khoá ngoại:** `family_id → families.id (cascade)`, `sender_id → users.id`, `receiver_id → users.id`

### `greeting_templates`

Mẫu lời chúc theo phong cách `warm`/`funny`/`formal`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | INT AUTO_INCREMENT PRIMARY KEY | 001 |
| `occasion` | VARCHAR(100) | 001 |
| `style` | ENUM('warm','funny','formal') DEFAULT 'warm' | 001 |
| `content` | TEXT NOT NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |

### `greeting_cards`

Thiệp công khai của trang guiyeuthuong (người gửi, người nhận, lời chúc ≤500 ký tự, mẫu, dịp, `view_count`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 052 |
| `sender_id` | VARCHAR(36) NULL | 052 |
| `sender_name` | VARCHAR(200) NOT NULL DEFAULT 'Ẩn danh' | 052 |
| `recipient_name` | VARCHAR(200) NOT NULL | 052 |
| `message` | TEXT NOT NULL | 052 |
| `template` | VARCHAR(50) NOT NULL DEFAULT 'lotus' | 052 |
| `occasion` | VARCHAR(100) NOT NULL DEFAULT '20-10' | 052 |
| `view_count` | INT NOT NULL DEFAULT 0 | 052 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 052 |

**Khoá ngoại:** `sender_id → users.id`

### `health_records`

Chỉ số sức khoẻ theo ngày (bước chân, phút vận động, nước…).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `user_id` | VARCHAR(36) NOT NULL | 001 |
| `record_date` | DATE NOT NULL | 001 |
| `steps` | INT DEFAULT 0 | 001 |
| `step_goal` | INT DEFAULT 8000 | 001 |
| `water_intake_ml` | INT DEFAULT 0 | 001 |
| `water_goal_ml` | INT DEFAULT 2000 | 001 |
| `weight_kg` | DECIMAL(5,2) | 001 |
| `height_cm` | DECIMAL(5,2) | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `user_id → users.id (cascade)`

### `medications`

Lịch thuốc (tên, liều, giờ nhắc, ngày bắt đầu, số liều, ảnh, ghi chú).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `user_id` | VARCHAR(36) NOT NULL | 001 |
| `created_by` | VARCHAR(36) NOT NULL | 001 |
| `medication_name` | VARCHAR(100) NOT NULL | 001 |
| `dosage` | VARCHAR(100) | 001 |
| `reminder_times` | JSON | 001 |
| `start_date` | DATE NOT NULL | 001 |
| `end_date` | DATE | 001 |
| `is_active` | TINYINT(1) DEFAULT 1 | 001 |
| `notes` | TEXT | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `quantity_total` | INT NULL | 010 |
| `quantity_remaining` | INT NULL | 010 |
| `photo_url` | VARCHAR(500) NULL | 011 |

**Khoá ngoại:** `user_id → users.id (cascade)`, `created_by → users.id`

### `medication_logs`

Nhật ký từng liều: `taken`/`skipped`/`pending`/`missed`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `medication_id` | VARCHAR(36) NOT NULL | 001 |
| `user_id` | VARCHAR(36) NOT NULL | 001 |
| `scheduled_time` | VARCHAR(10) NOT NULL | 001 |
| `log_date` | DATE NOT NULL | 001 |
| `taken_at` | TIMESTAMP NULL | 001 |
| `status` | ENUM('taken','skipped','pending','missed') DEFAULT 'pending' | 009 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `medication_id → medications.id (cascade)`, `user_id → users.id`

### `prescription_scans`

Lần quét đơn thuốc bằng ảnh (`pending`/`confirmed`/`discarded`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 008 |
| `user_id` | VARCHAR(36) NOT NULL | 008 |
| `scanned_by` | VARCHAR(36) NOT NULL | 008 |
| `image_url` | VARCHAR(500) NOT NULL | 008 |
| `raw_text` | TEXT NULL | 008 |
| `parsed_json` | JSON NULL | 008 |
| `status` | ENUM('pending','confirmed','discarded') NOT NULL DEFAULT 'pending' | 008 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 008 |

**Khoá ngoại:** `user_id → users.id (cascade)`, `scanned_by → users.id (cascade)`

### `bmi_records`

Lịch sử chiều cao/cân nặng/BMI.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 036 |
| `user_id` | VARCHAR(36) NOT NULL | 036 |
| `weight_kg` | DECIMAL(5,2) NOT NULL | 036 |
| `height_cm` | DECIMAL(5,2) NOT NULL | 036 |
| `bmi` | DECIMAL(4,1) NOT NULL | 036 |
| `bmi_category` | VARCHAR(50) NOT NULL | 036 |
| `tdee_kcal` | INT NOT NULL | 036 |
| `activity_level` | VARCHAR(50) NOT NULL | 036 |
| `gender` | VARCHAR(10) NOT NULL | 036 |
| `recorded_at` | DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP | 036 |

### `elder_checkins`

Ông bà báo trạng thái (khoẻ/mệt/gọi tôi).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | BIGINT AUTO_INCREMENT PRIMARY KEY | 043 |
| `user_id` | VARCHAR(36) NOT NULL | 043 |
| `family_id` | VARCHAR(36) NOT NULL | 043 |
| `status` | ENUM('healthy','tired','call_me') NOT NULL | 043 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 043 |

### `persons`

NGƯỜI trên cây dòng họ (khác tài khoản): họ tên, biệt danh, giới tính, ngày sinh/mất (có độ chính xác ngày/tháng/năm + âm lịch), nơi an táng, tiểu sử, `visibility` (`group`/`branch`/`private_details`), xoá mềm, liên kết `user_id`.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 044 |
| `family_group_id` | VARCHAR(36) NOT NULL | 044 |
| `family_id` | VARCHAR(36) NULL — nhánh (gia đình nhỏ) — chỉ là nhãn hiển thị/lọc | 044 |
| `user_id` | VARCHAR(36) NULL — tài khoản đã được liên kết (nếu có) | 044 |
| `family_name` | VARCHAR(60) NOT NULL DEFAULT '' | 044 |
| `given_name` | VARCHAR(100) NOT NULL DEFAULT '' | 044 |
| `display_name` | VARCHAR(160) NOT NULL | 044 |
| `alias_names` | JSON NULL — tên húy/tự/hiệu/tên gọi khác | 044 |
| `gender` | ENUM('male','female','unknown') NOT NULL DEFAULT 'unknown' | 044 |
| `avatar_url` | VARCHAR(500) NULL | 044 |
| `birth_date` | DATE NULL | 044 |
| `birth_precision` | ENUM('day','month','year','unknown') NOT NULL DEFAULT 'unknown' | 044 |
| `birth_lunar_day` | TINYINT NULL | 044 |
| `birth_lunar_month` | TINYINT NULL | 044 |
| `birth_lunar_is_leap` | TINYINT(1) NOT NULL DEFAULT 0 | 044 |
| `is_deceased` | TINYINT(1) NOT NULL DEFAULT 0 | 044 |
| `death_date` | DATE NULL | 044 |
| `death_precision` | ENUM('day','month','year','unknown') NOT NULL DEFAULT 'unknown' | 044 |
| `death_lunar_day` | TINYINT NULL | 044 |
| `death_lunar_month` | TINYINT NULL | 044 |
| `death_lunar_is_leap` | TINYINT(1) NOT NULL DEFAULT 0 | 044 |
| `burial_place` | VARCHAR(255) NULL | 044 |
| `bio` | TEXT NULL | 044 |
| `visibility` | ENUM('group','branch','private_details') NOT NULL DEFAULT 'group' | 044 |
| `created_by` | VARCHAR(36) NULL | 044 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 044 |
| `updated_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 044 |
| `deleted_at` | TIMESTAMP NULL | 044 |

**Khoá ngoại:** `family_group_id → family_groups.id (cascade)`, `family_id → families.id`, `user_id → users.id`, `created_by → users.id`

### `person_parents`

Cạnh cha/mẹ–con (`biological`/`adopted`/`step`).

| Cột | Kiểu | Từ |
|---|---|---|
| `child_id` | VARCHAR(36) NOT NULL | 044 |
| `parent_id` | VARCHAR(36) NOT NULL | 044 |
| `kind` | ENUM('biological','adopted','step') NOT NULL DEFAULT 'biological' | 044 |
| `created_by` | VARCHAR(36) NULL | 044 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 044 |

**Khoá ngoại:** `child_id → persons.id (cascade)`, `parent_id → persons.id (cascade)`, `created_by → users.id`

### `person_unions`

Hôn nhân/đối tác (nhiều đời, ngày bắt đầu/kết thúc).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 044 |
| `person_a_id` | VARCHAR(36) NOT NULL — luôn < person_b_id (chuẩn hoá ở service) | 044 |
| `person_b_id` | VARCHAR(36) NOT NULL | 044 |
| `kind` | ENUM('marriage','partnership') NOT NULL DEFAULT 'marriage' | 044 |
| `started_at` | DATE NULL | 044 |
| `ended_at` | DATE NULL | 044 |
| `end_reason` | ENUM('divorce','death') NULL | 044 |
| `created_by` | VARCHAR(36) NULL | 044 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 044 |

**Khoá ngoại:** `person_a_id → persons.id (cascade)`, `person_b_id → persons.id (cascade)`, `created_by → users.id`

### `person_claims`

Yêu cầu "nhận nút" liên kết tài khoản ↔ người (`pending`/`approved`/`rejected`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) NOT NULL PRIMARY KEY | 044 |
| `person_id` | VARCHAR(36) NOT NULL | 044 |
| `user_id` | VARCHAR(36) NOT NULL | 044 |
| `status` | ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending' | 044 |
| `message` | VARCHAR(500) NULL | 044 |
| `decided_by` | VARCHAR(36) NULL | 044 |
| `decided_at` | TIMESTAMP NULL | 044 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 044 |

**Khoá ngoại:** `person_id → persons.id (cascade)`, `user_id → users.id (cascade)`, `decided_by → users.id`

### `person_audit_log`

Lịch sử sửa cây (khôi phục được).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY | 044 |
| `family_group_id` | VARCHAR(36) NOT NULL | 044 |
| `person_id` | VARCHAR(36) NULL | 044 |
| `actor_user_id` | VARCHAR(36) NULL | 044 |
| `action` | VARCHAR(40) NOT NULL | 044 |
| `detail` | JSON NULL | 044 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 044 |

**Khoá ngoại:** `family_group_id → family_groups.id (cascade)`

### `memory_persons`

Kỷ niệm ↔ người trên cây (tối đa 20 người/kỷ niệm).

| Cột | Kiểu | Từ |
|---|---|---|
| `memory_id` | VARCHAR(36) NOT NULL | 045 |
| `person_id` | VARCHAR(36) NOT NULL | 045 |
| `created_by` | VARCHAR(36) NULL | 045 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 045 |

**Khoá ngoại:** `memory_id → memories.id (cascade)`, `person_id → persons.id (cascade)`, `created_by → users.id`

### `subscriptions`

Gói đăng ký của gia đình/dòng họ.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL UNIQUE | 001 |
| `plan` | ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free' | 029 |
| `storage_used_bytes` | BIGINT DEFAULT 0 | 001 |
| `storage_limit_bytes` | BIGINT DEFAULT 524288000 | 047 |
| `expires_at` | TIMESTAMP NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `transactions`

Giao dịch thanh toán (`pending`/`success`/`failed`/`refunded`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL | 001 |
| `plan` | ENUM('free','basic','premium','family_plus') NOT NULL | 031 |
| `amount_vnd` | INT NOT NULL | 001 |
| `payment_method` | VARCHAR(50) | 001 |
| `gateway_tx_id` | VARCHAR(200) | 001 |
| `status` | ENUM('pending','success','failed','refunded') DEFAULT 'pending' | 001 |
| `completed_at` | TIMESTAMP NULL | 001 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `notifications`

Thông báo trong ứng dụng.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 013 |
| `user_id` | VARCHAR(36) NOT NULL | 013 |
| `family_id` | VARCHAR(36) NOT NULL | 013 |
| `type` | VARCHAR(40) NOT NULL | 013 |
| `title` | VARCHAR(200) NOT NULL | 013 |
| `body` | VARCHAR(500) | 013 |
| `data` | JSON | 013 |
| `is_read` | TINYINT(1) DEFAULT 0 | 013 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 013 |

**Khoá ngoại:** `user_id → users.id (cascade)`, `family_id → families.id (cascade)`

### `push_subscriptions`

Đăng ký Web Push.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 023 |
| `user_id` | VARCHAR(36) NOT NULL | 023 |
| `endpoint_hash` | CHAR(64) NOT NULL | 023 |
| `endpoint` | TEXT NOT NULL | 023 |
| `p256dh` | VARCHAR(255) NOT NULL | 023 |
| `auth` | VARCHAR(255) NOT NULL | 023 |
| `user_agent` | VARCHAR(255) NULL | 023 |
| `failed_count` | TINYINT UNSIGNED NOT NULL DEFAULT 0 | 023 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 023 |

**Khoá ngoại:** `user_id → users.id (cascade)`

### `weekly_digests`

Bản tin tuần (nguồn `template`/`ai`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 043 |
| `family_id` | VARCHAR(36) NOT NULL | 043 |
| `week_start` | DATE NOT NULL | 043 |
| `stats` | JSON NOT NULL | 043 |
| `text` | TEXT NOT NULL | 043 |
| `source` | ENUM('template','ai') NOT NULL DEFAULT 'template' | 043 |
| `model` | VARCHAR(100) NULL | 043 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 043 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `task_acks`

Xác nhận "Nhiệm vụ hôm nay" (`med:<id>`, `checkin:<user>:<epoch>`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY | 046 |
| `family_id` | VARCHAR(36) NOT NULL | 046 |
| `task_key` | VARCHAR(120) NOT NULL — med:<medication_log_id> ¦ checkin:<user_id>:<epoch> | 046 |
| `task_date` | DATE NOT NULL — ngày (giờ VN) của nhiệm vụ | 046 |
| `acked_by` | VARCHAR(36) NOT NULL | 046 |
| `acked_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 046 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `widget_state`

Trạng thái widget.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 001 |
| `family_id` | VARCHAR(36) NOT NULL UNIQUE | 001 |
| `data` | JSON | 001 |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 001 |

**Khoá ngoại:** `family_id → families.id (cascade)`

### `assistant_queries`

Nhật ký câu hỏi trợ lý.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | VARCHAR(36) PRIMARY KEY | 025 |
| `user_id` | VARCHAR(36) NOT NULL | 025 |
| `family_id` | VARCHAR(36) NULL | 025 |
| `intent` | VARCHAR(60) NOT NULL | 025 |
| `kind` | VARCHAR(20) NOT NULL | 025 |
| `text` | VARCHAR(300) NULL | 025 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 025 |

**Khoá ngoại:** `user_id → users.id (cascade)`

### `ai_usage`

Lượt dùng AI (`ok`/`error`/`blocked`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | BIGINT AUTO_INCREMENT PRIMARY KEY | 040 |
| `family_id` | VARCHAR(36) NULL | 040 |
| `user_id` | VARCHAR(36) NULL | 040 |
| `feature` | VARCHAR(20) NOT NULL | 040 |
| `model` | VARCHAR(100) NULL | 040 |
| `status` | ENUM('ok','error','blocked') NOT NULL DEFAULT 'ok' | 040 |
| `units` | INT UNSIGNED NOT NULL DEFAULT 1 | 040 |
| `cost_usd` | DECIMAL(10,5) NOT NULL DEFAULT 0 | 040 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 040 |

### `visit_logs`

Lượt truy cập/hoạt động cho thống kê admin (`web`/`app`, `visit`/`activity`).

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | INT AUTO_INCREMENT PRIMARY KEY | 007 |
| `user_id` | VARCHAR(36) NULL | 007 |
| `platform` | ENUM('web','app') NOT NULL DEFAULT 'web' | 007 |
| `kind` | ENUM('visit','activity') NOT NULL DEFAULT 'visit' | 007 |
| `path` | VARCHAR(255) NULL | 007 |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | 007 |

### `admin_audit_log`

Nhật ký thao tác quản trị.

| Cột | Kiểu | Từ |
|---|---|---|
| `id` | BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY | 020 |
| `created_at` | TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP | 020 |
| `event` | VARCHAR(32) NOT NULL | 020 |
| `ip` | VARCHAR(64) NOT NULL | 020 |
| `detail` | VARCHAR(255) NULL | 020 |
