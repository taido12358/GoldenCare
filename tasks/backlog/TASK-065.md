# TASK-065

## Title

W7 — Onboarding guide trang chủ: tooltip tour 4 bước sau đăng nhập lần đầu

## Goal

Thêm tooltip tour 4 bước hướng dẫn người dùng mới sau khi đăng nhập lần đầu vào trang chủ web.

## Bối cảnh / Lý do

Feedback: *"Sau khi đến trang chủ phải có hướng dẫn làm gì, đăng ảnh gì. Phải có hướng dẫn tận tình"*

Deploy 15c đã có trang Chào mừng khi đăng ký. W7 thêm guide tại trang chủ sau khi đăng nhập.

## Nội dung 4 bước

1. **Trang chủ gia đình** — highlight widget "Nhiệm vụ hôm nay": *"Đây là trung tâm gia đình — xem tất cả hoạt động tại đây"*
2. **Thêm người thân** — highlight nút mở sidebar/thêm thành viên: *"Thêm ông bà hoặc người thân vào gia đình"*
3. **Ghi kỷ niệm** — highlight nút Kỷ niệm/Ảnh: *"Lưu giữ những khoảnh khắc ý nghĩa của gia đình"*
4. **Ngày đặc biệt** — highlight biểu tượng Lịch: *"Đặt nhắc nhở cho giỗ chạp, sinh nhật, ngày lễ"*

## Cơ chế kỹ thuật

- Flag `onboarding_guide_done` lưu `localStorage` (không cần DB — chỉ per-browser, nhẹ)
- Nếu flag chưa set → tự động mở tour sau 1s khi load trang chủ
- Có nút "Bỏ qua" ở bất kỳ bước nào → set flag, tắt tour
- Tour component: dùng thư viện nhỏ (driver.js hoặc tự build với overlay + tooltip) — ưu tiên tự build nếu < 2h (không thêm dep mới cho < 5KB)
- **Không áp dụng cho admin** và người dùng đã dùng ≥ 7 ngày

## Kiểm tra

- Đăng nhập lần đầu (xoá localStorage) → tour tự hiện sau 1s
- Ấn "Bỏ qua" → tour tắt, không hiện lại
- Đăng nhập lần 2 → không hiện tour
- Tour hoạt động trên mobile (overlay đúng vị trí, không bị che)

## Status

PLANNED · Tuần 7 · Deadline 19/10/2026
