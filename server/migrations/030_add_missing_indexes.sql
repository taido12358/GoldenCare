-- Golden Memories — index cho transactions.gateway_tx_id (review 2026-09-30).
-- Webhook PayOS tra giao dịch bằng WHERE gateway_tx_id=? — trước đây full-scan bảng transactions.
-- (Các index khác đề xuất trong review đã có sẵn: memory_reactions có PK (memory_id,user_id),
--  notifications có (user_id,created_at)/(user_id,is_read), memories.created_by có index của FK.)
-- MySQL 8.0 không hỗ trợ CREATE INDEX IF NOT EXISTS → dùng information_schema như các migration khác.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='transactions' AND index_name='idx_tx_gateway_id');
SET @sql := IF(@needs,
  'CREATE INDEX idx_tx_gateway_id ON transactions (gateway_tx_id)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
