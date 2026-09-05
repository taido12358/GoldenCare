-- Golden Memories — vá bảo mật & hiệu năng (review 2026-08-22):
--   1. upload_tokens.created_by  — đối chiếu người tạo presigned URL với người PUT file thật
--      (route PUT /v1/upload/:filename trước đây không xác thực gì, xem BE-5).
--   2. UNIQUE(family_id, name) trên event_categories — chặn race condition tạo trùng danh mục
--      mặc định khi 2 request đồng thời (double-tap/2 tab), xem BE-12.
--   3. Index cho medications/medication_logs — trước đây thiếu, cron 30 phút/lần + hầu hết API
--      /health/medications/* phải full scan khi dữ liệu tăng, xem mục Performance.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

SET @db := DATABASE();

-- 1. upload_tokens.created_by
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.columns
  WHERE table_schema=@db AND table_name='upload_tokens' AND column_name='created_by');
SET @sql := IF(@needs,
  'ALTER TABLE upload_tokens ADD COLUMN created_by VARCHAR(36) NULL', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 2. UNIQUE(family_id, name) trên event_categories — trước khi thêm, dọn trùng lặp cũ (nếu có) để
-- ALTER không lỗi: giữ bản ghi cũ nhất (created_at nhỏ nhất) cho mỗi (family_id, name), gộp
-- calendar_events.category_id đang trỏ vào bản trùng bị xoá sang bản được giữ lại.
-- LƯU Ý: PREPARE chỉ nhận ĐÚNG 1 câu lệnh — bản trước gộp 5 câu (CREATE/UPDATE/DELETE/DROP/ALTER)
-- vào chung 1 chuỗi PREPARE nên luôn lỗi cú pháp khi @needs=1 (chưa từng chạy thành công ở môi
-- trường nào — phát hiện khi chạy migrate() thật lần đầu qua Claude in Chrome). Tách thành 5 khối
-- PREPARE/EXECUTE riêng, cùng chung điều kiện @needs.
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.table_constraints
  WHERE table_schema=@db AND table_name='event_categories' AND constraint_name='uq_category_family_name');

SET @sql := IF(@needs, '
  CREATE TEMPORARY TABLE IF NOT EXISTS _dup_categories AS
    SELECT ec.id AS dup_id,
           (SELECT MIN(ec2.id) FROM event_categories ec2
            WHERE ec2.family_id=ec.family_id AND ec2.name=ec.name) AS keep_id
    FROM event_categories ec', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @sql := IF(@needs, '
  UPDATE calendar_events e
    INNER JOIN _dup_categories d ON e.category_id = d.dup_id
    SET e.category_id = d.keep_id
    WHERE d.dup_id <> d.keep_id', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @sql := IF(@needs, '
  DELETE ec FROM event_categories ec
    INNER JOIN _dup_categories d ON ec.id = d.dup_id
    WHERE d.dup_id <> d.keep_id', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @sql := IF(@needs, 'DROP TEMPORARY TABLE IF EXISTS _dup_categories', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

SET @sql := IF(@needs,
  'ALTER TABLE event_categories ADD CONSTRAINT uq_category_family_name UNIQUE (family_id, name)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 3a. medications(user_id, is_active, start_date, end_date) — dùng bởi ensureLogsForUser/AllUsers
-- (cron mỗi 30 phút) và GET /health/medications.
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='medications' AND index_name='idx_medications_user_active');
SET @sql := IF(@needs,
  'CREATE INDEX idx_medications_user_active ON medications (user_id, is_active, start_date, end_date)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 3b. medication_logs(user_id, log_date) — dùng bởi hầu hết API /health/medications/*.
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='medication_logs' AND index_name='idx_medlogs_user_date');
SET @sql := IF(@needs,
  'CREATE INDEX idx_medlogs_user_date ON medication_logs (user_id, log_date)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 3c. family_members(user_id) — trước đây chỉ có UNIQUE(family_id, user_id); các kiểm tra quyền mới
-- thêm (requireFamilyMember, sameFamily ở health.ts/prescription.ts) tra theo user_id độc lập với
-- family_id nên cần index riêng trên user_id để không full-scan khi số gia đình/thành viên tăng.
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='family_members' AND index_name='idx_family_members_user');
SET @sql := IF(@needs,
  'CREATE INDEX idx_family_members_user ON family_members (user_id)',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
