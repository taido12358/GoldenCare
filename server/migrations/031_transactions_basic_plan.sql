-- Golden Memories — thêm 'basic' vào ENUM transactions.plan.
-- Migration 029 mở rộng ENUM cho subscriptions / families / family_groups nhưng bỏ sót transactions,
-- nên POST /subscriptions/checkout với plan='basic' INSERT lỗi "Data truncated for column 'plan'"
-- (MySQL 8 strict mode) → checkout gói Basic 129k trả 500.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @has_basic_tx := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='transactions' AND column_name='plan'
    AND column_type LIKE '%basic%');
SET @sql := IF(@has_basic_tx = 0,
  "ALTER TABLE transactions MODIFY plan ENUM('free','basic','premium','family_plus') NOT NULL",
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
