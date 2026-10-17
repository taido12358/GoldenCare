# 03 — Trang quản trị và trang thiệp (hai ứng dụng web riêng)

Hai entry riêng cùng build `web/`: **admin** (`admin.html` → `web/src/admin`, nginx riêng) và **thiệp** (`card.html` → `web/src/card`, tên miền guiyeuthuong.goldenmemories.vn). Không dùng chung phiên đăng nhập với web chính.

## Web quản trị (admin)

Phiên riêng `useAdminAuth` (token admin sống ngắn, **không tự refresh**; 401 → về `/login`). Axios riêng `adminApi` (không gửi `X-Platform`). Quyền: `admin` (đọc+ghi) hoặc `viewer` (chỉ đọc).

### `/login` — AdminLoginPage

- **Mô tả:** Đăng nhập quản trị (email + mật khẩu).
- **API:** `POST /v1/admin/auth/login`
- **Tệp:** `web/src/admin/pages/AdminLoginPage.tsx`
- **Chuỗi giao diện hiện có:** “Golden Memories” · “Khu vực quản trị” · “Đăng nhập quản trị” · “Mật khẩu”

### `/` — AdminOverviewPage

- **Mô tả:** Tổng quan hệ thống: số người dùng, hoạt động 7 ngày, gia đình, kỷ niệm/ảnh, lời chúc, dung lượng; biểu đồ lưu lượng & người dùng mới/hoạt động theo ngày; thống kê nội dung (ảnh, âm thanh, hồ sơ sức khoẻ, BMI, thuốc, sự kiện).
- **API:** `GET /v1/admin/overview`, `GET /v1/admin/timeseries?days=`
- **Tệp:** `web/src/admin/pages/AdminOverviewPage.tsx`
- **Chuỗi giao diện hiện có:** “Tổng quan hệ thống” · “Nội dung người dùng” · “Lưu lượng truy cập — 18 ngày” · “Người dùng hoạt động / ngày” · “Người dùng mới / ngày” · “Tổng người dùng” · “Hoạt động 7 ngày qua” · “Gia đình” · “Kỷ niệm / Ảnh” · “Lời chúc đã gửi” · “Dung lượng đã dùng” · “Bài đăng kỷ niệm” · “Ảnh đã lưu trữ” · “Tệp âm thanh” · “Lời chúc” · “Hồ sơ sức khỏe” · “Chỉ số BMI” · “Danh mục thuốc” · “Nhật ký uống thuốc” · “Sự kiện lịch” · “Tổng lượt ghé thăm” · “Truy cập chưa xác thực”

### `/users` — AdminUsersPage

- **Mô tả:** Danh sách tài khoản có phân trang (7/trang), tìm kiếm, bộ lọc (người dùng thật/demo, vai trò, gói, khoá/không khoá, thời gian hoạt động), sắp xếp; khoá/mở khoá tài khoản.
- **API:** `GET /v1/admin/users`, `PATCH /v1/admin/users/:id`
- **Tệp:** `web/src/admin/pages/AdminUsersPage.tsx`
- **Chuỗi giao diện hiện có:** “Tất cả tài khoản” · “Người dùng thật” · “Tài khoản demo” · “Mọi vai trò” · “Con cháu” · “Bố mẹ” · “Người thân lớn tuổi” · “Mọi gói” · “Family+” · “Khoá / không khoá” · “Đang hoạt động” · “Đã khoá” · “Mọi thời điểm” · “Hoạt động 7 ngày qua” · “Mới tham gia trước” · “Tham gia lâu nhất trước” · “Hoạt động gần nhất trước” · “Lâu chưa hoạt động trước” · “Tên A → Z” · “Tên Z → A” · “Nhiều gia đình nhất” · “Xoá bộ lọc”

### `/families` — AdminFamiliesPage

- **Mô tả:** Bảng gia đình: tên, số thành viên, gói, dung lượng, ngày tạo.
- **API:** `GET /v1/admin/families`
- **Tệp:** `web/src/admin/pages/AdminFamiliesPage.tsx`
- **Chuỗi giao diện hiện có:** “Tên gia đình” · “Thành viên” · “Gói” · “Dung lượng” · “Ngày tạo” · “Chưa có gia đình nào.”

Khung chung: `AdminLayout` (logo, menu Tổng quan / Người dùng / Gia đình, đăng xuất). Mọi route khác → chuyển về `/`.

## Web thiệp yêu thương (guiyeuthuong.goldenmemories.vn)

Gửi thiệp 20/10 và các dịp khác: tạo thiệp, nhận mã QR/link, người nhận mở bằng hiệu ứng phong thư. Phiên riêng (token `gm_card_token` + `gm_card_refresh` trong `localStorage`), đăng nhập bằng email OTP hoặc Google. Entry nhẹ (~130KB gzip), không có service worker, không nạp mã web chính. Route trong `web/src/card/CardApp.tsx`.

### `/` — HomePage

