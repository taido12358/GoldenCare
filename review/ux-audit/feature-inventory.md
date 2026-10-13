# Kiểm kê tính năng — Golden Memories Web

> Nguồn: phân tích `web/src/App.tsx`, `web/src/pages/**`, `web/src/components/**`  
> Phương pháp: code review tĩnh + quan sát trực tiếp browser

---

## Trang và Routes

| Route | Tên trang | Ai xem được | Ghi chú |
|---|---|---|---|
| `/` | Landing Page | Khách / redirect | Redirect vào home nếu đã đăng nhập |
| `/login` | Đăng nhập (đồng thời đăng ký) | Khách | Email OTP + Google |
| `/otp` | Nhập mã OTP (SĐT) | Đang login | Chỉ hiện nếu smsEnabled |
| `/email-otp` | Nhập mã OTP (Email) | Đang login | Luồng chính |
| `/verify-email` | Xác minh email | Đang login | — |
| `/pair` | Kết nối tài khoản | Đang login | — |
| `/profile-setup` | Thiết lập hồ sơ | Sau đăng nhập lần đầu | Bắt buộc |
| `/create-family` | Tạo gia đình | Chưa có gia đình | Bắt buộc |
| `/join-family` | Tham gia gia đình | Chưa có gia đình | Bằng mã mời |
| `/welcome` | Chào mừng | Sau tạo gia đình | — |
| `/home` | Trang chủ con cháu | Member/Admin | 12+ widget |
| `/elder-home` | Trang chủ ông bà | Elder | Giao diện đơn giản hơn |
| `/calendar` | Lịch sự kiện | Mọi người | Hiển thị năm + tháng |
| `/calendar/add` | Thêm sự kiện | Mọi người | Có tab Memory |
| `/calendar/upcoming` | Sự kiện sắp tới | Mọi người | — |
| `/calendar/search` | Tìm kiếm sự kiện | Mọi người | — |
| `/calendar/event/:id` | Chi tiết sự kiện | Mọi người | — |
| `/photos` | Trang ảnh (kỷ niệm) | Mọi người | Grid ảnh |
| `/memories/:id` | Chi tiết kỷ niệm | Mọi người | — |
| `/memories/year-review` | Năm trong ký ức | Mọi người | — |
| `/story` | Story (kể chuyện) | Mọi người | — |
| `/greetings` | Lời chúc đã nhận | Mọi người | — |
| `/greetings/send` | Gửi lời chúc | Mọi người | — |
| `/greetings/family` | Nhắn tin gia đình | Mọi người | Chat chung |
| `/greetings/:userId` | Nhắn tin 1-1 | Mọi người | — |
| `/health` | Dashboard sức khỏe | Mọi người | 5 sub-module |
| `/health/steps` | Bước chân | Mọi người | — |
| `/health/water` | Uống nước | Mọi người | — |
| `/health/medications` | Thuốc | Mọi người | Chính với elder |
| `/health/bmi` | BMI | Mọi người | — |
| `/settings` | Cài đặt | Mọi người | — |
| `/settings/profile` | Hồ sơ cá nhân | Mọi người | Font size, avatar |
| `/family-group` | Gia đình | Mọi người | Thành viên + mời |
| `/family-group/members/:userId` | Hồ sơ thành viên | Mọi người | — |
| `/family-group/add-elder` | Thêm người thân lớn tuổi | Admin | Mã mời riêng |
| `/family-group/create-branch` | Tạo nhánh gia đình | Admin | Dòng họ |
| `/family-group/elders-today` | Ông bà hôm nay | Member/Admin | — |
| `/family-group/stats` | Thống kê gia đình | Member/Admin | — |
| `/family-tree` | Cây gia đình | Mọi người (feature flag) | Ẩn nếu tắt |
| `/family-tree/people/:pid` | Hồ sơ người trên cây | Mọi người | — |
| `/family-tree/build` | Xây cây gia đình | Mọi người | — |
| `/elder-care` | Chăm sóc người thân | Member/Admin | — |
| `/digest` | Tóm tắt AI | Member/Admin | — |
| `/assistant` | Trợ lý AI | Mọi người | — |
| `/notifications` | Thông báo | Member/Admin | — |
| `/getting-started` | Hướng dẫn bắt đầu | Member/Admin | — |
| `/subscription` | Gói dịch vụ | Member/Admin | Ẩn với Elder |
| `/subscription/payment` | Thanh toán | Member/Admin | — |
| `/subscription/result` | Kết quả thanh toán | Public | — |
| `/subscription/history` | Lịch sử giao dịch | Member/Admin | — |
| `/privacy` | Chính sách bảo mật | Công khai | — |
| `/terms` | Điều khoản | Công khai | — |
| `/support` | Hỗ trợ | Công khai | — |
| `/how-it-works` | Cách hoạt động | Công khai | — |
| `/about` | Giới thiệu | Công khai | — |
| `/pricing` | Bảng giá | Công khai | — |

**Tổng:** ~52 routes (50+ trang)

---

## Navigation chính

### Desktop (≥768px)
- **Sidebar trái** (180px, màu cam): Logo → 7 nav items → Cài đặt → Đăng xuất (xl ẩn)
- **Panel phải** (316px, xl+): Ảnh bìa → Avatar → Tên → Cài đặt + Đăng xuất
- Nav items: Trang chủ, Lịch, Ảnh, Lời chúc, Gia đình, [Cây gia đình], Sức khỏe

