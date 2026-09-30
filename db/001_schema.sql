-- Golden Memories — Database Schema (dev nhanh qua Docker)
-- Encoding: utf8mb4 (hỗ trợ tiếng Việt và emoji)
--
-- NGUỒN THẬT là `server/migrations/001_init.sql` .. `012_security_hardening.sql`, cộng thêm
-- `026_family_groups.sql` (mô hình gia đình 2 cấp, ADR-0011) — file này là BẢN GỘP tương đương
-- (snapshot) của các migration đó, dùng để `docker compose up` dựng CSDL dev nhanh trong 1 lần chạy
-- duy nhất thay vì chạy `npm run migrate`. Các migration 013-025 (chưa gộp vào đây, nợ kỹ thuật có
-- từ trước) KHÔNG có trong snapshot này — muốn chắc chắn 100% khớp migration thật, dùng
-- `npm run migrate` (trong `server/`) trỏ vào CSDL Docker này thay vì dựa vào file snapshot. Nếu
-- thêm migration mới trong `server/migrations/`, PHẢI cập nhật lại file này cho khớp (trước đây file
-- này từng lệch nghiêm trọng so với migration thật trong một thời gian dài — xem review bảo mật 2026-08-22).
--
-- Muốn chắc chắn 100% khớp migration thật: dùng `npm run migrate` (trong `server/`) trỏ vào CSDL
-- Docker này thay vì dựa vào file snapshot.

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;
CREATE DATABASE IF NOT EXISTS golden_memories CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE golden_memories;

-- ─── USERS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  phone           VARCHAR(20)   NULL UNIQUE,
  name            VARCHAR(100)  NULL,
  email           VARCHAR(255)  NULL,
  google_id       VARCHAR(255)  NULL UNIQUE,
  avatar_url      VARCHAR(500)  NULL,
  role            ENUM('grandchild','parent','elder') NOT NULL DEFAULT 'grandchild',
  font_size       ENUM('normal','large','x-large') NOT NULL DEFAULT 'normal',
  birth_date      DATE          NULL,
  push_token      VARCHAR(500)  NULL,
  is_admin        TINYINT(1)    NOT NULL DEFAULT 0,
  is_locked       TINYINT(1)    NOT NULL DEFAULT 0,
  last_active_at  TIMESTAMP     NULL DEFAULT NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── OTP (số điện thoại) ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  id          INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(20)   NOT NULL,
  code        VARCHAR(10)   NOT NULL,
  expires_at  TIMESTAMP     NOT NULL,
  used        TINYINT(1)    NOT NULL DEFAULT 0,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── OTP (email — song song SĐT+OTP và Google) ────────────────
