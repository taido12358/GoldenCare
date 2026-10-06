-- Golden Memories — bản tin tuần cho con cháu (docs/project/ai-integration-plan.md mục 5).
--   elder_checkins : lịch sử báo trạng thái của ông bà (trước đây chỉ lưu trạng thái MỚI NHẤT trong users) → đếm theo tuần.
--   weekly_digests : bản tin đã tạo (idempotent theo gia đình + tuần); stats JSON do code tính, text là đoạn diễn đạt (AI hoặc mẫu).
--   users.digest_opt_in : người nhận bản tin — BẬT sẵn (mặc định 1), có công tắc tắt trong Cài đặt.
-- Idempotent: CREATE TABLE IF NOT EXISTS; ADD COLUMN kiểm tra INFORMATION_SCHEMA trước.

USE golden_memories;

CREATE TABLE IF NOT EXISTS elder_checkins (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    VARCHAR(36) NOT NULL,
  family_id  VARCHAR(36) NOT NULL,
  status     ENUM('healthy','tired','call_me') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_elder_checkins_user (user_id, created_at),
  INDEX idx_elder_checkins_family (family_id, created_at)
);

CREATE TABLE IF NOT EXISTS weekly_digests (
  id         VARCHAR(36) PRIMARY KEY,
  family_id  VARCHAR(36) NOT NULL,
  week_start DATE NOT NULL,
  stats      JSON NOT NULL,
  text       TEXT NOT NULL,
  source     ENUM('template','ai') NOT NULL DEFAULT 'template',
  model      VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_weekly_digest (family_id, week_start),
  FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

DROP PROCEDURE IF EXISTS gm_add_digest_opt_in;

CREATE PROCEDURE gm_add_digest_opt_in()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'digest_opt_in'
  ) THEN
    ALTER TABLE users ADD COLUMN digest_opt_in TINYINT(1) NOT NULL DEFAULT 1;
  END IF;
END;

CALL gm_add_digest_opt_in();

DROP PROCEDURE IF EXISTS gm_add_digest_opt_in;
