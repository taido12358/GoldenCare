-- Golden Memories — (LỊCH SỬ) đồng bộ dung lượng gói Free với giá cũ (commit "up goi" 2026-07-10: Free 2GB).
--
-- ĐÃ VÔ HIỆU HOÁ (2026-10-08): file này từng đặt DEFAULT storage_limit_bytes = 2GB và nâng mọi gia đình free
-- đang ở 1GB lên 2GB. Vì migration chạy lại MỖI LẦN API khởi động, mặc định 2GB khiến mọi subscription free mới
-- có đúng 2GB, rồi migration 029 (bước 4) lại coi "free + >= 2GB" là Basic đã trả tiền và nâng thẳng lên
-- 'basic' — nghĩa là MỌI GIA ĐÌNH FREE tự thành Basic (3 thành viên, 2GB) sau lần deploy kế tiếp.
-- Gói Free hiện hành là 500MB / 1 thành viên (migration 029 + 047). Dữ liệu cũ đã được áp dụng một lần
-- trên production nên không cần chạy lại.

USE golden_memories;