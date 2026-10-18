# 01 — Sơ đồ trang, điều hướng và luồng người dùng

## Khung ứng dụng (áp dụng cho mọi trang trong `AppLayout`)

Khung web chính (`web/src/components/Layout.tsx`, theo Figma frame 1440 px):

- **Thanh bên trái (≥ `md`, rộng 180 px, nền cam thương hiệu):** logo + chữ "Golden Memories" → 7 mục: **Trang chủ** (`/home` hoặc `/elder-home`), **Lịch**, **Ảnh**, **Lời chúc** (kèm số chưa đọc), **Gia đình** (`/family-group`), **Cây gia đình** (`/family-tree`; hiện nhãn "Soon" và bị vô hiệu khi cờ `family_tree` tắt), **Sức khỏe** → thẻ hồ sơ nhỏ (avatar, tên, vai trò; chuông thông báo khi chưa đủ rộng cho panel phải) → **Cài đặt** → **Đăng xuất**.
- **Dưới `md` (điện thoại):** thanh bên thành ngăn kéo (220 px, mở bằng nút menu) **và** thanh điều hướng dưới (`BottomNav`) hiển thị tối đa 5 mục ưu tiên: Trang chủ, Lịch, Ảnh, Lời chúc, Sức khỏe (Gia đình chỉ vào khi thiếu). Header mobile có menu, tên app, tìm kiếm, chuông, avatar.
- **Panel phải (chỉ ≥ `2xl`, 1536 px, rộng 316 px, nền hồng đào):** ảnh bìa (đổi được qua `HeaderPicker`: mặc định, từ kỷ niệm, hoặc tuỳ chọn) + avatar lớn (đổi ảnh tại chỗ), tên, tên gia đình, vai trò, nút Cài đặt/Đăng xuất, và ô cắm nội dung riêng của từng trang (`<RightPanel>`).
- **Thanh tiêu đề trang (`TopBar`):** tên trang màu cam bên trái; bên phải ô "Tìm kiếm" mở `GlobalSearchModal` (phím tắt Ctrl/⌘ + K, Esc để đóng). **Ông bà không có tìm kiếm.**
- **Thành phần toàn cục:** `ToastHost` (thông báo nổi), `OfflineBanner` (mất mạng), `GlobalSearchModal`, `PageTransition` (chuyển trang), `NotificationBell` (số chưa đọc, hỏi lại mỗi 60 giây). Theo từng trang: `OnboardingTour` (lần đầu ở `/home`, nhắm `data-tour="nav|user"`), `InstallCard` (cài PWA, có "Để sau", ở `/elder-home`), `UpgradePrompt` (trang Sức khoẻ khi gói thấp).
- **Tải trước:** sau khi vào app, lúc trình duyệt rảnh, tải sẵn mã của 9 tab chính (Lịch, Ảnh, Lời chúc, Chat, Gia đình, Sức khỏe, Thêm sự kiện, Cây, Cài đặt) trừ khi bật "tiết kiệm dữ liệu".
- **Bộ nhớ đệm trang (stale-while-revalidate):** dữ liệu các tab chính được giữ trong RAM để quay lại tab hiện ngay rồi làm mới nền; mọi thao tác ghi hoặc đổi tài khoản đều xoá cache.
- **Cỡ chữ:** `user.font_size` (`normal`/`large`/`x-large`) đặt thuộc tính `data-font-scale` trên `<html>` → cỡ chữ gốc 100% / 112,5% / 125%. Ông bà mặc định `large`. Chế độ tối đã bị gỡ (`.dark` luôn bị xoá).
- **Ngôn ngữ:** chỉ tiếng Việt. Font: Montserrat Alternates.

## Bản đồ route (web chính)

### Công khai & giới thiệu

| Route | Trang | Vai trò |
|---|---|---|
| `/` | Cổng vào / Trang giới thiệu (Landing) | Công khai |
| `/privacy` | Chính sách bảo mật | Công khai |
| `/terms` | Điều khoản sử dụng | Công khai |
| `/support` | Hỗ trợ | Công khai |
| `/how-it-works` | Cách hoạt động | Công khai |
| `/about` | Về chúng tôi | Công khai |
| `/pricing` | Bảng giá (công khai) | Công khai |
| `*` | 404 Không tìm thấy | Công khai |

### Đăng nhập, ghép ông bà & thiết lập ban đầu

| Route | Trang | Vai trò |
|---|---|---|
| `/login` | Đăng nhập | Công khai |
| `/otp` | Nhập mã OTP (SĐT) | Công khai |
| `/email-otp` | Nhập mã OTP (Email) | Công khai |
| `/verify-email` | Xác thực qua link email | Công khai |
| `/pair` | Ghép tài khoản ông bà (link/QR) | Công khai (ông bà) |
| `/profile-setup` | Hoàn tất hồ sơ (tài khoản mới) | Đã đăng nhập (router không bọc guard) |
| `/create-family` | Tạo / tham gia gia đình | Đã đăng nhập, chưa có gia đình |
| `/join-family` | Tham gia bằng mã mời | Đã đăng nhập |
| `/welcome` | Chào mừng (giới thiệu từng bước) | Đã đăng nhập + có gia đình |
| `/getting-started` | Bắt đầu với Golden Memories | Con cháu |

