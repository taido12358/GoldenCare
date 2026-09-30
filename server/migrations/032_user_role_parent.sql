-- Golden Memories — thêm vai trò 'parent' (Bố mẹ) cho users.role.
-- Bố mẹ vừa là con của ông bà vừa là bố mẹ của cháu nên không biết chọn "Con cháu" hay "Ông bà".
-- 'parent' có quyền giống 'grandchild' (mọi kiểm tra quyền trong code đều so với 'elder'), chỉ
-- khác nhãn hiển thị và cỡ chữ mặc định. Chỉ mở rộng ENUM — dữ liệu cũ không đổi.
-- Giữ nguyên NULL/NOT NULL đang có (production cho phép NULL, schema Docker là NOT NULL).
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;
SET @db := DATABASE();

SET @has_parent := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='role'
    AND column_type LIKE '%parent%');
SET @nullable := (SELECT IS_NULLABLE FROM information_schema.columns
  WHERE table_schema=@db AND table_name='users' AND column_name='role');
SET @sql := IF(@has_parent = 0,
  CONCAT("ALTER TABLE users MODIFY role ENUM('grandchild','parent','elder') ",
         IF(@nullable = 'NO', 'NOT NULL', 'NULL'), " DEFAULT 'grandchild'"),
  'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
