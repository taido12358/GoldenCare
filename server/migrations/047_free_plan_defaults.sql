-- Golden Memories — gói Free đúng nghĩa (TASK-059): subscription mới mặc định 500MB, không phải 2GB.
-- Trước đây DEFAULT của subscriptions.storage_limit_bytes là 2GB (migration 015) nên gia đình mới ở gói free
-- có 2GB và bị migration 029 nâng thành Basic mỗi lần khởi động (đã gỡ ở cùng đợt). Mã tạo gia đình giờ cũng
-- ghi tường minh plan='free' + dung lượng 500MB; mặc định cột chỉ là lưới an toàn.
-- KHÔNG sửa dữ liệu hiện có (gia đình nào đã bị nâng 'basic' nhầm do lỗi trên cần được vận hành rà soát riêng).
-- Idempotent: đổi DEFAULT chỉ là thay đổi siêu dữ liệu, chạy lại không lỗi.

USE golden_memories;

ALTER TABLE subscriptions MODIFY COLUMN storage_limit_bytes BIGINT DEFAULT 524288000;