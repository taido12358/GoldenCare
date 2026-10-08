# Golden Memories — Danh sách chức năng hiện có

> Cập nhật: 2026-07-02. Tài liệu liệt kê các chức năng **đã code** trong dự án, theo từng nền tảng.
> Ký hiệu trạng thái: ✅ hoạt động · ⚙️ dev/mock (bật thật bằng `.env`) · 🧩 cần native module/thiết bị.

---

## 0. Tổng quan

**Golden Memories** là ứng dụng FamilyTech kết nối gia đình nhiều thế hệ tại Việt Nam.

**Hai vai người dùng:**
- **Con cháu** (`grandchild`) — thiết lập, đăng nội dung, chi trả; giao diện đầy đủ.
- **Ông bà** (`elder`) — người dùng 55+; giao diện tối giản, chữ to, 1 chạm.

**Bốn nền tảng trong monorepo:**
| Thư mục | Vai trò | Công nghệ |
|---|---|---|
| `src/` | App di động | React Native 0.76 + TypeScript + React Navigation 6 + Zustand + MMKV |
| `web/` | Web app | React 18 + Vite + Tailwind + React Router + Zustand |
| `server/` | Backend API | Express + TypeScript + MySQL (mysql2) |
| `supertonic/` | Server TTS (nhắc giọng nói) | Node + Supertonic (ONNX Runtime) |

---

## 1. Xác thực & Tài khoản

- ✅ Đăng nhập bằng **số điện thoại + OTP** (luồng: nhập SĐT → nhập OTP → hoàn tất hồ sơ).
- ⚙️ Gửi OTP qua SMS (ESMS.vn/Twilio); dev dùng `console` → **OTP in ra terminal server**.
- ⚙️ **Đăng nhập Google** (web) — song song SĐT+OTP, không thay thế. Dùng Google Identity Services (ID token), tự tạo tài khoản mới hoặc liên kết vào tài khoản có sẵn cùng email. Cần điền `GOOGLE_CLIENT_ID` (server) + `VITE_GOOGLE_CLIENT_ID` (web) từ Google Cloud Console — nút tự ẩn nếu chưa cấu hình.
- ⚙️ **Đăng nhập OTP qua email** (web) — song song SĐT+OTP và Google. Màn Đăng nhập có tab **SĐT / Email**; nhập email → server gửi **1 email chứa cả mã 6 số lẫn link đăng nhập (magic link)**. Xác thực bằng 1 trong 2: nhập mã (trang `/email-otp`) hoặc bấm link (trang `/verify-email?token=`). Tự tạo/khớp user theo email (dùng chung tài khoản với đăng nhập Google cùng email). Dev dùng `EMAIL_PROVIDER=console` → **mã + link in ra terminal server**; prod dùng `smtp` (nodemailer, vd Gmail App Password). Bảng riêng `email_otp_codes` (mã + token, dùng 1 lần, hết hạn 10 phút).
- ✅ Chọn vai trò khi đăng ký: Con cháu / Ông bà.
- ✅ Hồ sơ người dùng: tên, **ảnh đại diện** (web: đổi ảnh thật — nén client + upload presigned, chỉnh ở trang Hồ sơ hoặc trang BMI), **ngày sinh** (`birth_date`, dùng tự tính tuổi cho BMI/TDEE), cỡ chữ (normal/large/x-large cho ông bà).
- ✅ Phiên đăng nhập bền vững (JWT access + refresh token; app lưu qua MMKV, web qua localStorage; tự refresh khi 401).
- ✅ Đăng xuất (xoá phiên + gia đình, về màn đăng nhập).

## 2. Nhóm gia đình