- **Truy cập:** Công khai
- **Mô tả:** Trang chào: logo Gm, "đến người đặc biệt", nút xem thiệp mẫu và (khi đã đăng nhập) danh sách thiệp đã tạo.
- **API:** không
- **Tệp:** `web/src/card/pages/HomePage.tsx`
- **Chuỗi giao diện hiện có:** “đến người đặc biệt” · “Xem thiệp mẫu” · “Thiệp đã tạo”

### `/dang-nhap` — AuthPage

- **Truy cập:** Công khai
- **Mô tả:** Đăng nhập bằng email (nhập email → mã 6 số, kiểm tra cả Spam) hoặc Google.
- **API:** `GET /v1/auth/config`, `POST /v1/auth/email/request`, `POST /v1/auth/email/verify`, `POST /v1/auth/google`
- **Tệp:** `web/src/card/pages/AuthPage.tsx`
- **Chuỗi giao diện hiện có:** “Mã gồm 6 số đã được gửi tới” · “. Kiểm tra cả mục Spam nếu chưa thấy.” · “Gửi mã xác nhận” · “hoặc” · “Xác nhận” · “← Đổi email” · “ten@email.com”

### `/tao-thiep` — CreatePage

- **Truy cập:** Cần đăng nhập (`RequireSession`)
- **Mô tả:** Form: tên người gửi, người nhận, lời chúc (tối đa 500 ký tự), chọn mẫu (lotus/rose/butterfly/star), dịp (`20-10`, `birthday`, `new-year`, `mothers-day`, `other`); gợi ý nhanh; "Xem thử hiệu ứng" (toàn màn hình).
- **API:** `POST /v1/greeting-cards`
- **Tệp:** `web/src/card/pages/CreatePage.tsx`
- **Chuỗi giao diện hiện có:** “Tạo thiệp mới” · “Điền tên người gửi và người nhận, viết lời chúc rồi chọn mẫu thiệp.” · “Gợi ý nhanh:” · “Chọn mẫu thiệp” · “Xem thử hiệu ứng” · “Ví dụ: Minh, hoặc Con gái của mẹ” · “Tấm thiệp này dành cho” · “Mẹ, cô Lan, em yêu…” · “Lời chúc” · “Lời yêu thân thương từ trái tim của bạn…”

### `/thiep/:id/qr` — QrPage

- **Truy cập:** Cần đăng nhập
- **Mô tả:** Thiệp đã sẵn sàng: mã QR + link, chia sẻ, sao chép link, xem như người nhận, tạo thiệp khác.
- **API:** `GET /v1/greeting-cards/mine (tìm thiệp theo id)`
- **Tệp:** `web/src/card/pages/QrPage.tsx`
- **Chuỗi giao diện hiện có:** “Không tìm thấy thiệp này trong tài khoản của bạn.” · “← Thiệp của tôi” · “Thiệp đã sẵn sàng!” · “Gửi cho” · “bằng mã QR hoặc đường link bên dưới.” · “Mở máy ảnh điện thoại và quét để xem thiệp” · “Chia sẻ” · “Mở thiệp” · “Xem thiệp như người nhận →” · “Tạo thiệp khác” · “Thiệp của tôi” · “Mã QR mở thiệp” · “Sao chép đường link”

### `/thiep-cua-toi` — MyCardsPage

- **Truy cập:** Cần đăng nhập
- **Mô tả:** Danh sách thiệp đã tạo (người nhận, mẫu, lượt xem, ngày).
- **API:** `GET /v1/greeting-cards/mine`
- **Tệp:** `web/src/card/pages/MyCardsPage.tsx`
- **Chuỗi giao diện hiện có:** “Thiệp của tôi” · “+ Tạo thiệp” · “Bạn chưa tạo thiệp nào.” · “Tạo thiệp đầu tiên →”

### `/v/:id` — ViewPage

- **Truy cập:** Công khai (người nhận)
- **Mô tả:** Cảnh mở thiệp: lời dẫn "Bạn nhận được một tấm thiệp từ …" → chạm phong thư → tem vỡ, nắp bật lên → thiệp gập đôi được rút ra → mở ra, chữ hiện dần; nút mở lại, CTA "Tạo thiệp của bạn". Mỗi lượt xem tăng `view_count`.
- **API:** `GET /v1/greeting-cards/:id`
- **Tệp:** `web/src/card/pages/ViewPage.tsx`
- **Chuỗi giao diện hiện có:** “Về trang chủ” · “Bạn cũng muốn gửi” · “thiệp yêu thương” · “đến người thân?” · “Tạo thiệp của bạn”

Dữ liệu thiệp: `CardData { id, sender_name, recipient_name, message, template, occasion, view_count?, created_at? }`, `MyCard { id, recipient_name, template, occasion, view_count, created_at }` (`web/src/card/api.ts`; bảng `greeting_cards`, file 05). Mẫu thiệp và màu: `web/src/card/templates.ts`.

Cảnh mở thiệp (`web/src/card/scene/EnvelopeScene.tsx`) có các pha: `closed → cracking → rising → lift → unfold → revealed`; người bật "giảm chuyển động" thấy thiệp mở ngay. Kích thước cả cảnh co giãn theo màn hình qua biến CSS `--u`.
