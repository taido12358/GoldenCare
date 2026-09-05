-- Golden Memories — đồng bộ dung lượng gói Free mặc định với giá mới (commit "up goi"
-- 2026-07-10 đã đổi web/src/config/constants.ts sang Free 2GB nhưng server vẫn tạo subscription
-- mới với default cũ 1GB, và các gia đình free hiện có vẫn bị khoá ở 1GB — xem
-- server/src/routes/subscription.ts (PLAN_META) đã đồng bộ giá/dung lượng cùng đợt sửa này.
-- Idempotent: chạy lại nhiều lần không lỗi.

USE golden_memories;

ALTER TABLE subscriptions MODIFY COLUMN storage_limit_bytes BIGINT DEFAULT 2147483648;

-- Chỉ nâng các gia đình đang ở đúng mức mặc định cũ (1GB) của gói free — không đụng tới gia đình
-- đã upgrade/downgrade thủ công hoặc có storage_limit_bytes khác do lý do khác.
UPDATE subscriptions
SET storage_limit_bytes = 2147483648
WHERE plan = 'free' AND storage_limit_bytes = 1073741824;
