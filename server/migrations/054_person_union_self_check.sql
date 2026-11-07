-- Migration 054: thêm CHECK constraint ngăn self-union trong person_unions
-- Idempotent: kiểm tra qua information_schema, drop nếu đã có, rồi add lại.

SET @have = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_NAME = 'chk_person_union_no_self'
    AND TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'person_unions'
);
SET @drop_sql = IF(@have > 0,
  'ALTER TABLE person_unions DROP CONSTRAINT chk_person_union_no_self',
  'SELECT 1 -- no-op'
);
PREPARE _stmt FROM @drop_sql;
EXECUTE _stmt;
DEALLOCATE PREPARE _stmt;

ALTER TABLE person_unions
  ADD CONSTRAINT chk_person_union_no_self
    CHECK (person_a_id <> person_b_id);
