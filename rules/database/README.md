# Database Rules

MySQL 8, utf8mb4. Nguồn thật cho schema/seed: [`../../db/README.md`](../../db/README.md), migration thật: [`../../server/migrations/`](../../server/migrations/).

## Quy tắc migration

- Migration mới phải **idempotent** — chạy lại `npm run migrate` (trong `server/`) nhiều lần không lỗi. Đặt số thứ tự tăng dần theo file hiện có trong `server/migrations/`.
- Không sửa migration đã chạy trên môi trường khác (dev/production) — thêm migration mới để thay đổi tiếp.

## Quy tắc Âm lịch (bắt buộc)

Lưu **cả hai**: `solar_date` (DATE) và `lunar_month` + `lunar_day` (TINYINT) + `is_leap_month` (BOOLEAN). Không chỉ lưu một loại — chuyển đổi Âm-Dương mỗi năm sẽ lệch nếu thiếu `is_leap_month`. Chi tiết & lý do: [ADR-0002](../../docs/decisions/ADR-0002-lunar-calendar-dual-storage.md).

## Quy tắc gia đình

- 1 user có thể thuộc nhiều `family`.
- `role` trong `family_members`: `admin` (con cháu khởi tạo) · `member` (con cháu thường) · `elder` (ông bà).