- ✅ Tạo gia đình mới (sinh mã mời ngẫu nhiên duy nhất).
- ✅ Tham gia gia đình bằng **mã mời**.
- ✅ Một người có thể thuộc nhiều gia đình; khôi phục gia đình khi cài lại app (`GET /families`).
- ✅ Danh sách thành viên (tên, SĐT, ảnh, vai trò, ngày tham gia).
- ✅ Quản lý thành viên: đổi vai trò (`admin`/`member`/`elder`), xoá thành viên.
- ✅ **Thêm ông bà bằng link/QR** (web, ADR-0010): con cháu (admin) tạo hộ tài khoản ông bà không cần email/SĐT; ông bà quét QR/mở link `/pair` một lần (link dùng 1 lần, hết hạn 24 giờ, cấp lại/thu hồi được). Phiên 365 ngày.
- ✅ **PWA** (web): cài ra màn hình chính, mở nhanh, báo "chưa có mạng" thân thiện (không cache dữ liệu người dùng).
- ✅ **Trợ lý hỏi–đáp** (web `/assistant`, ADR-0010 GĐ3B, không LLM): ông bà hỏi bằng giọng nói/chạm/gõ về lịch, giờ uống thuốc, thuốc còn lại, nước, ngày Âm; có dấu hiệu nguy hiểm → hướng dẫn gọi 115 + báo con cháu; xin tư vấn liều thuốc → từ chối chuyển bác sĩ; FAQ sức khỏe mặc định tắt (chờ bác sĩ duyệt); "Nhắn con cháu" khi ông bà đồng ý.
- ✅ **Kể chuyện** (web `/story`, ADR-0010 GĐ3A): ông bà ghi âm lời kể (≤ 10 phút), văn bản tự nhận dạng (sửa tay được) gắn vào kỷ niệm; cả nhà nghe lại, sửa văn bản, ghi âm thêm; tính vào dung lượng gia đình.
- ✅ **Vòng chăm sóc** (web, ADR-0010 GĐ2): ông bà đồng ý/tắt chia sẻ sức khỏe; con cháu nhận thông báo khi ông bà uống thuốc, bỏ lỡ liều, lâu chưa mở ứng dụng (trong ứng dụng + Web Push nếu bật VAPID); trang `/elder-care` xem nhanh + gọi.
- ✅ **"Hôm nay" cho ông bà** (web `/elder-home`, API `GET /families/:fid/members/:uid/today`): thuốc (nút Đã uống), nước (+1 ly), bước chân, sự kiện sắp tới, lời chúc chưa đọc trong một trang.

## 3. Trang chủ & Widget

- ✅ **Trang chủ Con cháu**: lời chào, thao tác nhanh, widget "Sắp tới", kỷ niệm mới, sức khỏe, gói cước.
- ✅ **Trang chủ Ông bà** (tối giản): ảnh gia đình, lời chúc mới nhất, số bước hôm nay, lời nhắc.
- ✅ **Widget "Sắp diễn ra"**: hiện sự kiện gần; nếu không có trong N ngày thì lấy **sự kiện gần nhất kế tiếp** (fallback).
- 🧩 Widget màn hình chính native (iOS/Android): backend có endpoint `widget_state` (cập nhật bởi cron 23:00); còn thiếu native module.

## 4. Dòng thời gian kỷ niệm (Timeline)

- ✅ Tạo kỷ niệm (tiêu đề, mô tả, ngày, địa điểm, ảnh bìa).
- ✅ **Upload ảnh thật**: chọn ảnh/chụp mới → nén client (thumbnail 200px + full 1080px) → upload presigned → lưu metadata.
- ✅ Xem dòng thời gian (gom theo sự kiện, lọc theo tháng), chi tiết kỷ niệm, trình xem ảnh toàn màn.
- ✅ Timeline tự refetch khi quay lại màn (kỷ niệm mới hiện ngay).

## 5. 📅 Lịch Âm & Sự kiện (theo `Commad.md` — trọng tâm)

Khu vực chức năng được mở rộng đầy đủ trên cả **app, web, backend**.

### Hiển thị lịch
- ✅ Lịch tháng (app) với **ngày Dương + ngày Âm** trong mỗi ô; chấm màu sự kiện.
- ✅ Web: 3 chế độ xem **Tuần / Tháng / Năm** + thống kê theo kỳ.
- ✅ Web: **nút chuyển Âm/Dương lịch** (mặc định hiển thị **Âm lịch**) — đổi cách đọc số ngày trong ô, lịch kia hiện làm số phụ.
- ✅ Util chuyển đổi Âm↔Dương (thuật toán Hồ Ngọc Đức, 1200–2199) ở cả app, web, server.

