# TASK-057

## Title

Hỗ trợ video trong kỷ niệm (Cloudflare Stream hoặc R2)

## Goal

Cho phép đính video ngắn vào kỷ niệm và xem được trên mọi thiết bị, với hạn mức và quyền riêng tư rõ ràng.

## Hiện trạng

Chưa có video ở bất kỳ tầng nào (không đuôi `.mp4/.mov`, không trình phát, không chuyển mã). Phương án và so sánh: [docs/project/cloudflare-storage-plan.md](../../docs/project/cloudflare-storage-plan.md) §7.

## Scope (nếu chọn V1 — Cloudflare Stream)

Bảng `memory_videos`; tải trực tiếp lên Stream (tus) bằng URL cấp từ API; webhook trạng thái; phát bằng token ký; giới hạn độ dài và số lượng; hạn mức theo **phút** gắn vào gói; CSP thêm `*.cloudflarestream.com`; cập nhật Chính sách quyền riêng tư; giao diện ghi hình/đính video; test + kiểm thủ công iPhone/Android.

## Dependencies

TASK-056 (R2) nên xong trước; quyết định D7 (V1/V2/V3); tài khoản Stream do chủ dự án cấp.

## Acceptance Criteria

Tải, xem, xoá video đúng quyền (như ảnh); hạn mức đúng; phát được trên iPhone và Android; xoá kỷ niệm xoá cả video; không lộ video cho người ngoài gia đình.

## Effort

Khoảng 4–6 ngày công thêm.

## Status

**PLANNED — chờ quyết định của chủ dự án (2026-10-08). Chưa triển khai.**
