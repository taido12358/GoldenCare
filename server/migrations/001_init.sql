-- Golden Memories — schema khởi tạo
-- Chạy: npm run migrate

CREATE DATABASE IF NOT EXISTS golden_memories
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE golden_memories;

-- ── Users ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(36) PRIMARY KEY,
  phone         VARCHAR(20) NOT NULL UNIQUE,
  name          VARCHAR(100),
  role          ENUM('grandchild','elder') DEFAULT 'grandchild',
  avatar_url    VARCHAR(500),
  font_size     ENUM('normal','large','x-large') DEFAULT 'normal',
  push_token    VARCHAR(500),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ── OTP ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(20) NOT NULL,
  code        VARCHAR(10) NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  used        TINYINT(1) DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_phone (phone)
);

-- ── Refresh tokens ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     VARCHAR(36) NOT NULL,
  token       VARCHAR(512) NOT NULL UNIQUE,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Families ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS families (
  id                VARCHAR(36) PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,
  invite_code       VARCHAR(20) NOT NULL UNIQUE,
  subscription_plan ENUM('free','premium','family_plus') DEFAULT 'free',
  created_by        VARCHAR(36) NOT NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS family_members (
  id          VARCHAR(36) PRIMARY KEY,
  family_id   VARCHAR(36) NOT NULL,
  user_id     VARCHAR(36) NOT NULL,
  role        ENUM('admin','member','elder') DEFAULT 'member',
  joined_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_family_user (family_id, user_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE
);

-- ── Memories & Photos ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS memories (
  id              VARCHAR(36) PRIMARY KEY,
  family_id       VARCHAR(36) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  description     TEXT,
  event_date      DATE,
  location        VARCHAR(200),
  cover_photo_url VARCHAR(500),
  created_by      VARCHAR(36) NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_memories_family_date (family_id, event_date DESC),
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS photos (
  id              VARCHAR(36) PRIMARY KEY,
  memory_id       VARCHAR(36) NOT NULL,
  original_url    VARCHAR(500) NOT NULL,
  thumbnail_url   VARCHAR(500),
  file_size_bytes BIGINT DEFAULT 0,
  taken_at        TIMESTAMP NULL,
  uploaded_by     VARCHAR(36) NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_photos_memory (memory_id),
  FOREIGN KEY (memory_id)   REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- ── Upload tokens (local presigned URL dev) ────────────────────────────
CREATE TABLE IF NOT EXISTS upload_tokens (
  id          VARCHAR(36) PRIMARY KEY,
  file_name   VARCHAR(200) NOT NULL,
  public_url  VARCHAR(500) NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ── Calendar events ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calendar_events (
  id                VARCHAR(36) PRIMARY KEY,
  family_id         VARCHAR(36) NOT NULL,
  title             VARCHAR(200) NOT NULL,
  event_type        ENUM('birthday','death_anniversary','anniversary','holiday','other') DEFAULT 'other',
  solar_date        DATE,
  lunar_month       TINYINT,
  lunar_day         TINYINT,
  is_leap_month     TINYINT(1) DEFAULT 0,
  recurrence        ENUM('yearly','none') DEFAULT 'none',
  remind_days_before INT DEFAULT 3,
  remind_morning    TINYINT(1) DEFAULT 1,
  notes             TEXT,
  created_by        VARCHAR(36) NOT NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)  REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- ── Greetings ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS greetings (
  id          VARCHAR(36) PRIMARY KEY,
  family_id   VARCHAR(36) NOT NULL,
  sender_id   VARCHAR(36) NOT NULL,
  receiver_id VARCHAR(36) NOT NULL,
  occasion    VARCHAR(100),
  content     TEXT NOT NULL,
  photo_url   VARCHAR(500),
  reaction    ENUM('heart','smile','thanks'),
  read_at     TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id)   REFERENCES families(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id)   REFERENCES users(id),
  FOREIGN KEY (receiver_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS greeting_templates (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  occasion  VARCHAR(100),
  style     ENUM('warm','funny','formal') DEFAULT 'warm',
  content   TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ── Health ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS health_records (
  id              VARCHAR(36) PRIMARY KEY,
  user_id         VARCHAR(36) NOT NULL,
  record_date     DATE NOT NULL,
  steps           INT DEFAULT 0,
  step_goal       INT DEFAULT 8000,
  water_intake_ml INT DEFAULT 0,
  water_goal_ml   INT DEFAULT 2000,
  weight_kg       DECIMAL(5,2),
  height_cm       DECIMAL(5,2),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_date (user_id, record_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS medications (
  id              VARCHAR(36) PRIMARY KEY,
  user_id         VARCHAR(36) NOT NULL,
  created_by      VARCHAR(36) NOT NULL,
  medication_name VARCHAR(100) NOT NULL,
  dosage          VARCHAR(100),
  reminder_times  JSON,
  start_date      DATE NOT NULL,
  end_date        DATE,
  is_active       TINYINT(1) DEFAULT 1,
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS medication_logs (
  id              VARCHAR(36) PRIMARY KEY,
  medication_id   VARCHAR(36) NOT NULL,
  user_id         VARCHAR(36) NOT NULL,
  scheduled_time  VARCHAR(10) NOT NULL,
  log_date        DATE NOT NULL,
  taken_at        TIMESTAMP NULL,
  status          ENUM('taken','skipped','pending') DEFAULT 'pending',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_med_date_time (medication_id, log_date, scheduled_time),
  FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)       REFERENCES users(id)
);

-- ── Subscriptions & Payments ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  id                  VARCHAR(36) PRIMARY KEY,
  family_id           VARCHAR(36) NOT NULL UNIQUE,
  plan                ENUM('free','premium','family_plus') DEFAULT 'free',
  storage_used_bytes  BIGINT DEFAULT 0,
  storage_limit_bytes BIGINT DEFAULT 1073741824,
  expires_at          TIMESTAMP NULL,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id              VARCHAR(36) PRIMARY KEY,
  family_id       VARCHAR(36) NOT NULL,
  plan            ENUM('free','premium','family_plus') NOT NULL,
  amount_vnd      INT NOT NULL,
  payment_method  VARCHAR(50),
  gateway_tx_id   VARCHAR(200),
  status          ENUM('pending','success','failed','refunded') DEFAULT 'pending',
  completed_at    TIMESTAMP NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

-- ── Widget state ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS widget_state (
  id          VARCHAR(36) PRIMARY KEY,
  family_id   VARCHAR(36) NOT NULL UNIQUE,
  data        JSON,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);