### Thêm / sửa sự kiện
- ✅ Tạo sự kiện theo **Dương lịch hoặc Âm lịch**; web **tự chuyển đổi 2 chiều** (nhập Dương → tính Âm và ngược lại).
- ✅ Loại sự kiện: giỗ, sinh nhật, kỷ niệm, lễ, khác.
- ✅ Nhắc trước N ngày + nhắc buổi sáng.
- ✅ Xoá sự kiện; xem chi tiết sự kiện.

### 9 chức năng theo Commad.md
1. ✅ **Sự kiện lặp lại**: theo ngày / tuần / tháng (kể cả "Chủ nhật đầu tiên mỗi tháng") / năm Dương / **năm Âm lịch**. Backend khai triển occurrence trong khoảng ngày.
2. ✅ **Tự động thêm ngày lễ Việt Nam** (không cần nhập): Tết, Rằm tháng Giêng, Giỗ Tổ, Vu Lan, Trung Thu (Âm) + 30/4, 1/5, 2/9, Noel, Tết Dương — sinh tự động đúng cho mỗi năm.
3. ✅ **Phân loại sự kiện màu/icon** dùng chung cả gia đình; tự tạo phân loại mới; có sẵn danh mục mặc định.
4. ✅ **Widget "Sắp diễn ra"** + fallback sự kiện gần nhất (xem mục 3).
5. ✅ **Tìm kiếm** sự kiện theo tên (vd "giỗ" → mọi sự kiện giỗ).
6. ✅ **Lịch chung gia đình** + cờ **riêng tư** (sự kiện riêng chỉ người tạo thấy).
7. ✅ **Danh sách việc cần làm** cho từng sự kiện + **mẫu gợi ý sẵn theo loại** (vd Giỗ → Mua hoa, Mua trái cây, Đặt gà, Mời họ hàng…); tick hoàn thành.
8. ✅ **Nhắc bằng giọng nói** (xem mục 8).
9. ✅ **Danh sách người cần mời** cho mỗi sự kiện (cả gia đình thấy; trạng thái: chưa mời/đã mời/sẽ đến/không đến).

## 6. Lời chúc

- ✅ Hộp thư lời chúc: **đã nhận / đã gửi**.
- ✅ Gửi lời chúc tới một hoặc **nhiều người + "Cả gia đình"**; kèm dịp & nội dung.
- ✅ **Mẫu lời chúc** sẵn theo dịp (Sinh nhật, Tết, Trung Thu, Vu Lan, 8/3, 20/10, phục hồi sức khỏe) với các phong cách (ấm áp/hài hước/trang trọng).
- ✅ Ông bà **thả tim/cảm xúc** lời chúc; con cháu xem được trạng thái.
- ✅ "Gửi tim" nhanh từ trang chủ.

## 7. Theo dõi sức khỏe

- ✅ **Bước chân** (mục tiêu + tiến độ).
- ✅ **Uống nước** (mục tiêu ml, thêm theo phần).
- ✅ **BMI / TDEE** (tính chỉ số theo chiều cao/cân nặng/mức vận động; web: tuổi **tự tính từ ngày sinh** lưu trong hồ sơ, không phải nhập tay mỗi lần).
- ✅ **Quản lý thuốc**: tạo lịch uống, giờ nhắc, ngày bắt đầu/kết thúc; nhật ký uống thuốc (đã uống/bỏ qua).
- ✅ Màn nhắc uống thuốc dành cho Ông bà (tối giản).
- 🧩 Lấy bước chân thật từ cảm biến (Google Fit / HealthKit) — hiện nhập tay.

## 8. 🔊 Nhắc bằng giọng nói (Supertonic)

