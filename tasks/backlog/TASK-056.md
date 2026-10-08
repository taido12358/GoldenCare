# TASK-056

## Title

Lưu trữ ảnh / ghi âm trên Cloudflare R2 (tầng `storage`, tải thẳng lên R2, di chuyển dữ liệu cũ)

## Goal

Ảnh, ghi âm, avatar, ảnh thuốc được lưu bền ngoài VPS, hạn mức dung lượng dựa trên kích thước thật, VPS không phải phục vụ ảnh; URL cũ vẫn dùng được trong suốt quá trình.

## Hiện trạng

`STORAGE_PROVIDER` chưa được code nào đọc; mọi file ghi vào `uploads/` trên VPS. Chi tiết: [docs/project/cloudflare-storage-plan.md](../../docs/project/cloudflare-storage-plan.md) §1.

## Scope (khi được duyệt — theo giai đoạn)

0. Chủ dự án tạo bucket + token + tên miền `media.…` + CORS; (tuỳ chọn) bật sao lưu `rclone` sang R2.
1. `server/src/services/storage.ts` (local + r2), gom các chỗ dùng `fs`; test với S3 giả + MinIO tạm.
2. Bật R2 cho file mới; `/static` đọc kép.
3. Script `migrateMediaToR2.ts` (chạy khô mặc định) + viết lại URL có sao lưu.
4. Đóng đường cũ, truy cập riêng tư.

## Dependencies

Chốt quyết định D1–D9 trong kế hoạch; tài khoản/token Cloudflare do chủ dự án cấp; đồng ý thêm dependency `@aws-sdk/client-s3`.

## Acceptance Criteria

- Tải ảnh/ghi âm mới đi thẳng lên R2; kích thước ghi vào hạn mức là kích thước thật.
- URL cũ trong DB và thông báo vẫn mở được trước, trong và sau di chuyển.
- Sao chép đối chiếu đủ số lượng/kích thước/checksum mẫu; `STORAGE_PROVIDER=local` quay lại được ngay.
- `tsc`, `npm test`, kiểm thử MySQL/MinIO và trình duyệt ba vai trò xanh; cập nhật báo cáo `outcome2`.

## Effort

Khoảng 6–9 ngày công (không tính chờ quyết định).

## Status

**PLANNED — chờ quyết định của chủ dự án (2026-10-08). Chưa triển khai.**
