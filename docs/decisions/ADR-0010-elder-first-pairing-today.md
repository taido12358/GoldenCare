# ADR-0010: Hướng "elder-first" — ghép ông bà bằng link/QR, PWA, màn "Hôm nay"

- **Trạng thái:** Accepted (giai đoạn 1 đã code; giai đoạn 2–3 xem kế hoạch)
- **Ngày:** 2026-09-22
- **Liên quan:** [ADR-0007](ADR-0007-web-figma-redesign.md) (giao diện Figma dành cho con cháu), `Rule/05-ux-ong-ba.md`

## Bối cảnh
Người dùng cuối là ông bà 55+, rất ngại đăng nhập bằng email/OTP và cài đặt. Bài báo về HeyPaaaa (đồng bộ hai tài khoản
vợ–chồng theo thời gian thực, trợ lý AI có cảnh báo, làm theo giai đoạn) gợi ý mô hình: **con cháu thiết lập một lần,
ông bà chạm một lần, cả nhà cùng thấy**.

## Quyết định (giai đoạn 1)
1. **Tài khoản ông bà do con cháu tạo hộ** (`users.is_managed=1`, không email/SĐT) — admin gia đình gọi
   `POST /v1/families/:fid/elders`, nhận link `…/pair#t=<token>` và mã QR.
2. **Link ghép bảo mật:** token 32 byte CSPRNG, DB chỉ lưu SHA-256, dùng **một lần**, hết hạn 24 giờ, đổi bằng một câu
   `UPDATE` có điều kiện (atomic), rate limit 10/10 phút/IP. Token nằm ở **URL fragment** (không vào log nginx/Referer),
   bị xoá khỏi thanh địa chỉ ngay; ông bà phải **chạm nút** mới đổi link (công cụ xem trước link của ứng dụng chat không
   "ăn" mất link). QR sinh ngay trong trình duyệt. Có thể cấp lại link (thu hồi link cũ, tuỳ chọn đăng xuất mọi máy).
3. **Phiên dài cho tài khoản managed:** refresh token 365 ngày và giữ hạn khi xoay vòng (máy riêng của ông bà, không có
   email để đăng nhập lại). Xoá khỏi gia đình → thu hồi link + refresh token.
4. **PWA** (không thêm thư viện): manifest đủ icon 192/512/maskable, service worker viết tay chỉ cache app shell và
   `/assets/*` (có hash), **không cache API/dữ liệu sức khỏe**; trang "chưa có mạng" thân thiện; nút cài (Android) /
   hướng dẫn (iPhone). Web admin không đăng ký service worker.
5. **Màn "Hôm nay"** của ông bà là một trang phẳng, chữ ≥ 20 px, nút ≥ 56 px, một request `GET
   /v1/families/:fid/members/:uid/today` — **không** áp phong cách Figma (banner/gradient) cho vai elder (Rule/05).

## Hệ quả
- (+) Ông bà vào ứng dụng không cần email/mật khẩu; con cháu chủ động cấp lại khi mất máy.
- (−) Ai có link còn hạn đăng nhập được thành ông bà → hết hạn ngắn, dùng 1 lần, thu hồi được; cân nhắc thêm mã xác nhận.
- (−) Gói Basic giới hạn 3 thành viên: tài khoản ông bà tạo hộ cũng tính vào hạn mức.
- Giai đoạn 2 (đồng ý chia sẻ, thông báo uống/quên thuốc, Web Push, cảnh báo lâu không hoạt động) và giai đoạn 3
  (ghi âm "Kể chuyện", trợ lý FAQ có kiểm duyệt, không LLM) sẽ bổ sung vào ADR này khi triển khai.
