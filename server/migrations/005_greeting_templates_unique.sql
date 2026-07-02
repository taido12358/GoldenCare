-- Golden Memories — dọn dữ liệu trùng + thêm ràng buộc UNIQUE cho greeting_templates.
-- `seeds/001_data.sql` dùng INSERT IGNORE để idempotent, nhưng bảng này trước đó
-- không có UNIQUE KEY nên chạy `npm run seed` nhiều lần sẽ nhân đôi mẫu lời chúc.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

-- 1. Xoá các dòng trùng (giữ lại id nhỏ nhất mỗi nhóm occasion+style+content)
DELETE t1 FROM greeting_templates t1
INNER JOIN greeting_templates t2
  ON t1.occasion = t2.occasion AND t1.style = t2.style AND t1.content = t2.content
  AND t1.id > t2.id;

-- 2. Thêm UNIQUE KEY để INSERT IGNORE hoạt động đúng nghĩa
SET @db := DATABASE();
SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='greeting_templates' AND index_name='uniq_template');
SET @sql := IF(@needs,
  'ALTER TABLE greeting_templates ADD UNIQUE KEY uniq_template (occasion, style, content(255))',
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
