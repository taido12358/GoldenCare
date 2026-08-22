# Backend Logging

- Không dùng `console.log` trong code chạy production.
- Phía app di động đã có `src/utils/logger.ts` (no-op ở production) — dùng làm mẫu; backend nên có wrapper tương đương nếu chưa có, kiểm tra `server/src/utils/` trước khi thêm.
- Ngoại lệ **có chủ đích**: chế độ dev in OTP/magic-link ra terminal (`SMS_PROVIDER=console`, `EMAIL_PROVIDER=console`) — đây là tính năng dev, không phải log cần dọn.
