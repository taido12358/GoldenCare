# ADR-0007: Web đổi nhận diện theo thiết kế Figma "GoldenMemories-Web"

Date: 2026-09-21
Status: Accepted (thay thế phần palette/nền gỗ của web trong [ADR-0005](ADR-0005-unified-warm-brand-identity.md))

## Context

Bản web dùng nhận diện "Ấm Gia Đình" (cam đào `#C2410C`, vàng đồng, sage, nền/khung vân gỗ, font Be Vietnam Pro + Baloo 2, bộ icon tự vẽ và nhiều emoji làm icon). Người dùng yêu cầu code lại giao diện web để **giống y hệt** file Figma `GoldenMemories-Web` (fileKey `KkoGGoXYq7HKpiYCTr0fMh`, ~27 frame desktop 1440×1024/1200).

## Decision

Áp dụng thiết kế Figma cho web, trích thông số trực tiếp từ file (Copy as SVG + panel Design):

- **Màu**: cam `#E25C31`; hồng đào `#F9DED6` (= cam 20% trên trắng); viền `#EBD8CB`, `#F4C4B5`; nền trang `#F3F3F3`; chữ đen; badge vàng `#FEF3C7`/`#B45309` và đỏ `#FFDAD6`/`#BA1A1A`. Gradient banner: cam đặc → cam 20% (trái → phải).
- **Font**: Montserrat Alternates (SemiBold cho tiêu đề, letter-spacing −6% ở tiêu đề lớn), qua `@fontsource/montserrat-alternates` (subset latin + vietnamese) — thay be-vietnam-pro và baloo-2.
- **Khung**: sidebar cam 180 px · nội dung giữa (padding 44 px, cột 944 px) · panel phải hồng đào 316 px (từ breakpoint `xl`).
- **Hình khối**: thẻ trắng bo 23 px; tile icon 56×56 bo 10 px; avatar 130×130 bo 15 px; nút bo 16 px. Bóng thẻ `0 12px 36.7px -18px rgba(0,0,0,.25)`; bóng banner `0 12px 20.2px -6px rgba(0,0,0,.25)`.
- **Icon**: Phosphor Icons (MIT) — khớp tên layer icon trong Figma (Lightbulb, DeviceMobileCamera, CaretDoubleUp, Check…) — nhúng cục bộ `web/src/components/iconData.ts`, không thêm dependency. Emoji chỉ còn ở NỘI DUNG do người dùng chọn.
- **Bỏ hoàn toàn** hệ thống nền/khung gỗ.
- Token vẫn tập trung ở `web/src/config/theme.ts` (+ biến CSS dark mode trong `styles/index.css`); không hardcode hex ở component.

App di động **không đổi** (ADR-0005: mỗi bên giữ token riêng).

## Alternatives Considered

- Chỉ đổi màu, giữ layout cũ — không đạt yêu cầu "giống y hệt".
- Dùng thư viện icon npm (`@phosphor-icons/react`) — thêm dependency; chọn nhúng SVG cục bộ.

## Consequences

- Toàn bộ web đổi diện mạo; các trang không có trong Figma (Lịch, Lời chúc, Sức khỏe, Thuốc, BMI, Cài đặt, Thông báo, Ông bà…) được suy diễn theo cùng design system và cần duyệt trực quan từng trang.
- Cam `#E25C31` trên nền trắng có tương phản ~3.9:1 (dưới AA 4.5:1 cho chữ nhỏ) — đây là màu của Figma; chữ nhỏ cần theo dõi khả năng đọc, đặc biệt giao diện Ông bà (Rule 05: nút lớn, chữ lớn).
- Figma có vài điểm cần lưu ý: màn Đăng ký dùng SĐT + mật khẩu và nút Facebook/Apple (hệ thống thật chỉ có Email OTP + Google) — giữ phương thức hiện có, chỉ áp giao diện; tiêu đề thứ hai ở Trang chủ ghi trùng "Thao tác nhanh" (đúng phải là "Sự kiện sắp tới").
