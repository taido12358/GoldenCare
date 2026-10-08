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

## Kỷ niệm — quyền thao tác (TASK-053/054/055)

| Hành động | Ai được |
|---|---|
| Tạo kỷ niệm, thêm ảnh, ghi âm "Kể chuyện" | mọi thành viên gia đình (kể cả ông bà) |
| Sửa tiêu đề/mô tả | người tạo **hoặc** quản trị gia đình |
| **Xoá kỷ niệm** (vĩnh viễn) | người tạo **hoặc** quản trị gia đình; quản trị xoá của người khác → người tạo được báo. Giao diện **không hiện nút xoá cho ông bà** |
| **Xoá ảnh** (vĩnh viễn) | người tải ảnh, người tạo kỷ niệm **hoặc** quản trị gia đình; không hiện cho ông bà |
| Thả cảm xúc | cả Con cháu/Bố mẹ và ông bà |
| **Bình luận** | chỉ Con cháu/Bố mẹ. "Là ông bà" = vai trò tài khoản `elder` **hoặc** vai trò gia đình `elder` (giao diện và server dùng chung quy tắc); ông bà đọc được bình luận nhưng không có ô viết |
| Xoá bình luận | người viết **hoặc** quản trị gia đình (kiểm duyệt) |

Quy tắc của giao diện nằm ở một nơi: `web/src/utils/memoryPermissions.ts` (có test khớp server).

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

## Cây dòng họ / phả hệ

Quyết định: [ADR-0016](../decisions/ADR-0016-cay-gia-pha.md). Kế hoạch & số đo: [family-tree-plan.md](family-tree-plan.md). Quyền & riêng tư: [family-tree-permissions.md](family-tree-permissions.md). Xưng hô: [kinship-rules.md](kinship-rules.md). Triển khai/đường lui: [family-tree-rollout.md](family-tree-rollout.md).

- **Phạm vi**: mỗi dòng họ (`family_groups`) có MỘT cây. Người trên cây (`persons`) KHÁC tài khoản (`users`): có thể đã mất hoặc chưa có tài khoản; nối với tài khoản qua "nhận nút" (có duyệt). `persons.family_id` là **nhánh** (gia đình nhỏ) — chỉ là nhãn, không phải thêm một cây.
- **Quan hệ**: cha mẹ–con (`biological` / `adopted` / `step`) và vợ/chồng (nhiều đời vợ/chồng, có ngày bắt đầu/kết thúc/lý do). Chặn vòng lặp tổ tiên, tự làm cha mẹ của mình, quá 2 cha mẹ ruột; các trường hợp đáng ngờ (chênh tuổi bất thường, hôn nhân gần huyết thống…) yêu cầu xác nhận. Ngày khuyết (chỉ năm / năm-tháng / không rõ) và âm lịch được lưu — không bịa ngày.
- **Quyền**: xem = mọi thành viên dòng họ; sửa = quản trị dòng họ + quản trị nhánh (quan hệ cha mẹ–con theo nhánh của người CON, vợ/chồng theo nhánh của MỘT trong hai người); chính chủ chỉ sửa tiểu sử + ảnh của mình. **Người đang sống bị che** với người không đủ quyền (chỉ năm sinh; ẩn âm lịch/tiểu sử/nơi an táng/biệt danh). Admin hệ thống không có đường đọc cây.
- **Liên kết Lịch/Kỷ niệm**: giỗ (âm lịch, hằng năm) và sinh nhật (chỉ khi biết đủ ngày sinh, và không đặt "chỉ quản trị thấy chi tiết") tự sinh vào Lịch, không đụng sự kiện người dùng tự tạo; kỷ niệm gắn được tới 20 người cùng dòng họ.
- **Nhập/xuất**: nhập bảng dán và GEDCOM 5.5.1 (một giao dịch, xem trước, gộp thay vì nhân đôi, chạy lại không nhân đôi); xuất GEDCOM (quản trị dòng họ) và bản in sách/sơ đồ (mọi thành viên, đã che).
- **Bật/tắt**: `FAMILY_TREE_ENABLED` (=1 tất cả, =0 tắt hẳn/khẩn cấp) và `FAMILY_TREE_GROUP_ALLOWLIST` (beta theo dòng họ). Mặc định production = tắt; tắt không mất dữ liệu.
- **Giới hạn**: `/tree` trả tối đa 500 nút mỗi lần (`truncated`, mở rộng từng nhánh / chế độ tập trung); ghi tối đa 300 lần/10 phút/người/dòng họ; nhập ≤ 5000 người / 5 MB; hồ sơ đã xoá mềm giữ nguyên cho tới khi có quyết định về thời hạn lưu.
