-- Golden Memories — index bị thiếu phát hiện qua code review 2026-10-13.
-- (1) refresh_tokens(user_id): query khi logout all devices — trước đây full-scan.
-- (2) memories(family_group_id, visibility_scope): filter privacy — trước đây full-scan theo group.
-- MySQL 8.0 không hỗ trợ CREATE INDEX IF NOT EXISTS → dùng information_schema (idempotent).

USE golden_memories;
SET @db := DATABASE();

SET @needs1 := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='refresh_tokens' AND index_name='idx_refresh_tokens_user');
SET @sql1 := IF(@needs1,
  'CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id)', 'SELECT 1');
PREPARE st FROM @sql1; EXECUTE st; DEALLOCATE PREPARE st;

SET @needs2 := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='memories' AND index_name='idx_memories_group_visibility');
SET @sql2 := IF(@needs2,
  'CREATE INDEX idx_memories_group_visibility ON memories (family_group_id, visibility_scope)', 'SELECT 1');
PREPARE st FROM @sql2; EXECUTE st; DEALLOCATE PREPARE st;
