# Business Requirements — Golden Memories

Các business rule **bắt buộc** — nguồn chính thức, không lặp lại ở nơi khác.

## Âm lịch

- Lưu **cả hai**: `solar_date` (DATE) và `lunar_month` + `lunar_day` (TINYINT) + `is_leap_month` (BOOLEAN). Không chỉ lưu một loại — chuyển đổi Âm-Dương mỗi năm sẽ lệch nếu thiếu `is_leap_month`.
- Cron job chạy lúc **23:00 hàng đêm** để tính ngày Dương lịch tương ứng cho năm hiện tại và gửi nhắc.
- Quyết định kỹ thuật: [ADR-0002](../decisions/ADR-0002-lunar-calendar-dual-storage.md).

## Nhóm gia đình

Mô hình **2 cấp** (từ TASK-013/014, xem [ADR-0011](../decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md)): 1 **dòng họ** (`family_groups`) chứa nhiều **gia đình nhỏ** (`families`, mỗi nhánh vẫn giữ đúng khái niệm cũ).

- 1 user có thể thuộc nhiều `families` (nhiều gia đình nhỏ, kể cả ở 2 dòng họ khác nhau — vd qua hôn nhân).
- Role tách theo phạm vi, **không** gộp chung 1 cột:
  - Cấp gia đình nhỏ (`family_members.role`, không đổi): `admin` (con cháu khởi tạo), `member` (con cháu thường), `elder` (ông bà).
  - Cấp dòng họ (`group_members.role`, mới): `group_admin` (trưởng họ), `group_elder` (ông/bà tổ — gốc cả dòng họ), `group_member`. Không bắt buộc có row — chưa từng được gán thì coi như chỉ có quyền xem (không có quyền quản trị dòng họ), không suy ra role mặc định.
- Chỉ `admin`/`member` (bất kỳ cấp nào) mới thấy giao diện đầy đủ. `elder` (dù cấp dòng họ hay gia đình nhỏ) thấy giao diện tối giản — xem [UX cho Ông bà](#ux-cho-ông-bà).
- **Visibility scope nội dung** (`memories`/`calendar_events.visibility_scope`): `family` (mặc định, chỉ nhánh tạo ra xem được) hoặc `group` (cả dòng họ xem được — giỗ tổ, họp mặt). User thấy nội dung `family` của mọi `families` mình là thành viên, cộng nội dung `group` của mọi `family_groups` mà các `families` đó thuộc về — không suy quyền chỉ vì 2 `families` có chung 1 user.
- Rời 1 gia đình nhỏ (`family_members.status`) không xoá lịch sử — set `status='left'` + `left_at`.
- Billing đặt ở cấp `family_groups` (1 dòng họ mua 1 gói, các nhánh dùng chung quota).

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
