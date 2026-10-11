# TASK-064

## Title

W7 — Tích hợp kỷ niệm vào lịch, thay trang Timeline bằng trang Ảnh

## Goal

Bỏ trang kỷ niệm dạng timeline riêng; tích hợp kỷ niệm vào lịch (hiện thumbnail trên ngày), thêm trang Ảnh dạng gallery.

## Bối cảnh / Lý do

Feedback: *"Phần kỷ niệm: Bỏ hẳn - tích hợp chung vào phần lịch sẽ hiện trên lịch luôn. Thay bằng những danh sách ảnh từ phần lịch"*

## Yêu cầu chi tiết

### A. Kỷ niệm hiện trên lịch
- Kỷ niệm có ngày → hiện thumbnail ảnh đầu tiên (nếu có) trên ô ngày trong giao diện Tháng
- Nhấn vào ô ngày có kỷ niệm → mở bottom sheet: danh sách kỷ niệm trong ngày đó
- **Không xoá bảng `memories` trong DB** — chỉ thay đổi navigation và display
- Nếu kỷ niệm chưa có `calendar_event_id` → vẫn hiện theo `memory.date`

### B. Điều hướng chính
- Xoá tab/mục "Kỷ niệm" khỏi navigation chính
- Thêm tab "Ảnh" vào navigation chính → `/photos`
- Route `/timeline` (hoặc tương đương) → redirect sang `/calendar`

### C. Trang Ảnh mới (`/photos`)
- Gallery grid (3 cột mobile, 4 cột desktop) — tất cả ảnh từ kỷ niệm + album gia đình
- Filter: theo tháng/năm (dropdown), theo sự kiện (nếu có)
- Nhấn ảnh → lightbox xem full + thông tin kỷ niệm liên quan

## Kiểm tra

- Kỷ niệm cũ không mất — vẫn accessible qua trang Ảnh hoặc lịch
- Navigation chính: không còn "Kỷ niệm", có "Ảnh"
- Trang Ảnh load < 3s với 50 ảnh (phân trang hoặc virtual scroll nếu cần)

## Status

PLANNED · Tuần 7 · Deadline 18/10/2026