### Trang chủ theo vai trò

| Route | Trang | Vai trò |
|---|---|---|
| `/home` | Trang chủ Con cháu | Con cháu / Bố mẹ (ông bà bị chuyển sang `/elder-home`) |
| `/notifications` | Trung tâm thông báo | Con cháu |
| `/elder-care` | Chăm sóc người thân | Con cháu |
| `/digest` | Bản tin tuần | Con cháu |
| `/elder-home` | Hôm nay (Ông bà) | Ông bà (con cháu vào được bằng URL) |

### Kỷ niệm & ảnh

| Route | Trang | Vai trò |
|---|---|---|
| `/photos` | Ảnh của cả nhà | Mọi thành viên |
| `/memories` | Danh sách kỷ niệm (chuyển hướng) | Mọi thành viên |
| `/memories/year-review` | Năm nhìn lại | Mọi thành viên |
| `/memories/create` | Tạo kỷ niệm (chuyển hướng) | Mọi thành viên |
| `/story` | Kể chuyện (ghi âm) | Mọi thành viên (chủ yếu ông bà) |
| `/memories/:id` | Chi tiết kỷ niệm | Thành viên được xem (theo phạm vi `family`/`group`) |

### Lịch & sự kiện

| Route | Trang | Vai trò |
|---|---|---|
| `/calendar` | Lịch (Dương + Âm)  | Mọi thành viên |
| `/calendar/add` | Thêm ngày đặc biệt / kỷ niệm | Mọi thành viên (theo gói) |
| `/calendar/upcoming` | Sự kiện sắp tới | Mọi thành viên |
| `/calendar/search` | Tìm sự kiện | Mọi thành viên |
| `/calendar/event/:id` | Chi tiết sự kiện | Mọi thành viên |

### Lời chúc & trợ lý

| Route | Trang | Vai trò |
|---|---|---|
| `/assistant` | Trợ lý hỏi–đáp | Mọi thành viên (chủ yếu ông bà) |
| `/greetings` | Lời chúc — danh sách trò chuyện | Mọi thành viên |
| `/greetings/send` | Soạn lời chúc | Mọi thành viên |
| `/greetings/family` | Chat cả nhà | Mọi thành viên |
| `/greetings/:userId` | Chat 1–1 | Mọi thành viên |

### Sức khoẻ

| Route | Trang | Vai trò |
|---|---|---|
| `/health` | Tổng quan sức khoẻ | Mọi thành viên (dữ liệu của chính mình) |
| `/health/steps` | Bước chân | Mọi thành viên |
| `/health/water` | Uống nước | Mọi thành viên |
| `/health/medications` | Quản lý uống thuốc | Mọi thành viên |
| `/health/bmi` | Chỉ số BMI | Mọi thành viên |

### Gia đình, dòng họ & cây phả hệ

| Route | Trang | Vai trò |
|---|---|---|
| `/family-group` | Gia đình / Dòng họ | Mọi thành viên |
| `/family-group/members/:userId` | Hồ sơ thành viên | Mọi thành viên |
| `/family-group/add-elder` | Thêm người thân (ông bà) | Quản trị gia đình |
| `/family-group/create-branch` | Thêm gia đình nhỏ (nhánh) | Quản trị dòng họ |
| `/family-group/elders-today` | Người thân cả họ hôm nay | Con cháu |
| `/family-group/stats` | Thống kê dòng họ | Trưởng họ |
| `/family-tree` | Cây dòng họ | Thành viên dòng họ (cờ `family_tree`) |
| `/family-tree/people/:pid` | Hồ sơ một người trên cây | Thành viên dòng họ |
| `/family-tree/build` | Dựng cây gia đình (trình hướng dẫn) | Quản trị |
| `/dev/tree-preview` | Xem trước cây (chỉ dev) | Chỉ môi trường dev |

### Cài đặt, gói & thanh toán

| Route | Trang | Vai trò |
|---|---|---|
| `/subscription/result` | Kết quả thanh toán | Công khai (router) — cần phiên để đọc giao dịch |
| `/settings` | Cài đặt | Mọi thành viên (ông bà thấy bản rút gọn) |
| `/settings/profile` | Hồ sơ cá nhân | Mọi thành viên |
| `/subscription` | Gói dịch vụ gia đình | Con cháu |
| `/subscription/payment` | Thanh toán | Con cháu |
| `/subscription/history` | Lịch sử giao dịch | Con cháu |

## Luồng người dùng chính

### 1. Vào ứng dụng lần đầu (con cháu)
`/` (Landing) → `/login` → chọn **SĐT+OTP** (`/otp`), **email** (`/email-otp` hoặc bấm link → `/verify-email`) hoặc **Google** → `usePostLogin`:
- tài khoản mới → `/profile-setup` (tên, ảnh, cỡ chữ) → `/create-family` (tạo gia đình mới **hoặc** nhập mã mời → `/join-family`) → `/welcome` (4 slide, 1 lần) → `/home`;
- đã có mã mời chờ sẵn (`sessionStorage.pending_invite_code`, vd. quét QR khi chưa đăng nhập) → `/join-family?code=…`;
- tài khoản cũ có gia đình → `/home` (hoặc `/elder-home` nếu là ông bà); chưa có gia đình → `/create-family`.
Sau đó `/getting-started` gợi ý: thêm người thân, thêm sự kiện, thêm kỷ niệm, bật thông báo, thêm thuốc.

