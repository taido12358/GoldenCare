# TASK-067

## Title

W8 — Batch photo upload + auto-group theo ngày

## Goal

Cho phép chọn nhiều ảnh cùng lúc khi upload; tự động gợi ý gom ảnh cùng ngày thành 1 kỷ niệm chung.

## Bối cảnh / Lý do

Hiện chỉ upload được từng ảnh một — ma sát lớn với người dùng muốn chia sẻ album chụp trong ngày. Feedback: *"Vì web quá nhiều thao tác"*.

## Yêu cầu chi tiết

### A. Chọn nhiều ảnh cùng lúc
- `<input type="file" multiple accept="image/*">` — native multi-select
- Preview grid thumbnail trước khi upload (hiện tên file + kích thước)
- Giới hạn: tối đa 20 ảnh / batch, tối đa 10MB / ảnh (báo lỗi rõ ràng nếu vượt)

### B. Progress bar batch upload
- Upload tuần tự (không song song để tránh overload server)
- Progress: "Đang upload 3/10 ảnh..." với thanh tiến độ
- Nếu 1 ảnh lỗi → báo lỗi ảnh đó, tiếp tục ảnh tiếp theo (không huỷ cả batch)

### C. Auto-group gợi ý
- Sau khi upload xong: nếu ≥ 3 ảnh cùng ngày → hiện gợi ý: *"Bạn có 5 ảnh ngày [dd/mm] — Tạo kỷ niệm chung?"*
- Người dùng chọn "Tạo" → tạo kỷ niệm mới với tất cả ảnh đó, ngày = ngày chụp
- Hoặc "Bỏ qua" → ảnh vẫn được lưu, chỉ không gom
- Đọc ngày từ EXIF nếu có (`Date Taken`), fallback ngày upload

## Kiểm tra

- Chọn 10 ảnh → upload thành công, thấy progress
- Chọn ảnh > 10MB → thông báo lỗi rõ trước khi upload
- Mất kết nối giữa chừng → ảnh đã upload giữ nguyên, báo lỗi ảnh còn lại
- Gợi ý auto-group hiện sau khi upload xong (không block UI)

## Status

PLANNED · Tuần 8 · Deadline 25/10/2026
