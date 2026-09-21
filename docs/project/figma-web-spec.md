# Đặc tả thiết kế Figma — Web (số đo đã trích)

Nguồn: file Figma `GoldenMemories-Web` (`KkoGGoXYq7HKpiYCTr0fMh`), Page 1, khung desktop 1440×1024 / 1440×1200. Trích bằng "Copy as SVG" của frame + panel Design. Xem [ADR-0007](../decisions/ADR-0007-web-figma-redesign.md).

## Token

| Nhóm | Giá trị |
|---|---|
| Cam thương hiệu | `#E25C31` |
| Hồng đào (panel phải, tile icon, track) | `#F9DED6` (= cam 20% trên trắng) |
| Viền / đường kẻ | `#EBD8CB`, `#F4C4B5` |
| Nền vùng nội dung | `#F3F3F3` |
| Chữ | đen `#000`; chữ trên sidebar (không active) `#EBD8CB` |
| Badge sắp tới | nền `#FEF3C7`, chữ `#B45309` |
| Badge gấp | nền `#FFDAD6`, chữ `#BA1A1A` |
| Gradient banner | trái → phải: `#E25C31` (α 1) → `#E25C31` (α 0.2) |
| Bóng thẻ | `0 12px 36.7px -18px rgba(0,0,0,.25)` (feOffset y12, blur σ18.35, erode 18) |
| Bóng banner | `0 12px 20.2px -6px rgba(0,0,0,.25)` (σ10.1, erode 6) |
| Font | Montserrat Alternates SemiBold; tiêu đề banner 38 px, letter-spacing −6% |
| Bo góc | thẻ 23 · tile icon 10 · avatar tile 15 · nút 16 · thanh tiến độ 4 · checkbox 2 |

## Frame "Trang chủ" (node `78:106`, 1440×1200) — số đo

- Sidebar cam 0→180 (w180). Nội dung 180→1124 (w944, padding 44). Panel phải 1124→1440 (w316).
- Mục nav: pill trắng active x18→180; icon x44; chữ x80; bước 78 px (y 241/313/391/468/546/620).
- Thanh đầu: tiêu đề cam y47 (26 px); ô tìm 49×49 tại (1031,35), bo 8, cam 20%.
- Banner (224,116) 856×183; chữ x261; "CHÀO NGÀY MỚI" y147; tiêu đề y192; dòng phụ y247.
- Thẻ giọng nói (224,325) 856×114; tile icon 50×50 (260,357); tiêu đề x338 y361; nút phát 39×39 (1001,362).
- Thao tác nhanh: tiêu đề y470; 4 ô y512 cao 146 rộng 203, x 224/442/660/878 (khoảng cách 15); tile icon 56×56, nhãn y615.
- Kỷ niệm mới nhất: (224,672) 856×119; ảnh 63×60 (bo 8.5, viền cam) tại (253,701).
- Panel phải: đăng xuất (1155,51); chuông (1392,50); avatar 130×130 tại (1217,126); tên y281; vai trò y323; thống kê y384/y418; "Thành tích" y488; thanh 8 px tại y587/691/795 (bước 104); "Nhiệm vụ" y868; checkbox 21×21 tại (1390,915).

Ghi chú: nhãn thứ hai "Thao tác nhanh" của Figma là lỗi trùng tên → app dùng "Sự kiện sắp tới".

## Bộ frame trong file (node id đã biết)

Đăng ký `70:12` · Trang chủ `78:106` · Chi tiết kỷ niệm `83:727` · Chi tiết sự kiện `84:1851`/`85:64`/`86:6`/`88:444`/`89:668` · Chính sách `92:1695` · Thanh toán `99:40`/`108:721` · Lịch sử giao dịch `104:2` · Bước chân `108:1241`/`108:1522`/`110:1834`/`112:2705`/`112:2942` · Tham gia gia đình `116:3478` · Tạo nhóm `117:64` · Thiết lập hồ sơ `117:126` · OTP email `114:3338` · OTP SĐT · Thành viên gia đình · Hồ sơ cá nhân.

## Trạng thái áp dụng

| Màn | Trạng thái |
|---|---|
| Token, font, icon, khung 3 cột | ✅ |
| Trang chủ | ✅ (đã đối chiếu số đo, lệch ≤3 px) |
| Các màn Figma còn lại | ⬜ chưa làm giống y hệt (đang hưởng token/font/icon mới) |
| Các trang không có trong Figma | ⬜ chưa suy diễn lại |