CREATE TABLE IF NOT EXISTS email_otp_codes (
  id          INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(255)  NOT NULL,
  code        VARCHAR(10)   NOT NULL,
  token       VARCHAR(64)   NOT NULL,
  used        TINYINT(1)    NOT NULL DEFAULT 0,
  expires_at  TIMESTAMP     NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email_otp_email (email),
  INDEX idx_email_otp_token (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── REFRESH TOKENS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id     VARCHAR(36)   NOT NULL,
  token       VARCHAR(512)  NOT NULL UNIQUE,
  expires_at  TIMESTAMP     NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── FAMILY GROUPS ("dòng họ", ADR-0011 / migration 026_family_groups) ─
-- 1 dòng họ chứa nhiều `families` ("gia đình nhỏ", giữ nguyên vai trò cũ). Billing đặt ở đây
-- (1 dòng họ mua 1 gói, các nhánh dùng chung quota) — xem ADR-0011 mục "Quyết định".
CREATE TABLE IF NOT EXISTS family_groups (
  id                     VARCHAR(36)   NOT NULL PRIMARY KEY,
  name                   VARCHAR(100)  NOT NULL,
  invite_code            VARCHAR(20)   NOT NULL UNIQUE,
  subscription_plan      ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free',
  storage_quota_bytes    BIGINT        NOT NULL DEFAULT 1073741824,
  subscription_owner_id  VARCHAR(36)   NULL,
  created_at             TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subscription_owner_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── FAMILIES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS families (
  id                VARCHAR(36)   NOT NULL PRIMARY KEY,
  name              VARCHAR(100)  NOT NULL,
  invite_code       VARCHAR(20)   NOT NULL UNIQUE,
  subscription_plan ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free',
  created_by        VARCHAR(36)   NOT NULL,
  family_group_id   VARCHAR(36)   NOT NULL,
  status            ENUM('active','archived') NOT NULL DEFAULT 'active',
  created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_families_group (family_group_id),
  FOREIGN KEY (created_by)      REFERENCES users(id),
  FOREIGN KEY (family_group_id) REFERENCES family_groups(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── FAMILY MEMBERS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS family_members (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id   VARCHAR(36)   NOT NULL,
  user_id     VARCHAR(36)   NOT NULL,
  role        ENUM('admin','member','elder') NOT NULL DEFAULT 'member',
  status      ENUM('active','left') NOT NULL DEFAULT 'active',
  left_at     TIMESTAMP     NULL,
  joined_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_family_user (family_id, user_id),
  INDEX idx_family_members_user (user_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── GROUP MEMBERS (role cấp dòng họ — tách khỏi family_members.role cấp gia đình nhỏ) ─
CREATE TABLE IF NOT EXISTS group_members (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  group_id    VARCHAR(36)   NOT NULL,
  user_id     VARCHAR(36)   NOT NULL,
  role        ENUM('group_admin','group_elder','group_member') NOT NULL DEFAULT 'group_member',
  joined_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_group_user (group_id, user_id),
  INDEX idx_group_members_user (user_id),
  FOREIGN KEY (group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)  REFERENCES users(id)          ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEMORIES & PHOTOS ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS memories (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id       VARCHAR(36)   NOT NULL,
  title           VARCHAR(200)  NOT NULL,
  description     TEXT          NULL,
  event_date      DATE          NULL,
  location        VARCHAR(200)  NULL,
  cover_photo_url VARCHAR(500)  NULL,
  created_by      VARCHAR(36)   NOT NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_memories_family_date (family_id, event_date DESC),
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photos (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  memory_id       VARCHAR(36)   NOT NULL,
  original_url    VARCHAR(500)  NOT NULL,
  thumbnail_url   VARCHAR(500)  NULL,
  file_size_bytes BIGINT        NOT NULL DEFAULT 0,
  taken_at        TIMESTAMP     NULL,
  uploaded_by     VARCHAR(36)   NOT NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_photos_memory (memory_id),
  FOREIGN KEY (memory_id)   REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── UPLOAD TOKENS (presigned PUT dev/local storage) ──────────
CREATE TABLE IF NOT EXISTS upload_tokens (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  file_name   VARCHAR(200)  NOT NULL,
  public_url  VARCHAR(500)  NOT NULL,
  created_by  VARCHAR(36)   NULL,
  expires_at  TIMESTAMP     NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── CALENDAR EVENTS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calendar_events (
  id                        VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id                 VARCHAR(36)   NOT NULL,
  title                     VARCHAR(200)  NOT NULL,
  event_type                ENUM('birthday','death_anniversary','anniversary','holiday','other') NOT NULL DEFAULT 'other',
  solar_date                DATE          NULL,
  lunar_month               TINYINT       NULL,
  lunar_day                 TINYINT       NULL,
  is_leap_month             TINYINT(1)    NOT NULL DEFAULT 0,
  recurrence                ENUM('none','daily','weekly','monthly','yearly','lunar_yearly') NOT NULL DEFAULT 'none',
  recurrence_interval       INT           NULL DEFAULT 1,
  recurrence_weekday        TINYINT       NULL,
  recurrence_week_of_month  TINYINT       NULL,
  recurrence_end_date       DATE          NULL,
  category_id               VARCHAR(36)   NULL,
  is_private                TINYINT(1)    NOT NULL DEFAULT 0,
  remind_days_before        INT           NOT NULL DEFAULT 3,
  remind_morning            TINYINT(1)    NOT NULL DEFAULT 1,
  notes                     TEXT          NULL,
  created_by                VARCHAR(36)   NOT NULL,
  created_at                TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── PHÂN LOẠI SỰ KIỆN (màu/icon, dùng chung cả gia đình) ──────
CREATE TABLE IF NOT EXISTS event_categories (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id   VARCHAR(36)   NOT NULL,
  name        VARCHAR(100)  NOT NULL,
  color       VARCHAR(20)   NOT NULL DEFAULT '#2563EB',
  icon        VARCHAR(20)   NOT NULL DEFAULT '📅',
  created_by  VARCHAR(36)   NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_category_family_name (family_id, name),
  INDEX idx_event_cat_family (family_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── VIỆC CẦN LÀM CỦA SỰ KIỆN ──────────────────────────────────
CREATE TABLE IF NOT EXISTS event_todos (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  event_id    VARCHAR(36)   NOT NULL,
  title       VARCHAR(200)  NOT NULL,
  is_done     TINYINT(1)    NOT NULL DEFAULT 0,
  sort_order  INT           NOT NULL DEFAULT 0,
  created_by  VARCHAR(36)   NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_todo_event (event_id),
  FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── NGƯỜI CẦN MỜI ĐẾN SỰ KIỆN ─────────────────────────────────
CREATE TABLE IF NOT EXISTS event_invitees (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  event_id    VARCHAR(36)   NOT NULL,
  name        VARCHAR(100)  NOT NULL,
  phone       VARCHAR(20)   NULL,
  status      ENUM('pending','invited','confirmed','declined') NOT NULL DEFAULT 'pending',
  note        VARCHAR(200)  NULL,
  created_by  VARCHAR(36)   NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_invitee_event (event_id),
  FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── NHẮC BẰNG GIỌNG NÓI (cache văn bản + audio mỗi ngày/gia đình) ─
CREATE TABLE IF NOT EXISTS voice_reminders (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id     VARCHAR(36)   NOT NULL,
  reminder_date DATE          NOT NULL,
  text          TEXT          NOT NULL,
  audio_url     VARCHAR(500)  NULL,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_voice_family_date (family_id, reminder_date),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── GREETINGS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS greetings (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id   VARCHAR(36)   NOT NULL,
  sender_id   VARCHAR(36)   NOT NULL,
  receiver_id VARCHAR(36)   NOT NULL,
  occasion    VARCHAR(100)  NULL,
  content     TEXT          NOT NULL,
  photo_url   VARCHAR(500)  NULL,
  reaction    ENUM('heart','smile','thanks') NULL,
  read_at     TIMESTAMP     NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)   REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id)   REFERENCES users(id),
  FOREIGN KEY (receiver_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS greeting_templates (
  id          INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  occasion    VARCHAR(100)  NULL,
  style       ENUM('warm','funny','formal') NOT NULL DEFAULT 'warm',
  content     TEXT          NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_template (occasion, style, content(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── HEALTH RECORDS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS health_records (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id         VARCHAR(36)   NOT NULL,
  record_date     DATE          NOT NULL,
  steps           INT           NOT NULL DEFAULT 0,
  step_goal       INT           NOT NULL DEFAULT 8000,
  water_intake_ml INT           NOT NULL DEFAULT 0,
  water_goal_ml   INT           NOT NULL DEFAULT 2000,
  weight_kg       DECIMAL(5,2)  NULL,
  height_cm       DECIMAL(5,2)  NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_date (user_id, record_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEDICATIONS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS medications (
  id                  VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id             VARCHAR(36)   NOT NULL,
  created_by          VARCHAR(36)   NOT NULL,
  medication_name     VARCHAR(100)  NOT NULL,
  dosage              VARCHAR(100)  NULL,
  reminder_times      JSON          NULL,
  start_date          DATE          NOT NULL,
  end_date            DATE          NULL,
  is_active           TINYINT(1)    NOT NULL DEFAULT 1,
  notes               TEXT          NULL,
  quantity_total       INT          NULL,
  quantity_remaining    INT         NULL,
  photo_url           VARCHAR(500)  NULL,
  created_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_medications_user_active (user_id, is_active, start_date, end_date),
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEDICATION LOGS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS medication_logs (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  medication_id   VARCHAR(36)   NOT NULL,
  user_id         VARCHAR(36)   NOT NULL,
  scheduled_time  VARCHAR(10)   NOT NULL,
  log_date        DATE          NOT NULL,
  taken_at        TIMESTAMP     NULL,
  status          ENUM('taken','skipped','pending','missed') NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_med_date_time (medication_id, log_date, scheduled_time),
  INDEX idx_medlogs_user_date (user_id, log_date),
  FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)       REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── QUÉT ĐƠN THUỐC (OCR) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS prescription_scans (
  id           VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id      VARCHAR(36)   NOT NULL,
  scanned_by   VARCHAR(36)   NOT NULL,
  image_url    VARCHAR(500)  NOT NULL,
  raw_text     TEXT          NULL,
  parsed_json  JSON          NULL,
  status       ENUM('pending','confirmed','discarded') NOT NULL DEFAULT 'pending',
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_prescription_user (user_id, created_at),
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (scanned_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── SUBSCRIPTIONS & PAYMENTS ────────────────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  id                  VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id           VARCHAR(36)   NOT NULL UNIQUE,
  plan                ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free',
  storage_used_bytes  BIGINT        NOT NULL DEFAULT 0,
  storage_limit_bytes BIGINT        NOT NULL DEFAULT 1073741824,
  expires_at          TIMESTAMP     NULL,
  created_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transactions (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id       VARCHAR(36)   NOT NULL,
  plan            ENUM('free','basic','premium','family_plus') NOT NULL,
  amount_vnd      INT           NOT NULL,
  payment_method  VARCHAR(50)   NULL,
  gateway_tx_id   VARCHAR(200)  NULL,
  status          ENUM('pending','success','failed','refunded') NOT NULL DEFAULT 'pending',
  completed_at    TIMESTAMP     NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tx_gateway_id (gateway_tx_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── WIDGET STATE ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS widget_state (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id   VARCHAR(36)   NOT NULL UNIQUE,
  data        JSON          NULL,
  updated_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── ANALYTICS (admin hệ thống) ──────────────────────────────
CREATE TABLE IF NOT EXISTS visit_logs (
  id          INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id     VARCHAR(36)   NULL,
  platform    ENUM('web','app') NOT NULL DEFAULT 'web',
  kind        ENUM('visit','activity') NOT NULL DEFAULT 'visit',
  path        VARCHAR(255)  NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_visit_created (created_at),
  INDEX idx_visit_platform (platform, kind, created_at),
  INDEX idx_visit_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── THÔNG BÁO TRONG APP (migrations/013_notifications.sql) ──
CREATE TABLE IF NOT EXISTS notifications (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id     VARCHAR(36)   NOT NULL,
  family_id   VARCHAR(36)   NOT NULL,
  type        VARCHAR(40)   NOT NULL,
  title       VARCHAR(200)  NOT NULL,
  body        VARCHAR(500)  NULL,
  data        JSON          NULL,
  is_read     TINYINT(1)    NOT NULL DEFAULT 0,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notifications_user (user_id, created_at),
  INDEX idx_notifications_user_unread (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── BÌNH LUẬN + THẢ TIM KỶ NIỆM (migrations/014_memory_comments.sql) ──
CREATE TABLE IF NOT EXISTS memory_comments (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  memory_id   VARCHAR(36)   NOT NULL,
  family_id   VARCHAR(36)   NOT NULL,
  user_id     VARCHAR(36)   NOT NULL,
  content     VARCHAR(1000) NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_memory_comments_memory (memory_id, created_at),
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS memory_reactions (
  memory_id   VARCHAR(36) NOT NULL,
  user_id     VARCHAR(36) NOT NULL,
  reaction    ENUM('heart','smile','wow') NOT NULL DEFAULT 'heart',
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (memory_id, user_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
