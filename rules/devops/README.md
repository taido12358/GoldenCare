# DevOps Rules

## Git

- **Không commit thẳng vào `master`** — tạo branch theo tính năng: `feat/timeline`, `feat/widget`...
- Message commit rõ ràng, mô tả thay đổi thật (xem quy ước gần đây trong `git log`, ví dụ prefix theo file/route bị sửa).

## CI/CD

Trạng thái: PLANNED — chưa có pipeline CI/CD tự động. Kiểm tra trước khi merge hiện làm thủ công: `npx tsc --noEmit` (từng module) + test liên quan.

## Release

Xem [`../../docs/workflow/release.md`](../../docs/workflow/release.md).

## Rollback

Trạng thái: PLANNED — deploy VPS dùng Docker (hoặc PM2), rollback hiện làm thủ công (`git checkout` version trước + rebuild). Chưa có quy trình rollback tự động được ghi nhận.
