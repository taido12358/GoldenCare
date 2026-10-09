-- Golden Memories — thêm gói 'basic' (129k/tháng), giữ 'free' là gói 0đ thật.
-- Trước migration này: 'free' = BASIC hiển thị (129k, 2GB, 3 thành viên) — sai so với EXE201.
-- Sau migration này:
--   free        = 0đ, 500MB, 1 thành viên (đúng với EXE201 FREE tier)
--   basic       = 129k, 2GB, 3 thành viên (đổi từ free cũ)
--   premium     = 179k, 10GB, 6 thành viên (không đổi)
--   family_plus = 249k, 50GB, 12 thành viên (không đổi)
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

-- 1. Mở rộng ENUM subscriptions.plan để chứa cả 'basic' (nếu chưa có)
SET @has_basic_sub := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='subscriptions' AND column_name='plan'
    AND column_type LIKE '%basic%');
SET @sql := IF(@has_basic_sub = 0,
  "ALTER TABLE subscriptions MODIFY plan ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free'",
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 2. Mở rộng ENUM families.subscription_plan
SET @has_basic_fam := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='families' AND column_name='subscription_plan'
    AND column_type LIKE '%basic%');
SET @sql := IF(@has_basic_fam = 0,
  "ALTER TABLE families MODIFY subscription_plan ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free'",
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 3. family_groups.subscription_plan nếu có cột này
SET @has_fg_col := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='family_groups' AND column_name='subscription_plan');
SET @has_basic_fg := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='family_groups' AND column_name='subscription_plan'
    AND column_type LIKE '%basic%');
SET @sql := IF(@has_fg_col > 0 AND @has_basic_fg = 0,
  "ALTER TABLE family_groups MODIFY subscription_plan ENUM('free','basic','premium','family_plus') NOT NULL DEFAULT 'free'",
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;

-- 4–6 (LỊCH SỬ, ĐÃ BỎ 2026-10-08): các câu UPDATE dữ liệu từng nằm ở đây
--   * đổi mọi subscription "free và storage_limit >= 2GB" thành 'basic' (vì lúc đó free cũ = Basic 129k trả tiền);
--   * đặt storage_limit_bytes = 500MB cho mọi gia đình còn 'free'.
-- Migration chạy lại MỖI LẦN API khởi động nên các câu này tự nâng mọi gia đình free (có mặc định cột là 2GB)
-- lên Basic miễn phí và ghi đè chỉnh tay của vận hành. Chúng đã áp dụng đúng một lần trên production khi chuyển
-- gói; không cần chạy lại. Mặc định gói free hiện nằm ở migration 047 và ở câu INSERT subscriptions trong mã.