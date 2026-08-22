# Business Requirements — Golden Memories

Các business rule **bắt buộc** — nguồn chính thức, không lặp lại ở nơi khác.

## Âm lịch

- Lưu **cả hai**: `solar_date` (DATE) và `lunar_month` + `lunar_day` (TINYINT) + `is_leap_month` (BOOLEAN). Không chỉ lưu một loại — chuyển đổi Âm-Dương mỗi năm sẽ lệch nếu thiếu `is_leap_month`.
- Cron job chạy lúc **23:00 hàng đêm** để tính ngày Dương lịch tương ứng cho năm hiện tại và gửi nhắc.
- Quyết định kỹ thuật: [ADR-0002](../decisions/ADR-0002-lunar-calendar-dual-storage.md).

## Nhóm gia đình

- 1 user có thể thuộc nhiều nhóm gia đình.
- `role` trong `family_members`: `admin` (con cháu khởi tạo), `member` (con cháu thường), `elder` (ông bà).
- Chỉ `admin` và `member` mới thấy giao diện đầy đủ. `elder` thấy giao diện tối giản.

## Lưu trữ ảnh

- Nén ảnh **trước khi upload**: thumbnail 200px (cho list/widget) + full 1080px (cho xem chi tiết).
- Giới hạn kích thước: Free = 1GB/gia đình, Premium = 10GB, Family+ = 50GB.
- Khi downgrade: ảnh cũ **không bị xoá**, chỉ khoá upload mới khi đầy.

## Widget màn hình chính

- Widget chỉ cập nhật khi nhận push notification từ server — không poll định kỳ (tốn pin).
- Sử dụng WorkManager (Android) / BGTaskScheduler (iOS) cho background refresh.

## Thanh toán

- Chỉ **Con cháu** mới thấy màn hình thanh toán — Ông bà không bao giờ thấy thông báo dung lượng hay gói cước.
- Khi hết hạn: downgrade về Free ngay, không có grace period.

## UX cho Ông bà

Luật đầy đủ (bắt buộc): [`../../Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md).