- ✅ Backend soạn **câu nhắc của hôm nay** từ sự kiện (vd "Hôm nay là ngày giỗ ông."); cron **08:00** mỗi sáng dựng sẵn cho từng gia đình.
- ✅ **Server TTS** (`supertonic/server.mjs`) tổng hợp **giọng tiếng Việt** → WAV 16-bit, nghe ở cổng `7788`; tái sử dụng model ONNX của repo Supertonic (không sao chép).
- ✅ Thẻ "Lời nhắc hôm nay" trên web/app: hiện văn bản; có **nút ▶ Nghe đọc** khi audio đã tạo (web phát bằng `<audio>`, app mở bằng trình phát hệ thống).
- ⚙️ Bật bằng `server/.env`: `TTS_PROVIDER=http` + `TTS_HTTP_URL`; mặc định `none` → chỉ hiện văn bản.
- Đổi giọng `TTS_VOICE` (M1–M5 nam, F1–F5 nữ).

## 9. Gói cước & Thanh toán (chỉ Con cháu thấy)

- ✅ Gói **Free 1GB / Premium 10GB / Family+ 50GB**; xem dung lượng đã dùng.
- ✅ Màn chọn gói, phương thức thanh toán, kết quả giao dịch, lịch sử giao dịch.
- ⚙️ Cổng thanh toán **MoMo** + webhook; dev dùng `mock` (tự xác nhận). Chưa nối ZaloPay/VNPay.
- Quy tắc: khi downgrade **không xóa ảnh cũ**, chỉ khóa upload mới khi đầy; Ông bà **không thấy** thông báo gói cước/dung lượng.

## 10. Cài đặt & Khác

- ✅ Hồ sơ cá nhân, cài đặt chung, quản lý thành viên, chính sách bảo mật.
- ✅ Thiết lập cho Ông bà (màn `ElderSetup`), giải thích & xin quyền (camera/thông báo/sức khỏe).
- ✅ Chế độ Ông bà toàn app: chữ to, nút lớn ≥56dp, tab bar phóng to, ngôn ngữ ấm áp.
- ✅ **Giao diện Web** ("Ấm Gia Đình"): nền/khung vân gỗ thật (ảnh, `web/public/wood/`), card nội dung tông kem ấm, khung ảnh gỗ cho kỷ niệm nổi bật, lazy-load + shimmer cho ảnh. Xem `Rule/02-mau-sac-web.md`.

---

## 11. Hạ tầng kỹ thuật

- ✅ **Database MySQL**: schema đầy đủ (users + `birth_date`/`google_id`/`email`, families, members, memories/photos, calendar_events + recurrence/category/private, event_categories/todos/invitees, voice_reminders, greetings, health, medications, subscriptions, transactions, widget_state). Migration **idempotent** (`npm run migrate`, file 001–006; 003 thêm `birth_date`, 004 thêm `google_id`/`email` + `phone` thành nullable cho đăng nhập Google, 005 thêm UNIQUE cho `greeting_templates` — tránh nhân đôi mẫu lời chúc nếu chạy `npm run seed` nhiều lần, 006 thêm bảng `email_otp_codes` cho đăng nhập OTP qua email).
- ✅ **API service layer** đồng bộ giữa app & web (axios + interceptor refresh token).
- ⚙️ **Lưu trữ ảnh**: dev `local` (`server/uploads`, serve `/static`); prod Cloudflare R2 (đổi `.env`). Web: nén/resize ảnh phía client (Canvas) trước khi upload — kỷ niệm 2 cỡ (thumbnail ~400px + full ~1600px), avatar 1 cỡ (~400px).
- ✅ **Cron**: 23:00 cập nhật `widget_state`; 08:00 soạn nhắc giọng nói.
- 🧩 Chưa có: push thật (FCM/APNs + notifee), realtime, widget native, sức khỏe từ cảm biến.

## 12. Tài liệu liên quan

- `README.md` — tổng quan & cách chạy.
- `CLAUDE.md` — hướng dẫn chi tiết, business rules, trạng thái dự án.
- `Commad.md` — đặc tả 9 tính năng Lịch & Sự kiện.
- `Rule/` — quy tắc thiết kế & code (màu sắc, conventions, UX ông bà).
- `supertonic/README.md` — chạy server nhắc bằng giọng nói.
