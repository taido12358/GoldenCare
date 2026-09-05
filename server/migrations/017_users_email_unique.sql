-- Golden Memories — thêm UNIQUE cho users.email.
-- Trước đây email KHÔNG có index/unique nào — findOrCreateUserByEmail() (server/src/routes/auth.ts)
-- làm SELECT-rồi-INSERT không atomic: 2 request xác thực email OTP đồng thời cho CÙNG 1 email MỚI
-- (double-tap, app tự động retry) cùng thấy chưa có user, cả 2 đều INSERT thành công — tạo 2 tài
-- khoản trùng email. Lần sau đăng nhập lại bằng email đó, SELECT ... WHERE email=? (không ORDER BY)
-- trả về ngẫu nhiên 1 trong 2 tài khoản — rất khó debug, dữ liệu người dùng phân tán không đoán trước.
-- UNIQUE cho phép nhiều NULL (mọi tài khoản đăng ký bằng SĐT, email=NULL) — chỉ chặn email THẬT bị
-- trùng. Dọn dữ liệu trùng hiện có TRƯỚC khi thêm constraint (giữ bản ghi cũ nhất, gộp participation
-- không cần thiết — chỉ xoá các bản ghi trùng email chưa có gia đình/dữ liệu nào để tránh mất dữ liệu
-- thật; nếu có bản ghi trùng email đã có dữ liệu thật, migration này dừng lại — cần xử lý thủ công).
-- Idempotent: chạy lại nhiều lần không lỗi (bỏ qua nếu unique index đã tồn tại).

USE golden_memories;

SET @db := DATABASE();

SET @needs := (SELECT COUNT(*)=0 FROM information_schema.statistics
  WHERE table_schema=@db AND table_name='users' AND index_name='email');
SET @sql := IF(@needs,
  'ALTER TABLE users ADD UNIQUE KEY email (email)', 'SELECT 1');
PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
