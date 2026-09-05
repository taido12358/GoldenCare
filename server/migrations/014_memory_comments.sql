-- Golden Memories — Bình luận + thả tim trên từng kỷ niệm (Giai đoạn C, mục 8 của
-- docs/project/ui-ux-upgrade-plan.md, phần "bình luận/thả tim" — chưa làm phần video
-- ngắn, để lại lượt sau vì cần đánh giá kỹ ảnh hưởng quota lưu trữ trước).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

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

-- 1 người chỉ thả được 1 cảm xúc / 1 kỷ niệm (PRIMARY KEY kép) — bấm lại cùng cảm xúc
-- để bỏ (xử lý ở tầng route, xem server/src/routes/memory.ts).
CREATE TABLE IF NOT EXISTS memory_reactions (
  memory_id   VARCHAR(36) NOT NULL,
  user_id     VARCHAR(36) NOT NULL,
  reaction    ENUM('heart','smile','wow') NOT NULL DEFAULT 'heart',
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (memory_id, user_id),
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