### Mobile (<768px)
- **Header bar**: Hamburger (mở drawer) | Logo | Tìm kiếm + Chuông + Avatar
- **Drawer trái** (220px, overlay): Logo → Nav items → Avatar + Tên → Cài đặt + Đăng xuất
- **Bottom navigation**: 5 mục ưu tiên (Trang chủ, Lịch, Ảnh, Lời chúc, Gia đình)
- Health và Settings không trong bottom nav → cần mở drawer

---

## Chức năng chính theo nhóm

### 1. Xác thực & Onboarding
- Đăng nhập email OTP (luồng chính)
- Đăng nhập Google (nếu bật `VITE_GOOGLE_CLIENT_ID`)
- Đăng nhập SĐT OTP (chỉ khi `sms_login_enabled=true` từ server)
- Profile setup (bắt buộc lần đầu)
- Tạo gia đình / Tham gia gia đình
- Onboarding tour (1 lần, localStorage)
- Checklist "Bắt đầu cùng nhau" (6 item, localStorage, có nút Ẩn)

### 2. Trang chủ (con cháu)
- Banner ảnh bìa (đổi được)
- Checklist bắt đầu
- Làm nhanh (Ảnh, Lời chúc, Sự kiện, Thuốc)
- Cảnh báo elder offline >2 ngày
- Hôm nay (sự kiện ngày + lời chúc chưa đọc)
- Dashboard người thân hôm nay (sức khỏe + thuốc)
- Việc hôm nay (real-time tasks)
- Sắp tới (sự kiện 14 ngày tới)
- Cả nhà (3 thành viên đầu)
- Nhắc bằng giọng nói
- Ảnh mới nhất
- Ngày này năm xưa
- Lời chúc mới nhận
- Widget gia đình lớn (dòng họ)
- Dung lượng + link nâng cấp

### 3. Lịch
- Xem năm (mặc định) với danh sách sự kiện từng tháng
- Sự kiện sắp tới (highlight 4 sự kiện gần nhất)
- Jump to date
- Thêm sự kiện (tab: sự kiện / kỷ niệm)
- Chi tiết sự kiện
- Lịch sử âm/dương
- Sự kiện lặp lại (ngày/tuần/năm/v.v.)

### 4. Ảnh & Kỷ niệm
- Grid ảnh / kỷ niệm
- Upload ảnh (presigned S3)
- Kỷ niệm năm đó
- Story (kể chuyện bằng ảnh)
- Tìm kiếm

### 5. Lời chúc
- Danh sách lời chúc nhận
- Gửi lời chúc (liên kết với sự kiện lịch)
- Chat gia đình (nhóm)
- Chat 1-1 với thành viên

### 6. Sức khỏe
- Dashboard tổng quan
- Bước chân (nhập tay)
- Uống nước (nhập tay)
- Thuốc (lịch uống thuốc, reminder)
- BMI (tính toán)

### 7. Gia đình
- Danh sách thành viên
- Hồ sơ thành viên
- Mời thành viên (mã chia sẻ)
- Thêm người thân lớn tuổi (mã riêng)
- Chăm sóc người thân (Elder Care)
- Cây gia đình (dòng họ, feature flag)
- Thống kê gia đình
- Ông bà hôm nay

### 8. Gói dịch vụ
- Danh sách gói (free/basic/premium/family_plus)
- Checkout (PayOS thật / mock)
- Lịch sử giao dịch
- Widget dung lượng trên Home

### 9. Tiện ích
- Tìm kiếm toàn cục (modal)
- Thông báo
- Trợ lý AI
- Digest AI (tóm tắt tuần)
- Đổi ảnh bìa
- Đổi avatar (có upload)
- Font size (small/normal/large/x-large)
- Hướng dẫn "Bắt đầu cùng nhau"

---

## Hành trình người dùng cốt lõi

### Hành trình 1 — Người mới (con cháu)
`/` → `/login` → email OTP → `/email-otp` → `/profile-setup` → `/create-family` → `/welcome` → `/home`  
**Số bước tối thiểu:** 7 màn hình

### Hành trình 2 — Thêm người thân lớn tuổi
`/home` → `/family-group` → `/family-group/add-elder` → [gửi mã] → [Elder nhận mã và cài app mobile]  
**Điểm gián đoạn:** Elder cần cài app riêng — không có trên web

### Hành trình 3 — Thêm sự kiện sinh nhật
`/home` nút "Sự kiện" → `/calendar/add` → form điền → submit → xem calendar  
**Số bước:** 3–5 thao tác

### Hành trình 4 — Kiểm tra thuốc người thân
`/home` → widget "Người thân hôm nay" → xem trạng thái thuốc  
hoặc: `/health` → `/health/medications` → xem lịch  
**Bất nhất:** 2 đường vào khác nhau

### Hành trình 5 — Nâng cấp gói
`/subscription` → chọn gói → `/subscription/payment` → chọn phương thức → `/subscription/result`  
**Số bước:** 5 màn hình

---

## Khu vực chưa kiểm tra được

| Khu vực | Lý do |
|---|---|
| ElderHomePage thực tế | Cần tài khoản role=elder riêng |
| Upload ảnh trên mạng chậm | Cần môi trường giả lập mạng chậm |
| Push notification | Cần thiết bị thật và service worker |
| Tính năng AI (STT, OCR, Digest) | Phụ thuộc API bên ngoài (OpenRouter, Gemini) |
| React Native app | Ngoài phạm vi audit web |
| Admin panel (`/web-admin`) | Cần tài khoản system_admin |
