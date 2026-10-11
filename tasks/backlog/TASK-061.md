# TASK-061

## Title

W7 — Sidebar phải: ảnh background, mặc định hiện info người dùng, nút thay ảnh đại diện

## Goal

Redesign sidebar phải web: thêm ảnh nền, mặc định hiện thẻ Profile khi mở, có nút thay ảnh đại diện 1 chạm.

## Bối cảnh / Lý do

Feedback: *"Thanh taskbar bên phải cần ảnh background. Và thanh taskbar bên phải mặc định là thông tin người dùng. Và cần tiện dụng hơn để thay ảnh đại diện"*

## Yêu cầu chi tiết

1. **Ảnh background sidebar**: gradient mờ ấm (cam/vàng) hoặc ảnh bìa mờ phía sau — không che nội dung
2. **Tab mặc định khi mở sidebar** = Profile người dùng (avatar, tên, vai trò, tên gia đình)
3. **Nút thay avatar** ngay trên card profile (icon camera nhỏ chồng lên avatar) → mở picker ảnh (upload hoặc chọn từ gallery kỷ niệm)
4. **Section "Cài đặt nhanh"** trong sidebar: toggle dark mode, cỡ chữ, thông báo

## File liên quan

- `web/src/components/RightSidebar.tsx` (hoặc file tương đương)
- `web/src/api/userService.ts` — PUT avatar endpoint đã có

## Kiểm tra

- Mở sidebar → thấy ảnh nền (không bị lỗi nếu chưa có ảnh bìa)
- Nhấn icon camera → upload ảnh → avatar cập nhật ngay (optimistic update)
- Không vỡ layout ở màn hình nhỏ (< 375px)

## Status

PLANNED · Tuần 7 · Deadline 15/10/2026
