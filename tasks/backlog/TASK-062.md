# TASK-062

## Title

W7 — Header các trang: nút chọn ảnh nền per-page

## Goal

Cho phép người dùng chọn ảnh nền cho header từng trang (trang chủ, kỷ niệm, sức khỏe...) từ ảnh kỷ niệm gia đình hoặc ảnh mặc định.

## Bối cảnh / Lý do

Feedback: *"Header của các trang sẽ thay ảnh của user - sẽ có nút ở trang chủ có lựa chọn thay đổi ảnh của các header các trang thay đổi theo ảnh kỉ niệm / và lựa chọn ảnh mặc định của web"*

Deploy 15c (2026-10-10) đã thêm header ảnh bìa theo người dùng ở trang chủ, nhưng chưa có nút chọn thủ công.

## Yêu cầu chi tiết

1. **Nút ⚙ nhỏ** (edit icon) ở góc phải header trang chủ → mở modal chọn ảnh bìa
2. **3 nguồn ảnh**: ảnh kỷ niệm trong gia đình / ảnh mặc định của web (6–8 ảnh preset) / upload ảnh mới
3. **Lưu preference** `header_background_url` vào DB per user (migration `048_user_header_theme` đã có)
4. Áp dụng cho: trang chủ, trang kỷ niệm/ảnh, trang lịch — mỗi trang có thể chọn riêng

## File liên quan

- `web/src/pages/HomePage.tsx` (hoặc tương đương) — thêm nút + modal
- `server/src/routes/users.ts` — PUT `/users/header-theme` (kiểm tra đã có chưa)
- Migration `048_user_header_theme.sql` — kiểm tra cột `header_background_url`

## Kiểm tra

- Header trang chủ hiện ảnh đã chọn, không bị fallback blank nếu URL hỏng
- Chọn ảnh từ kỷ niệm → thumbnail load đúng
- Persistence: reload trang vẫn giữ ảnh đã chọn

## Status

PLANNED · Tuần 7 · Deadline 16/10/2026
