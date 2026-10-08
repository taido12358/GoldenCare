-- Golden Memories — mô hình gia đình 2 cấp: "dòng họ" (family_groups) chứa nhiều "gia đình nhỏ" (families).
-- ADR-0011. `families` giữ nguyên vai trò "gia đình nhỏ" — không đổi FK ở bất kỳ bảng nghiệp vụ nào
-- (memories, calendar_events, health_*, subscriptions, wishes...). Chỉ thêm 1 tầng phía trên.
-- Idempotent: chạy lại nhiều lần không lỗi, không tạo trùng dữ liệu (backfill chỉ xử lý
-- families.family_group_id còn NULL — chạy lại sau khi đã backfill xong sẽ không còn dòng nào để xử lý).

USE golden_memories;
SET @db := DATABASE();

-- ── family_groups ("dòng họ") ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS family_groups (
  id                     VARCHAR(36)   NOT NULL PRIMARY KEY,
  name                   VARCHAR(100)  NOT NULL,
  invite_code            VARCHAR(20)   NOT NULL UNIQUE,
  subscription_plan      ENUM('free','premium','family_plus') NOT NULL DEFAULT 'free',
  storage_quota_bytes    BIGINT        NOT NULL DEFAULT 1073741824,
  subscription_owner_id  VARCHAR(36)   NULL,
  created_at             TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subscription_owner_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── group_members (role cấp dòng họ — tách khỏi family_members.role cấp gia đình nhỏ) ──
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

-- ── families: + family_group_id (nullable trước backfill), + status ────────
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='families' AND column_name='family_group_id');
SET @sql := IF(@needs,
  'ALTER TABLE families ADD COLUMN family_group_id VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='families' AND column_name='status');
SET @sql := IF(@needs,
  "ALTER TABLE families ADD COLUMN status ENUM('active','archived') NOT NULL DEFAULT 'active'", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- FK families.family_group_id -> family_groups.id (thêm sau khi family_groups đã tồn tại).
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.table_constraints
  WHERE table_schema=@db AND table_name='families' AND constraint_name='fk_families_group');
SET @sql := IF(@needs,
  'ALTER TABLE families ADD CONSTRAINT fk_families_group FOREIGN KEY (family_group_id) REFERENCES family_groups(id)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='families' AND index_name='idx_families_group');
SET @sql := IF(@needs,
  'CREATE INDEX idx_families_group ON families (family_group_id)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- ── family_members: + status, + left_at (rời/ly hôn không xoá lịch sử) ─────
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='family_members' AND column_name='status');
SET @sql := IF(@needs,
  "ALTER TABLE family_members ADD COLUMN status ENUM('active','left') NOT NULL DEFAULT 'active'", 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='family_members' AND column_name='left_at');
SET @sql := IF(@needs,
  'ALTER TABLE family_members ADD COLUMN left_at TIMESTAMP NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- ── Backfill: mỗi families hiện có (family_group_id còn NULL) → 1 family_groups riêng (1-1 mặc
-- định) + admin hiện tại của family đó trở thành group_admin của group mới. DELIMITER là lệnh riêng
-- của mysql CLI, KHÔNG cần ở đây — migrate.ts gửi thẳng cả file qua mysql2 (multipleStatements),
-- server tự hiểu ranh giới BEGIN...END của CREATE PROCEDURE mà không cần đổi delimiter.
DROP PROCEDURE IF EXISTS backfill_family_groups;

CREATE PROCEDURE backfill_family_groups()
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE v_family_id VARCHAR(36);
  DECLARE v_name VARCHAR(100);
  DECLARE v_plan VARCHAR(20);
  DECLARE v_created_by VARCHAR(36);
  DECLARE v_created_at TIMESTAMP;
  DECLARE v_group_id VARCHAR(36);
  DECLARE v_invite VARCHAR(20);
  DECLARE cur CURSOR FOR
    SELECT id, name, subscription_plan, created_by, created_at
    FROM families WHERE family_group_id IS NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_family_id, v_name, v_plan, v_created_by, v_created_at;
    IF done THEN
      LEAVE read_loop;
    END IF;

    SET v_group_id = UUID();
    SET v_invite = UPPER(SUBSTRING(REPLACE(UUID(), '-', ''), 1, 8));

    INSERT INTO family_groups (id, name, invite_code, subscription_plan, subscription_owner_id, created_at)
    VALUES (v_group_id, v_name, v_invite, v_plan, v_created_by, v_created_at);

    UPDATE families SET family_group_id = v_group_id WHERE id = v_family_id;

    INSERT IGNORE INTO group_members (id, group_id, user_id, role, joined_at)
    SELECT UUID(), v_group_id, fm.user_id, 'group_admin', fm.joined_at
    FROM family_members fm
    WHERE fm.family_id = v_family_id AND fm.role = 'admin';
  END LOOP;
  CLOSE cur;
END;

CALL backfill_family_groups();
DROP PROCEDURE IF EXISTS backfill_family_groups;

-- Sau backfill mọi families đều có family_group_id → an toàn để chuyển NOT NULL.
SET @needs := (SELECT COUNT(*)=1 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='families' AND column_name='family_group_id' AND is_nullable='YES'
    AND (SELECT COUNT(*) FROM families WHERE family_group_id IS NULL) = 0);
SET @sql := IF(@needs,
  'ALTER TABLE families MODIFY COLUMN family_group_id VARCHAR(36) NOT NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
