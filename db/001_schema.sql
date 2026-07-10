-- Golden Memories — Database Schema
-- Encoding: utf8mb4 (hỗ trợ tiếng Việt và emoji)

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;
USE golden_memories;

-- ─── USERS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  phone         VARCHAR(15)   NOT NULL UNIQUE,
  name          VARCHAR(100)  NOT NULL DEFAULT '',
  email         VARCHAR(100)  NULL,
  avatar_url    TEXT          NULL,
  role          ENUM('grandchild','elder') NOT NULL DEFAULT 'grandchild',
  font_size     ENUM('normal','large','x-large') NOT NULL DEFAULT 'normal',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── OTP ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  phone         VARCHAR(15)   NOT NULL,
  code          VARCHAR(6)    NOT NULL,
  expires_at    DATETIME      NOT NULL,
  used          TINYINT(1)    NOT NULL DEFAULT 0,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── REFRESH TOKENS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id       VARCHAR(36)   NOT NULL,
  token         TEXT          NOT NULL,
  expires_at    DATETIME      NOT NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── FAMILIES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS families (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  name          VARCHAR(100)  NOT NULL,
  invite_code   VARCHAR(6)    NOT NULL UNIQUE,
  created_by    VARCHAR(36)   NOT NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── FAMILY MEMBERS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS family_members (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id     VARCHAR(36)   NOT NULL,
  user_id       VARCHAR(36)   NOT NULL,
  role          ENUM('admin','member','elder') NOT NULL DEFAULT 'member',
  nickname      VARCHAR(50)   NULL,
  joined_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_family_user (family_id, user_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEMORIES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS memories (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id     VARCHAR(36)   NOT NULL,
  created_by    VARCHAR(36)   NOT NULL,
  title         VARCHAR(200)  NOT NULL,
  description   TEXT          NULL,
  event_date    DATE          NOT NULL,
  cover_photo_url TEXT        NULL,
  photo_count   INT           NOT NULL DEFAULT 0,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── PHOTOS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS photos (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  memory_id       VARCHAR(36)   NOT NULL,
  family_id       VARCHAR(36)   NOT NULL,
  uploaded_by     VARCHAR(36)   NOT NULL,
  thumbnail_url   TEXT          NOT NULL,
  original_url    TEXT          NOT NULL,
  file_size_bytes BIGINT        NOT NULL DEFAULT 0,
  taken_at        DATETIME      NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (memory_id)   REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id)   REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── CALENDAR EVENTS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calendar_events (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id     VARCHAR(36)   NOT NULL,
  created_by    VARCHAR(36)   NOT NULL,
  title         VARCHAR(200)  NOT NULL,
  event_type    ENUM('birthday','death_anniversary','traditional','custom') NOT NULL DEFAULT 'custom',
  solar_date    DATE          NOT NULL,
  lunar_month   TINYINT       NULL,
  lunar_day     TINYINT       NULL,
  is_leap_month TINYINT(1)    NOT NULL DEFAULT 0,
  use_lunar     TINYINT(1)    NOT NULL DEFAULT 0,
  recur_yearly  TINYINT(1)    NOT NULL DEFAULT 1,
  notes         TEXT          NULL,
  -- days_until is computed at query time via: DATEDIFF(DATE(CONCAT(YEAR(CURDATE()),'-',MONTH(solar_date),'-',DAY(solar_date))), CURDATE())
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── GREETINGS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS greetings (
  id            VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id     VARCHAR(36)   NOT NULL,
  sender_id     VARCHAR(36)   NOT NULL,
  receiver_id   VARCHAR(36)   NOT NULL,
  content       TEXT          NOT NULL,
  occasion      VARCHAR(50)   NULL,
  media_url     TEXT          NULL,
  is_read       TINYINT(1)    NOT NULL DEFAULT 0,
  sent_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)   REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id)   REFERENCES users(id),
  FOREIGN KEY (receiver_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── GREETING TEMPLATES ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS greeting_templates (
  id            INT           NOT NULL AUTO_INCREMENT PRIMARY KEY,
  occasion      VARCHAR(50)   NOT NULL,
  content       TEXT          NOT NULL,
  is_active     TINYINT(1)    NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── HEALTH RECORDS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS health_records (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id         VARCHAR(36)   NOT NULL,
  record_date     DATE          NOT NULL,
  steps           INT           NOT NULL DEFAULT 0,
  step_goal       INT           NOT NULL DEFAULT 5000,
  weight_kg       DECIMAL(5,2)  NULL,
  height_cm       DECIMAL(5,1)  NULL,
  water_intake_ml INT           NOT NULL DEFAULT 0,
  water_goal_ml   INT           NOT NULL DEFAULT 2000,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_date (user_id, record_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEDICATIONS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS medications (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id         VARCHAR(36)   NOT NULL,
  created_by      VARCHAR(36)   NOT NULL,
  medication_name VARCHAR(100)  NOT NULL,
  dosage          VARCHAR(100)  NULL,
  reminder_times  JSON          NOT NULL,
  start_date      DATE          NOT NULL,
  end_date        DATE          NULL,
  is_active       TINYINT(1)    NOT NULL DEFAULT 1,
  notes           TEXT          NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── MEDICATION LOGS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS medication_logs (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  reminder_id     VARCHAR(36)   NOT NULL,
  user_id         VARCHAR(36)   NOT NULL,
  scheduled_time  DATETIME      NOT NULL,
  status          ENUM('taken','skipped','pending') NOT NULL DEFAULT 'pending',
  taken_at        DATETIME      NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reminder_id) REFERENCES medications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── SUBSCRIPTIONS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  id                  VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id           VARCHAR(36)   NOT NULL UNIQUE,
  plan                ENUM('free','premium','family_plus') NOT NULL DEFAULT 'free',
  storage_limit_bytes BIGINT        NOT NULL DEFAULT 1073741824,
  storage_used_bytes  BIGINT        NOT NULL DEFAULT 0,
  storage_percent     DECIMAL(5,2)  NOT NULL DEFAULT 0,
  expires_at          DATETIME      NULL,
  created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── TRANSACTIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  family_id       VARCHAR(36)   NOT NULL,
  user_id         VARCHAR(36)   NOT NULL,
  plan            ENUM('premium','family_plus') NOT NULL,
  amount_vnd      INT           NOT NULL,
  payment_method  VARCHAR(50)   NOT NULL DEFAULT 'momo',
  status          ENUM('pending','success','failed') NOT NULL DEFAULT 'pending',
  momo_order_id   VARCHAR(100)  NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id),
  FOREIGN KEY (user_id)   REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── WIDGET STATES ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS widget_states (
  id                    VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id               VARCHAR(36)   NOT NULL UNIQUE,
  photo_url             TEXT          NULL,
  greeting_content      TEXT          NULL,
  greeting_sender_name  VARCHAR(100)  NULL,
  event_reminder        TEXT          NULL,
  updated_at            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── PUSH TOKENS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS push_tokens (
  id          VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id     VARCHAR(36)   NOT NULL,
  token       TEXT          NOT NULL,
  platform    ENUM('ios','android') NOT NULL,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_platform (user_id, platform),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
