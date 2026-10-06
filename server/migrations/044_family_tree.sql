-- Golden Memories — cây dòng họ (phả hệ). ADR-0016, TASK-038.
-- Chỉ THÊM bảng mới (không đổi bảng nghiệp vụ nào). Idempotent: toàn bộ CREATE TABLE IF NOT EXISTS
-- (migration chạy lại mỗi lần khởi động API). Tính năng bật/tắt bằng cờ FAMILY_TREE_ENABLED.
--
-- Quy ước ràng buộc ở tầng service (MySQL không diễn đạt được): tối đa 2 cha/mẹ 'biological' cho 1 người,
-- không vòng lặp tổ tiên, cha/mẹ–con và 2 vợ/chồng phải cùng family_group_id, person_a_id < person_b_id.

USE golden_memories;

-- ── persons: một nút trên cây (có thể chưa có tài khoản / đã mất) ───────────────────
CREATE TABLE IF NOT EXISTS persons (
  id                  VARCHAR(36)  NOT NULL PRIMARY KEY,
  family_group_id     VARCHAR(36)  NOT NULL,
  family_id           VARCHAR(36)  NULL COMMENT 'nhánh (gia đình nhỏ) — chỉ là nhãn hiển thị/lọc',
  user_id             VARCHAR(36)  NULL COMMENT 'tài khoản đã được liên kết (nếu có)',
  family_name         VARCHAR(60)  NOT NULL DEFAULT '',
  given_name          VARCHAR(100) NOT NULL DEFAULT '',
  display_name        VARCHAR(160) NOT NULL,
  alias_names         JSON         NULL COMMENT 'tên húy/tự/hiệu/tên gọi khác',
  gender              ENUM('male','female','unknown') NOT NULL DEFAULT 'unknown',
  avatar_url          VARCHAR(500) NULL,
  birth_date          DATE         NULL,
  birth_precision     ENUM('day','month','year','unknown') NOT NULL DEFAULT 'unknown',
  birth_lunar_day     TINYINT      NULL,
  birth_lunar_month   TINYINT      NULL,
  birth_lunar_is_leap TINYINT(1)   NOT NULL DEFAULT 0,
  is_deceased         TINYINT(1)   NOT NULL DEFAULT 0,
  death_date          DATE         NULL,
  death_precision     ENUM('day','month','year','unknown') NOT NULL DEFAULT 'unknown',
  death_lunar_day     TINYINT      NULL,
  death_lunar_month   TINYINT      NULL,
  death_lunar_is_leap TINYINT(1)   NOT NULL DEFAULT 0,
  burial_place        VARCHAR(255) NULL,
  bio                 TEXT         NULL,
  visibility          ENUM('group','branch','private_details') NOT NULL DEFAULT 'group',
  created_by          VARCHAR(36)  NULL,
  created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at          TIMESTAMP    NULL,
  UNIQUE KEY uq_person_group_user (family_group_id, user_id),
  INDEX idx_persons_group (family_group_id, deleted_at),
  INDEX idx_persons_family (family_id),
  INDEX idx_persons_name (family_group_id, display_name),
  FOREIGN KEY (family_group_id) REFERENCES family_groups(id) ON DELETE CASCADE,
  FOREIGN KEY (family_id)       REFERENCES families(id)      ON DELETE SET NULL,
  FOREIGN KEY (user_id)         REFERENCES users(id)         ON DELETE SET NULL,
  FOREIGN KEY (created_by)      REFERENCES users(id)         ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── person_parents: cạnh cha/mẹ → con ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS person_parents (
  child_id    VARCHAR(36) NOT NULL,
  parent_id   VARCHAR(36) NOT NULL,
  kind        ENUM('biological','adopted','step') NOT NULL DEFAULT 'biological',
  created_by  VARCHAR(36) NULL,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (child_id, parent_id),
  INDEX idx_person_parents_parent (parent_id),
  FOREIGN KEY (child_id)  REFERENCES persons(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES persons(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id)  ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── person_unions: cạnh vợ/chồng (nhiều lần kết hôn = nhiều dòng) ───────────────────
CREATE TABLE IF NOT EXISTS person_unions (
  id           VARCHAR(36) NOT NULL PRIMARY KEY,
  person_a_id  VARCHAR(36) NOT NULL COMMENT 'luôn < person_b_id (chuẩn hoá ở service)',
  person_b_id  VARCHAR(36) NOT NULL,
  kind         ENUM('marriage','partnership') NOT NULL DEFAULT 'marriage',
  started_at   DATE        NULL,
  ended_at     DATE        NULL,
  end_reason   ENUM('divorce','death') NULL,
  created_by   VARCHAR(36) NULL,
  created_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_person_union (person_a_id, person_b_id),
  INDEX idx_person_unions_b (person_b_id),
  FOREIGN KEY (person_a_id) REFERENCES persons(id) ON DELETE CASCADE,
  FOREIGN KEY (person_b_id) REFERENCES persons(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by)  REFERENCES users(id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── person_claims: tài khoản xin nhận một nút ("đây là tôi"), chờ quản trị duyệt ──────
CREATE TABLE IF NOT EXISTS person_claims (
  id          VARCHAR(36) NOT NULL PRIMARY KEY,
  person_id   VARCHAR(36) NOT NULL,
  user_id     VARCHAR(36) NOT NULL,
  status      ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  message     VARCHAR(500) NULL,
  decided_by  VARCHAR(36) NULL,
  decided_at  TIMESTAMP   NULL,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_person_claims_person (person_id, status),
  INDEX idx_person_claims_user (user_id, status),
  FOREIGN KEY (person_id)  REFERENCES persons(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES users(id)   ON DELETE CASCADE,
  FOREIGN KEY (decided_by) REFERENCES users(id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── person_audit_log: nhật ký sửa cây (ai sửa gì) — phục vụ khôi phục/tranh chấp ─────
CREATE TABLE IF NOT EXISTS person_audit_log (
  id               BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
  family_group_id  VARCHAR(36) NOT NULL,
  person_id        VARCHAR(36) NULL,
  actor_user_id    VARCHAR(36) NULL,
  action           VARCHAR(40) NOT NULL,
  detail           JSON        NULL,
  created_at       TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_person_audit_group (family_group_id, created_at),
  INDEX idx_person_audit_person (person_id, created_at),
  FOREIGN KEY (family_group_id) REFERENCES family_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