### 2. Đưa ông bà vào ứng dụng (không email/mật khẩu — ADR-0010)
Quản trị gia đình: `/family-group/add-elder` → `POST /families/:fid/elders` (tạo hộ tài khoản, tên + SĐT liên hệ tuỳ chọn) → nhận **link/QR** (token nằm ở `#fragment`, hết hạn 24 giờ, dùng 1 lần) → ông bà quét/mở `/pair#t=…` → chạm MỘT nút → `POST /auth/pair/redeem` → `/elder-home`. Có thể cấp lại link (thu hồi link cũ, tuỳ chọn đăng xuất máy cũ).

### 3. Một ngày của ông bà (`/elder-home`)
Thẻ lớn: "Hôm nay bác thế nào?" (Tôi khỏe / Hơi mệt / Gọi cho tôi → báo con cháu) · uống thuốc ("Đã uống") · uống nước · đi bộ · sắp tới · Gọi điện nhanh · **Kể chuyện** (`/story`) · **Hỏi trợ lý** (`/assistant`). Menu của ông bà dùng cùng danh sách 7 mục (không lọc theo vai trò) nhưng không có tìm kiếm, chuông thông báo, trang thông báo, bản tin tuần hay thanh toán/gói.

### 4. Lưu một kỷ niệm
Từ Ảnh/Lịch/Trang chủ: "Đăng ảnh"/"Thêm ảnh" → `/calendar/add?tab=memory` (hoặc luồng thêm ảnh) → `POST /families/:fid/memories` → `/memories/:id` ("Đã tạo kỷ niệm! Hãy thêm ngay những bức ảnh đầu tiên") → tải ảnh (presigned → PUT → `POST …/photos`) → gắn người từ cây, thả cảm xúc, bình luận, ghi âm kể chuyện; có thể "Gửi lời chúc" từ kỷ niệm.

### 5. Ngày đặc biệt & nhắc nhở
`/calendar` (lịch Dương+Âm) → "Thêm ngày đặc biệt" (`/calendar/add`: tên, ngày dương hoặc âm, tháng nhuận, lặp lại, nhắc trước) → `/calendar/event/:id` (việc cần làm, người mời, kỷ niệm gắn, lời chúc, xuất .ics). Sinh nhật/giỗ từ cây dòng họ tự sinh vào lịch. Nhắc: thông báo trong app + Web Push + nhắc giọng nói.

### 6. Lời chúc & trò chuyện
`/greetings` (danh sách hội thoại + "Cả nhà") → `/greetings/:userId` hoặc `/greetings/family` (chat: văn bản, ảnh, mẫu ✨, cảm xúc, đã đọc) · "Chúc nhân dịp…" → `/greetings/send` (chọn người nhận, mẫu hoặc nháp AI, gửi, lưu thành kỷ niệm).

### 7. Sức khoẻ
`/health` (tổng quan) → `/health/medications` (thêm thuốc thủ công hoặc quét đơn bằng ảnh → xem lại từng thuốc → xác nhận; đánh dấu đã uống/bỏ qua), `/health/steps`, `/health/water`, `/health/bmi`. Con cháu xem ông bà ở `/elder-care`, `/family-group/elders-today`, `/family-group/members/:userId` — **chỉ khi ông bà đồng ý chia sẻ** (`share_health`, phạm vi `family`/`group`).

### 8. Dòng họ & cây phả hệ
`/family-group` (tạo/tham gia dòng họ, nhánh, mã & QR) → `/family-tree` (sơ đồ; bấm một người → +Cha mẹ/+Vợ chồng/+Con/+Anh chị em) → `/family-tree/build` (trình dựng 4 bước) → `/family-tree/people/:pid` (hồ sơ, xưng hô, lịch sử, nhận nút/liên kết tài khoản). Nhập bảng dán/GEDCOM, xuất GEDCOM, in sách/sơ đồ. Cờ `family_tree` quyết định có bật hay không.

### 9. Nâng cấp gói (chỉ con cháu)
`/subscription` (chọn gói) → `/subscription/payment` (PayOS chuyển khoản QR) → trang PayOS → `/subscription/result` (kích hoạt/kiểm tra lại) → `/subscription/history`. Server chặn ông bà ở tầng API, không chỉ ẩn giao diện.

### 10. Gửi thiệp yêu thương (site riêng guiyeuthuong.goldenmemories.vn)
`/` → `/dang-nhap` (email OTP/Google) → `/tao-thiep` → `/thiep/:id/qr` (QR + link) → người nhận mở `/v/:id` (cảnh phong thư) → CTA "Tạo thiệp của bạn". Chi tiết ở file 03.
