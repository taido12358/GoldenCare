-- Golden Memories — mở rộng tính năng Lịch (Commad.md)
-- Sự kiện lặp lại, phân loại, riêng tư, todo, người mời, nhắc giọng nói.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

-- ── 1. Mở rộng calendar_events ─────────────────────────────────────────────

-- 1a. Mở rộng kiểu lặp (MODIFY là idempotent)
ALTER TABLE calendar_events
  MODIFY COLUMN recurrence
  ENUM('none','daily','weekly','monthly','yearly','lunar_yearly') DEFAULT 'none';

-- Helper: thêm cột chỉ khi chưa tồn tại (MySQL 8 không có ADD COLUMN IF NOT EXISTS)
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='recurrence_interval');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN recurrence_interval INT DEFAULT 1', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='recurrence_weekday');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN recurrence_weekday TINYINT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='recurrence_week_of_month');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN recurrence_week_of_month TINYINT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='recurrence_end_date');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN recurrence_end_date DATE NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='category_id');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN category_id VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='calendar_events' AND column_name='is_private');
SET @sql := IF(@needs,
  'ALTER TABLE calendar_events ADD COLUMN is_private TINYINT(1) DEFAULT 0', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- ── 2. Phân loại sự kiện (màu/icon, dùng chung cả gia đình) ─────────────────
CREATE TABLE IF NOT EXISTS event_categories (
  id          VARCHAR(36) PRIMARY KEY,
  family_id   VARCHAR(36) NOT NULL,
  name        VARCHAR(100) NOT NULL,
  color       VARCHAR(20) NOT NULL DEFAULT '#2563EB',
  icon        VARCHAR(20) NOT NULL DEFAULT '📅',
  created_by  VARCHAR(36),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_cat_family (family_id),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

-- ── 3. Danh sách việc cần làm của một sự kiện ───────────────────────────────
CREATE TABLE IF NOT EXISTS event_todos (
  id          VARCHAR(36) PRIMARY KEY,
  event_id    VARCHAR(36) NOT NULL,
  title       VARCHAR(200) NOT NULL,
  is_done     TINYINT(1) DEFAULT 0,
  sort_order  INT DEFAULT 0,
  created_by  VARCHAR(36),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_todo_event (event_id),
  FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE CASCADE
);

-- ── 4. Danh sách người cần mời đến sự kiện (cả gia đình thấy) ────────────────
CREATE TABLE IF NOT EXISTS event_invitees (
  id          VARCHAR(36) PRIMARY KEY,
  event_id    VARCHAR(36) NOT NULL,
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(20) NULL,
  status      ENUM('pending','invited','confirmed','declined') DEFAULT 'pending',
  note        VARCHAR(200) NULL,
  created_by  VARCHAR(36),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_invitee_event (event_id),
  FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE CASCADE
);

-- ── 5. Nhắc bằng giọng nói (cache văn bản + audio mỗi ngày/gia đình) ─────────
CREATE TABLE IF NOT EXISTS voice_reminders (
  id            VARCHAR(36) PRIMARY KEY,
  family_id     VARCHAR(36) NOT NULL,
  reminder_date DATE NOT NULL,
  text          TEXT NOT NULL,
  audio_url     VARCHAR(500) NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_voice_family_date (family_id, reminder_date),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);
