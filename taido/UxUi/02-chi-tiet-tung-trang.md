# 02 — Chi tiết từng trang (web chính — `index.html`, tên miền goldenmemories.vn)

> Mỗi mục: quyền truy cập → mục đích → dữ liệu hiển thị → thao tác → API gọi (kể cả qua component/hook con) → trạng thái toàn cục → chuỗi giao diện hiện có → ghi chú. "API gọi" lấy tự động từ code; mô tả và "dữ liệu hiển thị" được viết tay từ việc đọc trang. Route khai báo trong `web/src/App.tsx` (60 route).

Trạng thái toàn cục (Zustand) dùng chung ở nhiều trang: `useAuthStore` (phiên + `user`, lưu `localStorage` khoá `gm-auth`), `useFamilyStore` (gia đình hiện tại + danh sách thành viên, khoá `gm-family`), `useToastStore` (thông báo nổi), `useNotificationStore` (số chưa đọc), `useGreetingUnreadStore` (số lời chúc chưa đọc, cập nhật mỗi 60 giây), `useHeaderStore` (ảnh bìa panel phải), `useSearchModalStore` (hộp tìm kiếm toàn cục).

---

## Công khai & giới thiệu

### `/` — Cổng vào / Trang giới thiệu (Landing)

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |

**Mục đích.** Khách chưa đăng nhập thấy trang giới thiệu sản phẩm; người đã đăng nhập được chuyển thẳng vào đúng trang chủ theo vai trò.

**Dữ liệu hiển thị.** Nội dung tĩnh (hero, mockup điện thoại, 4 bước, bảng giá rút gọn từ `PLANS`, nhóm thực hiện, chân trang có Facebook/Instagram). Không gọi API ngoài ghi 1 lượt truy cập mỗi phiên.

**Thao tác chính.** Bắt đầu miễn phí / Đăng nhập → `/login`; liên kết tới `/how-it-works`, `/about`, `/pricing`, `/support`, `/privacy`, `/terms`.

**API gọi:** không có (chỉ ghi lượt truy cập).

**Ghi chú.** Logic điều hướng nằm ở `RootRoute` (App.tsx): chưa đăng nhập → Landing; đã đăng nhập chưa có gia đình → `/create-family`; có gia đình → `/home` (con cháu) hoặc `/elder-home` (ông bà).

### `/privacy` — Chính sách bảo mật

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/PublicPrivacyPage.tsx` (198 dòng) |

**Mục đích.** Văn bản pháp lý có mục lục.

**Dữ liệu hiển thị.** Nội dung tĩnh; email hỗ trợ từ `VITE_SUPPORT_EMAIL`.

**Thao tác chính.** Đọc.

**API gọi:** không có.

**Chuỗi giao diện hiện có:** “Pháp lý” · “Cập nhật lần cuối: 6 tháng 10, 2026” · “bảo mật” · “Nội dung”

**Ghi chú.** Cùng khung `PublicLayout` với các trang công khai.

### `/terms` — Điều khoản sử dụng

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/PublicTermsPage.tsx` (243 dòng) |

**Mục đích.** Văn bản pháp lý có mục lục.

**Dữ liệu hiển thị.** Nội dung tĩnh.

**Thao tác chính.** Đọc.

**API gọi:** không có.

**Chuỗi giao diện hiện có:** “Pháp lý” · “Cập nhật lần cuối: 29 tháng 9, 2026” · “sử dụng” · “Nội dung” · “Các hành vi bị cấm bao gồm:”

### `/support` — Hỗ trợ

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/PublicSupportPage.tsx` (262 dòng) |

**Mục đích.** Câu hỏi thường gặp theo danh mục + biểu mẫu liên hệ (mở ứng dụng email).

**Dữ liệu hiển thị.** FAQ tĩnh; form họ tên, email, chủ đề, nội dung.

**Thao tác chính.** Tìm câu hỏi, gửi liên hệ (mailto).

**API gọi:** không có.

**Chuỗi giao diện hiện có:** “Hỗ trợ 24/7” · “hỗ trợ” · “Danh mục” · “Liên hệ” · “Chọn chủ đề...” · “Tìm kiếm câu hỏi...” · “Nguyễn Thị Lan” · “Mô tả chi tiết vấn đề bạn gặp phải để chúng tôi hỗ trợ tốt hơn...”

**Ghi chú.** Không có API gửi phiếu hỗ trợ.

### `/how-it-works` — Cách hoạt động

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/HowItWorksPage.tsx` (271 dòng) |

**Mục đích.** Quy trình 4 bước và tính năng nổi bật.

**Dữ liệu hiển thị.** Nội dung tĩnh.

**Thao tác chính.** CTA bắt đầu.

**API gọi:** không có.

**Thành phần/hook chuyên biệt:** `PhoneMockup`

**Chuỗi giao diện hiện có:** “Hướng dẫn chi tiết” · “hoạt động như thế nào?” · “Quy trình 4 bước” · “Tính năng nổi bật”

### `/about` — Về chúng tôi

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/AboutPage.tsx` (237 dòng) |

**Mục đích.** Câu chuyện, nguồn cảm hứng, giá trị, đội ngũ.

**Dữ liệu hiển thị.** Nội dung tĩnh.

**Thao tác chính.** CTA bắt đầu.

**API gọi:** không có.

**Thành phần/hook chuyên biệt:** `PhoneMockup`

**Chuỗi giao diện hiện có:** “Câu chuyện của chúng tôi” · “Golden Memories” · “Nguồn cảm hứng” · “đã tạo nên tất cả” · “nhanh hơn” · “nhiều hơn” · “Những con người” · “Những gì chúng tôi tin” · “Bắt đầu ngay hôm nay” · “chúng tôi”

### `/pricing` — Bảng giá (công khai)

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/public/PricingPage.tsx` (252 dòng) |

**Mục đích.** Thẻ các gói BASIC / PREMIUM (nổi bật) / FAMILY+, danh sách tính năng, và biểu mẫu liên hệ (mở ứng dụng email — không có API).

**Dữ liệu hiển thị.** `PLANS` trong `config/constants.ts` (giá, dung lượng, số thành viên) — chỉ hiển thị, giá thật tính ở server; form họ tên/email/chủ đề/nội dung.

**Thao tác chính.** Chọn gói (Chọn Basic/Premium/Family+) → đăng nhập/đăng ký; gửi liên hệ qua `mailto`.

**API gọi:** không có.

**Chuỗi giao diện hiện có:** “Gói dịch vụ” · “Lựa chọn gói phù hợp với bạn” · “sẽ tiếp nhận và hỗ trợ bạn.” · “Hoàn tất gửi qua ứng dụng email của bạn, hoặc liên hệ trực tiếp:” · “Họ và tên” · “Chủ đề” · “Nội dung cần hỗ trợ” · “Nguyễn Văn A” · “Mô tả câu hỏi hoặc vấn đề của bạn...”

**Ghi chú.** Cần đồng bộ với `PLAN_META` ở `server/src/routes/subscription.ts`.

### `*` — 404 Không tìm thấy

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/NotFoundPage.tsx` (16 dòng) |

**Mục đích.** Trang báo không tìm thấy, nút về trang chủ.

**Dữ liệu hiển thị.** —

**Thao tác chính.** Về trang chủ.

**API gọi:** không có.

**Chuỗi giao diện hiện có:** “Không tìm thấy trang này” · “Đường dẫn có thể đã bị đổi hoặc không tồn tại.”

---

## Đăng nhập, ghép ông bà & thiết lập ban đầu

### `/login` — Đăng nhập

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/LoginPage.tsx` (203 dòng) |

**Mục đích.** Chọn cách đăng nhập: số điện thoại (OTP), email (OTP + magic link) hoặc Google. Tài khoản mới được tạo tự động, không mật khẩu.

**Dữ liệu hiển thị.** Cờ tính năng từ `/auth/config` (`sms_login_enabled`, `email_login_enabled`, `google_login_enabled`, `google_client_id`) quyết định tab/nút nào hiện.

**Thao tác chính.** Gửi mã SĐT → `/otp`; gửi mã email → `/email-otp`; nút Google đăng nhập ngay.

**API gọi** (5):

- `GET /v1/auth/config`
- `POST /v1/auth/otp/request`
- `POST /v1/auth/email/request`
- `POST /v1/auth/google`
- `GET /v1/families` — qua `usePostLogin`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `GoogleSignInButton`, `usePostLogin`

**Chuỗi giao diện hiện có:** “Xin chào! 👋” · “Chưa có tài khoản? Nhập email — tài khoản sẽ được tạo tự động, không cần mật khẩu.” · “hoặc” · “Đang đăng nhập...” · “Số điện thoại”

**Ghi chú.** Bố cục tách đôi (`AuthSplitLayout`): cột trái thương hiệu, cột phải form. Sau đăng nhập `usePostLogin` quyết định đích đến (xem file 01).

### `/otp` — Nhập mã OTP (SĐT)

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/OTPPage.tsx` (155 dòng) |

**Mục đích.** Nhập mã 6 số gửi qua SMS; có nút gửi lại (chờ 60 giây).

**Dữ liệu hiển thị.** SĐT truyền qua router state; kết quả xác thực trả phiên (`user`, `access_token`, `refresh_token`, `is_new_user`).

**Thao tác chính.** Xác nhận mã; gửi lại mã.

**API gọi** (3):

- `POST /v1/auth/otp/verify`
- `POST /v1/auth/otp/request`
- `GET /v1/families` — qua `usePostLogin`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePostLogin`

**Chuỗi giao diện hiện có:** “Xác nhận mã OTP” · “Mã xác thực đã được gửi đến số” · “Đang xác thực...”

**Ghi chú.** Server giới hạn tần suất gửi/xác thực mã (429).

### `/email-otp` — Nhập mã OTP (Email)

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/EmailOTPPage.tsx` (158 dòng) |

**Mục đích.** Nhập mã 6 số trong email, hoặc bấm link đăng nhập trong cùng email.

**Dữ liệu hiển thị.** Email truyền qua router state; kết quả như `/otp`.

**Thao tác chính.** Xác nhận mã; gửi lại mã.

**API gọi** (3):

- `POST /v1/auth/email/verify`
- `POST /v1/auth/email/request`
- `GET /v1/families` — qua `usePostLogin`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePostLogin`

**Chuỗi giao diện hiện có:** “Kiểm tra email của bạn” · “Mã xác thực đã được gửi đến” · “Đang xác thực...” · “liên kết đăng nhập” · “trong email — không cần nhập mã.”

**Ghi chú.** Mã và magic link dùng 1 lần, hết hạn 10 phút.

### `/verify-email` — Xác thực qua link email

| | |
|---|---|
| Vai trò truy cập | Công khai |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/VerifyEmailPage.tsx` (58 dòng) |

**Mục đích.** Trang đích của magic link `?token=`: tự đăng nhập, hiện trạng thái đang đăng nhập hoặc lỗi.

**Dữ liệu hiển thị.** Token trong query → phiên đăng nhập.

**Thao tác chính.** Tự chạy; lỗi thì có nút quay lại đăng nhập.

**API gọi** (2):

- `POST /v1/auth/email/verify-link`
- `GET /v1/families` — qua `usePostLogin`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePostLogin`

**Chuỗi giao diện hiện có:** “Vui lòng chờ trong giây lát.” · “Không thể đăng nhập”

### `/pair` — Ghép tài khoản ông bà (link/QR)

| | |
|---|---|
| Vai trò truy cập | Công khai (ông bà) |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/PairPage.tsx` (80 dòng) |

**Mục đích.** Ông bà mở link/QR do con cháu tạo (`/pair#t=<token>`) → bấm MỘT nút to để vào thẳng ứng dụng, không email/mật khẩu.

**Dữ liệu hiển thị.** Token đọc từ URL fragment (không gửi lên server/nginx), đọc xong xoá khỏi thanh địa chỉ.

**Thao tác chính.** Một nút duy nhất đổi token lấy phiên. Link dùng 1 lần, hết hạn 24 giờ.

**API gọi** (2):

- `POST /v1/auth/pair/redeem`
- `GET /v1/families` — qua `usePostLogin`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePostLogin`

**Ghi chú.** Phải CHẠM nút mới đổi token (tránh trình xem trước link tự "ăn" mất token). Trang tối giản theo luật UX ông bà.

### `/profile-setup` — Hoàn tất hồ sơ (tài khoản mới)

| | |
|---|---|
| Vai trò truy cập | Đã đăng nhập (router không bọc guard) |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/ProfileSetupPage.tsx` (115 dòng) |

**Mục đích.** Hỏi tên, ảnh đại diện (thêm sau được) và cỡ chữ dễ đọc.

**Dữ liệu hiển thị.** Tên, `font_size` (normal/large/x-large), ảnh.

**Thao tác chính.** Lưu hồ sơ → `/create-family`.

**API gọi** (4):

- `PUT /v1/auth/profile`
- `POST /v1/upload/presigned` — qua `useAvatarUpload`
- `PUT /v1/auth/profile` — qua `useAvatarUpload`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `SetupStepper`, `AvatarUploader`

**Chuỗi giao diện hiện có:** “Bạn tên là gì?” · “Cả nhà sẽ thấy tên và ảnh này. Ảnh có thể thêm sau.” · “Cỡ chữ dễ đọc với bạn” · “Họ và tên” · “Nguyễn Văn A” · “Cỡ chữ”

### `/create-family` — Tạo / tham gia gia đình

| | |
|---|---|
| Vai trò truy cập | Đã đăng nhập, chưa có gia đình |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/CreateFamilyPage.tsx` (101 dòng) |

**Mục đích.** Hai lựa chọn: "Tôi tạo gia đình mới" (đặt tên, trở thành Quản trị) hoặc "Tôi có mã mời sẵn".

**Dữ liệu hiển thị.** Tên gia đình; mã mời 6 ký tự.

**Thao tác chính.** Tạo gia đình → `/welcome` hoặc `/home`; nhập mã → `/join-family`.

**API gọi** (1):

- `POST /v1/families`

**Store:** `useFamilyStore`, `useAuthStore`

**Thành phần/hook chuyên biệt:** `SetupStepper`

**Chuỗi giao diện hiện có:** “Không gian gia đình của bạn” · “Nơi cả nhà cùng lưu ảnh, nhắc ngày giỗ và gửi yêu thương” · “Riêng tư hoàn toàn” · “— chỉ những người được mời mới thấy ảnh, ngày giỗ và sức khoẻ người thân.” · “Tôi tạo gia đình mới” · “Bạn sẽ là Quản trị viên — có thể mời con cháu và thêm ông bà bằng mã riêng” · “Tôi có mã mời sẵn” · “Người thân đã tạo và gửi mã mời cho tôi” · “Tên gia đình” · “Gia đình Nguyễn” · “Ví dụ: Gia đình Nguyễn, Tổ ấm nhỏ họ Trần...”

**Ghi chú.** Dùng nhãn "gia đình" cho nhánh nhỏ; dòng họ là cấp cao hơn (xem `/family-group`).

### `/join-family` — Tham gia bằng mã mời

| | |
|---|---|
| Vai trò truy cập | Đã đăng nhập |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/auth/JoinFamilyPage.tsx` (153 dòng) |

**Mục đích.** Nhập mã 6 ký tự (từ link `?code=`): thử tham gia gia đình trước, nếu không phải mã gia đình thì thử mã dòng họ.

**Dữ liệu hiển thị.** Mã mời; kết quả: gia đình + vai trò (`member_role`).

**Thao tác chính.** Tham gia → trang chủ.

**API gọi** (2):

- `POST /v1/families/join`
- `POST /v1/family-groups/join`

**Store:** `useFamilyStore`, `useAuthStore`

**Thành phần/hook chuyên biệt:** `QrScanner`

**Chuỗi giao diện hiện có:** “Tham gia gia đình” · “Đang tham gia gia đình…” · “Mã mời gia đình” · “Mã gồm 6 ký tự, dùng được cho cả gia đình lẫn dòng họ”

**Ghi chú.** Mã dùng chung cho gia đình và dòng họ.

### `/welcome` — Chào mừng (giới thiệu từng bước)

| | |
|---|---|
| Vai trò truy cập | Đã đăng nhập + có gia đình |
| Guard (router) | RequireAuth → RequireFamily (không có khung `AppLayout`) |
| Tệp nguồn | `web/src/pages/onboarding/WelcomePage.tsx` (148 dòng) |

**Mục đích.** Bốn slide giới thiệu hiện MỘT lần cho mỗi tài khoản/trình duyệt ngay sau khi tạo hoặc vào gia đình: "Chào <tên>! Mừng bạn về <gia đình>" · "Giữ lại từng khoảnh khắc" · "Không quên ngày quan trọng" · "Mời người thân vào nhà".

**Dữ liệu hiển thị.** Tên người dùng + tên gia đình; cờ đã xem lưu `localStorage` (`gm_welcome_seen_v1:<userId>`).

**Thao tác chính.** Tiếp / Quay lại / Bỏ qua → trang chủ.

**API gọi:** không có.

**Store:** `useAuthStore`, `useFamilyStore`

**Chuỗi giao diện hiện có:** “Golden Memories” · “Quay lại” · “Các bước giới thiệu”

**Ghi chú.** Chưa bọc `AppLayout` (toàn màn hình).

### `/getting-started` — Bắt đầu với Golden Memories

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/onboarding/GettingStartedPage.tsx` (358 dòng) |

**Mục đích.** Checklist thiết lập: thêm người thân (tạo tài khoản ông bà), thêm sự kiện, thêm kỷ niệm, bật thông báo, thêm thuốc.

**Dữ liệu hiển thị.** Trạng thái từng bước suy từ thành viên, sự kiện sắp tới, kỷ niệm, lịch thuốc.

**Thao tác chính.** Từng bước có form/nút riêng; "Bỏ qua".

**API gọi** (7):

- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/events/upcoming`
- `GET /v1/families/:fid/memories`
- `GET /v1/health/medications`
- `POST /v1/families/:fid/elders`
- `POST /v1/families/:fid/events`
- `POST /v1/families/:fid/memories`

**Store:** `useFamilyStore`, `useAuthStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Bắt đầu với Golden Memories” · “Hoàn thành thiết lập!” · “Golden Memories đã sẵn sàng giúp gia đình bạn kết nối mỗi ngày.” · “Về trang chủ” · “Bỏ qua” · “Tạo tài khoản” · “Huỷ” · “Thêm sự kiện” · “Tên người thân” · “Ví dụ: Bà Lan” · “Tên sự kiện” · “Sinh nhật Bà Lan, Ngày giỗ ông...” · “Không tạo được tài khoản người thân. Vui lòng thử lại.” · “Đã thêm sự kiện!” · “Không thêm được sự kiện. Vui lòng thử lại.” · “Đã bật thông báo!” · “Trình duyệt đã chặn thông báo. Vào cài đặt trình duyệt để cho phép lại.” · “Server chưa bật thông báo đẩy.”

**Ghi chú.** Hoàn tất hiện màn "Hoàn thành thiết lập!".

---

## Trang chủ theo vai trò

### `/home` — Trang chủ Con cháu

| | |
|---|---|
| Vai trò truy cập | Con cháu / Bố mẹ (ông bà bị chuyển sang `/elder-home`) |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/home/GrandchildHomePage.tsx` (694 dòng) |

**Mục đích.** Bảng tổng quan: chào ngày mới, việc hôm nay, sự kiện sắp tới, ảnh mới, tình hình người thân, thuốc, bước chân, nước, dung lượng.

**Dữ liệu hiển thị.** Sự kiện sắp tới; gói & dung lượng; thành viên; kỷ niệm/ảnh mới; chỉ số sức khỏe hôm nay; thuốc; dashboard ông bà (trạng thái khoẻ/mệt, thuốc hôm nay, sự kiện 7 ngày); dòng họ; lời chúc nhận; nhắc giọng nói hôm nay; "Ngày này năm xưa"; nhiệm vụ hôm nay.

**Thao tác chính.** Làm nhanh (thêm ngày đặc biệt, đăng ảnh, gửi lời chúc), xem chi tiết người thân, nâng cấp khi sắp đầy dung lượng, đổi ảnh bìa/avatar.

**API gọi** (20):

- `GET /v1/families/:fid/events/upcoming`
- `GET /v1/families/:fid/subscription`
- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/memories`
- `GET /v1/health/records/:date`
- `GET /v1/health/medications`
- `GET /v1/families/:fid/dashboard`
- `GET /v1/families/:id`
- `GET /v1/family-groups/:gid`
- `GET /v1/greetings/received`
- `GET /v1/families/:fid/voice-reminder/today` — qua `VoiceReminderCard`
- `GET /v1/families/:fid/memories/on-this-day` — qua `OnThisDayCard`
- `POST /v1/families/:fid/memories` — qua `GettingStartedChecklist`
- `POST /v1/upload/presigned` — qua `useAvatarUpload`
- `PUT /v1/auth/profile` — qua `useAvatarUpload`
- `GET /v1/families/:fid/tasks/today` — qua `useHomeTasks`
- `PUT /v1/families/:fid/tasks/:key/ack` — qua `useHomeTasks`
- `DELETE /v1/families/:fid/tasks/:key/ack` — qua `useHomeTasks`
- `PUT /v1/families/:fid/events/:eid/todos/:tid` — qua `useHomeTasks`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useGreetingUnreadStore`, `useAuthStore`, `useFamilyStore`, `useToastStore`, `useHeaderStore`, `useSearchModalStore`

**Thành phần/hook chuyên biệt:** `VoiceReminderCard`, `OnThisDayCard`, `OnboardingTour`, `GettingStartedChecklist`, `AvatarUploader`, `HeaderBanner`, `TopBar`, `useHomeTasks`, `TodayTasks`

**Chuỗi giao diện hiện có:** “Chào ngày mới” · “Làm nhanh” · “Bấm để xem và nhắn hỏi thăm” · “Hôm nay” · “Việc hôm nay” · “Sắp tới” · “Chưa có ngày đặc biệt nào sắp tới” · “Thêm ngày đặc biệt” · “Ảnh mới” · “Gia đình” · “Chưa có kỷ niệm nào” · “Đăng tấm ảnh đầu tiên để lưu lại khoảnh khắc gia đình” · “Dung lượng” · “Thử lại” · “Người thân hôm nay” · “Chi tiết →” · “Thuốc” · “Chưa có lịch thuốc”

**Ghi chú.** Lần đầu có hướng dẫn tour (`OnboardingTour`). Trang nặng nhất (≈700 dòng, 12+ API song song) — nên cân nhắc ưu tiên nội dung và tải lười khi thiết kế lại. Có checklist "Bắt đầu" (`GettingStartedChecklist`) cho người mới.

### `/notifications` — Trung tâm thông báo

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/notifications/NotificationsPage.tsx` (133 dòng) |

**Mục đích.** Danh sách thông báo trong ứng dụng, đánh dấu đã đọc từng cái hoặc tất cả.

**Dữ liệu hiển thị.** Danh sách thông báo (loại, nội dung, thời gian, đã đọc, đường dẫn đích).

**Thao tác chính.** Mở thông báo (đánh dấu đã đọc + điều hướng); "Đánh dấu tất cả đã đọc".

**API gọi** (3):

- `GET /v1/notifications`
- `POST /v1/notifications/:id/read`
- `POST /v1/notifications/read-all`

**Store:** `useNotificationStore`

**Chuỗi giao diện hiện có:** “Đánh dấu tất cả đã đọc” · “Thông báo” · “Chưa có thông báo nào”

**Ghi chú.** Chuông ở thanh trên (`NotificationBell`) hiển thị số chưa đọc qua `unread-count`.

### `/elder-care` — Chăm sóc người thân

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/family/ElderCarePage.tsx` (208 dòng) |

**Mục đích.** Xem nhanh từng người lớn tuổi trong gia đình hôm nay: thuốc, nước, bước chân, sự kiện sắp tới, trạng thái.

**Dữ liệu hiển thị.** Danh sách thành viên là ông bà + "Hôm nay" của từng người (chỉ khi họ đồng ý chia sẻ sức khoẻ) + sự kiện gia đình sắp tới.

**Thao tác chính.** Gửi lời chúc, quản lý thuốc, thêm người thân.

**API gọi** (3):

- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/members/:uid/today`
- `GET /v1/families/:fid/events/upcoming`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Thử lại” · “Thêm người thân” · “Sự kiện gia đình sắp tới” · “Xem lịch →” · “Đã tắt chia sẻ” · “Thuốc hôm nay” · “Chưa có lịch nhắc thuốc — Thêm ngay →” · “Quản lý thuốc” · “Gửi lời chúc” · “Không tải được thông tin” · “Người thân hôm nay thế nào” · “Thông tin do người thân đồng ý chia sẻ — chỉ con cháu trong gia đình xem được” · “Gia đình chưa có người thân” · “Liều kế tiếp” · “Uống nước” · “Bước chân”

**Ghi chú.** Hiện "Đã tắt chia sẻ" khi ông bà không bật chia sẻ sức khoẻ.

### `/digest` — Bản tin tuần

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/digest/DigestPage.tsx` (82 dòng) |

**Mục đích.** Tóm tắt mỗi Chủ Nhật về người thân và gia đình (uống thuốc, bỏ lỡ, báo trạng thái, kỷ niệm mới, lời chúc đã gửi).

**Dữ liệu hiển thị.** Danh sách bản tin (nguồn `template` hoặc `ai`).

**Thao tác chính.** Đọc; bật/tắt nhận ở Cài đặt.

**API gọi** (1):

- `GET /v1/families/:fid/digests`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Do AI diễn đạt” · “Bản tin tuần” · “Tóm tắt tình hình người thân và gia đình mỗi Chủ Nhật. Chỉ hiển thị cho con cháu.” · “Chưa có bản tin nào” · “Uống thuốc” · “Bỏ lỡ” · “Báo trạng thái” · “Mở ứng dụng” · “Kỷ niệm mới” · “Lời chúc đã gửi”

**Ghi chú.** Có nhãn "Do AI diễn đạt" khi bản tin sinh bằng AI.

### `/elder-home` — Hôm nay (Ông bà)

| | |
|---|---|
| Vai trò truy cập | Ông bà (con cháu vào được bằng URL) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/home/ElderHomePage.tsx` (397 dòng) |

**Mục đích.** Trang phẳng tối giản, mỗi việc một thẻ lớn: hôm nay bác thế nào (Tôi khoẻ / Hơi mệt / Gọi cho tôi), thuốc, nước, đi bộ, sắp tới, gọi điện nhanh, Kể chuyện, Hỏi trợ lý.

**Dữ liệu hiển thị.** "Hôm nay" của chính ông bà: liều thuốc kế tiếp & trạng thái, nước, bước chân, sự kiện sắp tới, nhắc giọng nói, đồng ý chia sẻ sức khoẻ.

**Thao tác chính.** "Đã uống" (cập nhật lạc quan, hoàn lại nếu API lỗi), báo trạng thái, nhập nước/bước chân, gọi người thân, mở Kể chuyện/Trợ lý.

**API gọi** (7):

- `GET /v1/families/:fid/members/:uid/today`
- `GET /v1/families/:id/members`
- `PUT /v1/health/medications/logs/:logId`
- `POST /v1/health/checkin`
- `PUT /v1/health/records/:date`
- `PUT /v1/auth/me/health-sharing` — qua `HealthConsentCard`
- `GET /v1/families/:fid/voice-reminder/today` — qua `VoiceReminderCard`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`, `useGreetingUnreadStore`, `useSyncExternalStore`

**Thành phần/hook chuyên biệt:** `InstallCard`, `HealthConsentCard`, `VoiceReminderCard`

**Chuỗi giao diện hiện có:** “Con cháu đã nhận được thông báo rồi ạ.” · “Đổi” · “Hôm nay bác thế nào?” · “Tôi khỏe” · “Hơi mệt” · “Gọi cho tôi” · “Chưa tải được thông tin hôm nay ạ. Bác kiểm tra mạng rồi thử lại nhé.” · “Thử lại” · “Hôm nay bác đã uống đủ thuốc rồi ạ. Giỏi quá!” · “Đã qua giờ một chút rồi, bác uống ngay nhé.” · “Đã uống” · “Gọi điện nhanh” · “Kể chuyện” · “Bác kể, con cháu nghe lại và giữ làm kỷ niệm” · “Hỏi trợ lý” · “Hỏi lịch, giờ uống thuốc, ngày Âm — hoặc nhờ nhắn con cháu” · “Uống thuốc” · “Uống nước”

**Ghi chú.** Luật bắt buộc: chữ ≥ 18sp, nút ≥ 56×56, 1 chạm = 1 việc, không thanh toán/dung lượng, không hero/gradient/animation rườm rà (xem file 07).

---

## Kỷ niệm & ảnh

### `/photos` — Ảnh của cả nhà

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/photos/PhotosPage.tsx` (262 dòng) |

**Mục đích.** Lưới ảnh theo ngày, cuộn vô hạn; mở trình xem ảnh (zoom, vuốt); từ ảnh sang kỷ niệm hoặc ngày trên lịch.

**Dữ liệu hiển thị.** Ảnh phân trang (id, url, kỷ niệm gốc, ngày).

**Thao tác chính.** Đăng ảnh (tạo kỷ niệm mới), mở kỷ niệm, xem ngày trên lịch.

**API gọi** (2):

- `GET /v1/families/:fid/photos`
- `POST /v1/families/:fid/memories`

**Store:** `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Đăng ảnh” · “Thử lại” · “Đăng ảnh đầu tiên” · “Xem trên lịch” · “Đang tải thêm…” · “Thử tải thêm lần nữa” · “Đã hết ảnh” · “Mở kỷ niệm” · “Xem ngày này trên lịch” · “Ảnh của cả nhà” · “Mọi khoảnh khắc đã đăng, xếp theo ngày” · “Chưa tải được ảnh” · “Chưa có ảnh nào” · “Xem ảnh” · “Đóng” · “Ảnh trước” · “Ảnh sau”

**Ghi chú.** `/memories` đã chuyển hướng về đây (trừ `?person=` còn dùng dòng thời gian cũ).

### `/memories` — Danh sách kỷ niệm (chuyển hướng)

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |

**Mục đích.** `/memories` → chuyển về `/photos`. Riêng `/memories?person=<id>` hiện Dòng thời gian kỷ niệm lọc theo người trên cây.

**Dữ liệu hiển thị.** Với `?person`: danh sách kỷ niệm gắn người đó, lọc theo tháng, sắp xếp.

**Thao tác chính.** Tạo kỷ niệm mới, Năm nhìn lại, bỏ lọc.

**API gọi:** không có.

**Ghi chú.** Component `TimelinePage` chỉ còn phục vụ nhánh `?person=`.

### `/memories/year-review` — Năm nhìn lại

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/timeline/YearInReviewPage.tsx` (143 dòng) |

**Mục đích.** Tổng hợp cuối năm: số kỷ niệm, ảnh, lời chúc, ngày lễ/giỗ và các kỷ niệm nổi bật.

**Dữ liệu hiển thị.** Thống kê năm + kỷ niệm nổi bật.

**Thao tác chính.** Chọn năm, mở kỷ niệm.

**API gọi** (1):

- `GET /v1/families/:fid/year-in-review`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Kỷ niệm nổi bật” · “Tổng hợp những khoảnh khắc cả gia đình đã cùng nhau trải qua” · “Kỷ niệm đã lưu” · “Bức ảnh đã chụp” · “Lời chúc đã gửi” · “Ngày lễ, ngày giỗ”

**Ghi chú.** Chưa có xuất PDF/chia sẻ ra ngoài.

### `/memories/create` — Tạo kỷ niệm (chuyển hướng)

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |

**Mục đích.** Chuyển sang `/calendar/add?tab=memory` giữ nguyên query.

**Dữ liệu hiển thị.** —

**Thao tác chính.** —

**API gọi:** không có.

**Ghi chú.** Chức năng đã gộp vào trang thêm sự kiện.

### `/story` — Kể chuyện (ghi âm)

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên (chủ yếu ông bà) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/timeline/StoryPage.tsx` (69 dòng) |

**Mục đích.** Ba bước, mỗi bước một nút to: Bấm để kể → Dừng lại → Lưu câu chuyện. Văn bản nhận dạng giọng nói luôn cho sửa.

**Dữ liệu hiển thị.** Bản ghi âm + văn bản + metadata nhận dạng; lưu thành kỷ niệm kèm audio.

**Thao tác chính.** Ghi, dừng, lưu (xin presigned → PUT file → ghi metadata).

**API gọi** (4):

- `POST /v1/families/:fid/memories`
- `POST /v1/upload/presigned` — qua `saveStoryAudio`
- `POST /v1/families/:fid/memories/:mid/audio` — qua `saveStoryAudio`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `VoiceRecorder`

**Chuỗi giao diện hiện có:** “Kể chuyện” · “Đã lưu câu chuyện. Cả nhà sẽ nghe lại được.”

**Ghi chú.** Không tự lưu khi chưa bấm Lưu; lời báo lỗi ấm áp (xin quyền micro, hết dung lượng…).

### `/memories/:id` — Chi tiết kỷ niệm

| | |
|---|---|
| Vai trò truy cập | Thành viên được xem (theo phạm vi `family`/`group`) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/timeline/MemoryDetailPage.tsx` (506 dòng) |

**Mục đích.** Xem kỷ niệm: thư viện ảnh, mô tả, người được gắn, ghi âm kể chuyện, cảm xúc, bình luận; sửa/xoá theo quyền.

**Dữ liệu hiển thị.** Kỷ niệm (tiêu đề, mô tả, ngày, địa điểm, ảnh bìa, phạm vi), ảnh, bình luận, cảm xúc, audio + transcript, người gắn từ cây dòng họ, gói/dung lượng.

**Thao tác chính.** Thả cảm xúc, bình luận (chỉ con cháu), tải thêm ảnh, xoá ảnh/kỷ niệm (không hiện cho ông bà), sửa tiêu đề/mô tả (có gợi ý AI nếu bật), gửi lời chúc, gắn người.

**API gọi** (19):

- `GET /v1/families/:fid/memories/:mid`
- `GET /v1/families/:fid/subscription`
- `GET /v1/families/:fid/memories/:mid/comments`
- `POST /v1/families/:fid/memories/:mid/reaction`
- `POST /v1/families/:fid/memories/:mid/comments`
- `DELETE /v1/families/:fid/memories/:mid/comments/:cid`
- `POST /v1/upload/presigned`
- `POST /v1/families/:fid/memories/:mid/photos`
- `DELETE /v1/families/:fid/memories/:mid/photos/:pid`
- `DELETE /v1/families/:fid/memories/:mid`
- `PATCH /v1/families/:fid/memories/:mid/audio/:aid` — qua `MemoryAudioSection`
- `DELETE /v1/families/:fid/memories/:mid/audio/:aid` — qua `MemoryAudioSection`
- `GET /v1/auth/config` — qua `MemoryEditCard`
- `POST /v1/families/:fid/memories/:mid/ai/suggest` — qua `MemoryEditCard`
- `PATCH /v1/families/:fid/memories/:mid` — qua `MemoryEditCard`
- `GET /v1/families/:fid/memories/:mid/persons` — qua `MemoryPeopleSection`
- `PUT /v1/families/:fid/memories/:mid/persons` — qua `MemoryPeopleSection`
- `GET /v1/auth/config` — qua `useAppConfig`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `MemoryAudioSection`, `MemoryEditCard`, `MemoryPeopleSection`

**Chuỗi giao diện hiện có:** “Gửi lời chúc” · “Thư viện ảnh” · “Tải ảnh lên” · “Chọn ảnh tải lên” · “Bình luận” · “Gửi” · “Xoá” · “Xoá kỷ niệm” · “Tải lên bởi” · “Xóa ảnh” · “Không tìm thấy kỷ niệm” · “Kỷ niệm có thể đã bị xoá hoặc bạn không có quyền xem.” · “Chưa có bức ảnh nào trong kỷ niệm này” · “Viết bình luận cho kỷ niệm này...” · “Ảnh trước” · “Ảnh sau” · “Xoá ảnh” · “Đã tạo kỷ niệm! Hãy thêm ngay những bức ảnh đầu tiên 📸”

**Ghi chú.** Quyền thao tác gom ở `utils/memoryPermissions.ts` (khớp server).

---

## Lịch & sự kiện

### `/calendar` — Lịch (Dương + Âm) 

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/calendar/CalendarPage.tsx` (703 dòng) |

**Mục đích.** Lịch tháng song song Dương/Âm với sự kiện, ngày giỗ, lễ, ảnh kỷ niệm, chấm thuốc và lời chúc; nhảy tới ngày; tìm kiếm.

**Dữ liệu hiển thị.** Sự kiện trong khoảng, kỷ niệm theo khoảng ngày, chấm "có thuốc", chấm "có lời chúc".

**Thao tác chính.** Thêm ngày đặc biệt, thêm ảnh, xoá sự kiện, mở chi tiết, gửi lời chúc nhân dịp.

**API gọi** (6):

- `GET /v1/families/:fid/memories/by-range`
- `GET /v1/families/:fid/medications/calendar-dots`
- `GET /v1/greetings/calendar-dots`
- `GET /v1/families/:fid/events`
- `POST /v1/families/:fid/memories`
- `DELETE /v1/families/:fid/events/:eid`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Tìm” · “Thêm ngày đặc biệt” · “Nhảy tới ngày” · “Chưa có ngày đặc biệt nào ở đây.” · “Trống” · “Thêm ảnh” · “Ngày này chưa có gì. Bấm “Thêm ngày đặc biệt” hoặc “Thêm ảnh” nhé.” · “Hôm nay” · “Quản lý những ngày đặc biệt” · “Sinh nhật, ngày giỗ, lễ Tết và ảnh kỷ niệm — tất cả ở một nơi” · “Trước” · “Lời chúc” · “Xoá sự kiện”

**Ghi chú.** Trang lớn nhất (≈700 dòng). Ngày lễ truyền thống tự thêm, không sửa được.

### `/calendar/add` — Thêm ngày đặc biệt / kỷ niệm

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên (theo gói) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/calendar/AddEventPage.tsx` (218 dòng) |

**Mục đích.** Form thêm sự kiện (tên, ngày dương hoặc âm, tháng nhuận, lặp lại, nhắc trước) hoặc, với `?tab=memory`, thêm kỷ niệm kèm ảnh.

**Dữ liệu hiển thị.** Danh sách sự kiện hiện có (để kiểm tra giới hạn gói theo tháng).

**Thao tác chính.** Lưu; "Nâng cấp gói" khi chạm giới hạn.

**API gọi** (2):

- `GET /v1/families/:fid/events`
- `POST /v1/families/:fid/events`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Nâng cấp gói” · “để tạo thêm.” · “Ngày” · “Âm lịch:” · “Lặp lại” · “Tháng nhuận” · “Nhắc trước” · “Hủy” · “Lưu” · “Thêm ngày đặc biệt” · “Chỉ cần tên, kiểu lặp lại và nhắc trước” · “Tên ngày đặc biệt” · “Sinh nhật mẹ, giỗ ông nội…” · “Ngày dương lịch” · “Ngày âm” · “Tháng âm”

**Ghi chú.** Hai tab: sự kiện / kỷ niệm.

### `/calendar/upcoming` — Sự kiện sắp tới

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/calendar/UpcomingEventsPage.tsx` (137 dòng) |

**Mục đích.** Danh sách sự kiện, ngày giỗ chạp sắp tới có bộ lọc; xuất `.ics`.

**Dữ liệu hiển thị.** Sự kiện sắp tới (`days_until`).

**Thao tác chính.** Lọc, thêm, xuất lịch `.ics`, mở chi tiết.

**API gọi** (2):

- `GET /v1/families/:fid/events/upcoming`
- `GET /v1/families/:fid/calendar.ics`

**Store:** `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Bộ lọc:” · “Thêm ngày đặc biệt” · “ngày nữa” · “Sự kiện sắp tới” · “Danh sách sự kiện, ngày giỗ chạp trong gia đình” · “Thảnh thơi rồi!” · “Đã tải file .ics — mở file để nhập vào Google/Outlook/Apple Calendar.” · “Không thể xuất lịch. Vui lòng thử lại.”

### `/calendar/search` — Tìm sự kiện

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/calendar/SearchEventsPage.tsx` (105 dòng) |

**Mục đích.** Tìm sự kiện theo tên trong cả gia đình.

**Dữ liệu hiển thị.** Kết quả tìm kiếm.

**Thao tác chính.** Gõ từ khoá.

**API gọi** (1):

- `GET /v1/families/:fid/events/search`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Nhập từ khoá để tìm sự kiện trong cả gia đình.” · “Tìm sự kiện” · “Tìm theo tên, ví dụ: giỗ, sinh nhật, họp...” · “Nhập từ khoá, ví dụ” · “Không tìm thấy”

**Ghi chú.** Khác với tìm kiếm toàn cục (Ctrl/⌘-K, `GlobalSearchModal`).

### `/calendar/event/:id` — Chi tiết sự kiện

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/calendar/EventDetailPage.tsx` (429 dòng) |

**Mục đích.** Một sự kiện: danh sách việc cần làm (có mẫu gợi ý), người được mời, kỷ niệm đã gắn, lời chúc cho sự kiện; xuất `.ics`; xoá.

**Dữ liệu hiển thị.** Sự kiện, việc cần làm (todos), người mời (invitees + trạng thái), kỷ niệm gắn, lời chúc theo sự kiện.

**Thao tác chính.** Thêm/sửa/xoá việc & người mời, dùng mẫu, thêm ảnh, gửi lời chúc, xuất .ics, xoá (trừ ngày lễ tự thêm).

**API gọi** (15):

- `GET /v1/families/:fid/events/:eid`
- `GET /v1/families/:fid/events/:eid/todos`
- `GET /v1/families/:fid/events/:eid/invitees`
- `GET /v1/families/:fid/memories`
- `GET /v1/families/:fid/greetings/by-event/:eid`
- `POST /v1/families/:fid/memories`
- `POST /v1/families/:fid/events/:eid/todos`
- `POST /v1/families/:fid/events/:eid/todos/apply-template`
- `PUT /v1/families/:fid/events/:eid/todos/:tid`
- `DELETE /v1/families/:fid/events/:eid/todos/:tid`
- `POST /v1/families/:fid/events/:eid/invitees`
- `PUT /v1/families/:fid/events/:eid/invitees/:iid`
- `DELETE /v1/families/:fid/events/:eid/invitees/:iid`
- `DELETE /v1/families/:fid/events/:eid`
- `GET /v1/families/:fid/events/:eid/ics`

**Store:** `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Quay lại Lịch” · “Về trang Lịch” · “Gửi lời chúc” · “Riêng tư” · “Đây là ngày lễ truyền thống được thêm tự động — không thể chỉnh sửa.” · “+ Dùng mẫu” · “Chưa có việc nào. Thêm mới hoặc dùng danh sách mẫu gợi ý.” · “Thêm” · “Chưa có ai trong danh sách mời.” · “Thêm ảnh” · “Chưa có kỷ niệm nào được gắn” · “Sau sự kiện, hãy lưu lại những khoảnh khắc gia đình.” · “Lời chúc cho sự kiện này” · “Xoá sự kiện” · “Không tìm thấy sự kiện” · “Thêm việc cần làm...” · “Thêm người cần mời...” · “Đã tải file .ics — mở file để thêm vào Google/Outlook/Apple Calendar.”

---

## Lời chúc & trợ lý

### `/assistant` — Trợ lý hỏi–đáp

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên (chủ yếu ông bà) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/assistant/AssistantPage.tsx` (171 dòng) |

**Mục đích.** Hỏi về lịch, giờ uống thuốc, ngày Âm — hoặc nhờ nhắn con cháu. Trả lời bằng chữ ≥ 22px VÀ đọc thành tiếng; có câu hỏi mẫu chạm một lần.

**Dữ liệu hiển thị.** Câu hỏi/trả lời (không dùng LLM — trả lời theo dữ liệu thật); cảnh báo nguy hiểm kèm nút Gọi 115.

**Thao tác chính.** Chạm câu hỏi mẫu / gõ / nói; "Nghe lại"; đồng ý để nhắn con cháu.

**API gọi** (2):

- `POST /v1/assistant/ask`
- `POST /v1/assistant/forward`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Hỏi” · “Bác chạm vào câu hỏi mẫu:” · “Con đang tìm câu trả lời…” · “Nghe lại” · “Hỏi trợ lý” · “Hỏi về lịch, giờ uống thuốc, ngày Âm — hoặc nhờ con nhắn con cháu” · “Hoặc gõ câu hỏi ở đây” · “Câu hỏi” · “Câu trả lời của trợ lý” · “Chưa hỏi được. Bác kiểm tra mạng rồi thử lại nhé.” · “Con chưa nghe rõ. Bác nói lại hoặc chạm câu hỏi bên dưới nhé.” · “Chưa nhắn được. Bác gọi điện cho con cháu giúp con nhé.”

**Ghi chú.** Không bao giờ tư vấn liều thuốc, chẩn đoán hay hứa chữa.

### `/greetings` — Lời chúc — danh sách trò chuyện

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/greetings/GreetingsPage.tsx` (180 dòng) |

**Mục đích.** Danh sách hội thoại 1–1 và nhóm "Cả nhà" với số tin chưa đọc; gửi nhanh nhân dịp.

**Dữ liệu hiển thị.** Hội thoại (người, tin cuối, thời gian, chưa đọc).

**Thao tác chính.** Mở chat; "Chúc nhân dịp…"; mời người thân khi gia đình chưa có ai.

**API gọi** (1):

- `GET /v1/families/:fid/conversations`

**Store:** `useAuthStore`, `useFamilyStore`, `useGreetingUnreadStore`

**Chuỗi giao diện hiện có:** “Chúc nhân dịp…” · “Gửi nhanh” · “Thử lại” · “Cả nhà” · “Chưa có ai để trò chuyện” · “Mời người thân vào gia đình để bắt đầu gửi lời chúc và chia sẻ khoảnh khắc.” · “Mời người thân” · “Lời chúc” · “Nhắn tin, gửi ảnh và yêu thương cho người thân” · “Chưa tải được” · “Danh sách trò chuyện”

**Ghi chú.** Số chưa đọc cũng hiện ở menu bên trái (polling `useGreetingUnreadPolling`).

### `/greetings/send` — Soạn lời chúc

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/greetings/SendGreetingPage.tsx` (325 dòng) |

**Mục đích.** Chọn người nhận, chọn mẫu lời chúc (ấm áp/vui/trang trọng) hoặc nhờ AI soạn nháp, gửi; tuỳ chọn lưu thành kỷ niệm.

**Dữ liệu hiển thị.** Danh sách thành viên, mẫu lời chúc, nháp AI.

**Thao tác chính.** Gửi lời chúc, lưu thành kỷ niệm.

**API gọi** (6):

- `GET /v1/families/:id/members`
- `GET /v1/greetings/templates`
- `POST /v1/families/:fid/greetings`
- `POST /v1/families/:fid/memories`
- `GET /v1/auth/config` — qua `GreetingDraftPanel`
- `POST /v1/families/:fid/greetings/draft` — qua `GreetingDraftPanel`

**Store:** `useFamilyStore`, `useAuthStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `GreetingDraftPanel`

**Chuỗi giao diện hiện có:** “Đã gửi thành công!” · “Người thân sẽ nhận được lời chúc của bạn.” · “Lưu thành kỷ niệm” · “Đang tải danh sách thành viên…” · “💡 Chọn mẫu lời chúc nhanh” · “👵 Người thân” · “🧑 Con cháu” · “Gửi lời chúc” · “Gửi những thông điệp yêu thương, ấm áp tới người thân yêu” · “Nội dung lời chúc *” · “Hãy viết những lời chúc đong đầy yêu thương...”

**Ghi chú.** Nháp AI chỉ khi gia đình bật AI.

### `/greetings/family` — Chat cả nhà

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/greetings/ChatPage.tsx` (319 dòng) |

**Mục đích.** Luồng trò chuyện chung của cả gia đình (broadcast).

**Dữ liệu hiển thị.** Tin nhắn nhóm (văn bản, ảnh, cảm xúc).

**Thao tác chính.** Gửi, gửi ảnh, thả cảm xúc, đánh dấu đã đọc.

**API gọi** (12):

- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/greetings/family-thread`
- `GET /v1/families/:fid/members/:uid/greetings`
- `POST /v1/families/:fid/greetings/family-thread/read`
- `POST /v1/families/:fid/members/:uid/greetings/read`
- `GET /v1/families/:fid/conversations`
- `POST /v1/families/:fid/greetings/broadcast`
- `POST /v1/families/:fid/greetings`
- `PUT /v1/greetings/:gid/react`
- `GET /v1/greetings/templates` — qua `ChatComposer`
- `POST /v1/upload/presigned` — qua `ChatComposer`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useGreetingUnreadStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `ChatBubble`, `ChatComposer`

**Chuỗi giao diện hiện có:** “Hồ sơ” · “Gia đình chưa có ai khác” · “Mời người thân vào gia đình để cùng nhắn tin và chia sẻ lời chúc.” · “Mời người thân” · “Gõ vài chữ bên dưới, hoặc bấm ✨ để chọn lời chúc có sẵn.” · “Quay lại danh sách” · “Xem ảnh” · “Đóng”

**Ghi chú.** Dùng chung component `ChatPage` với chat 1–1.

### `/greetings/:userId` — Chat 1–1

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/greetings/ChatPage.tsx` (319 dòng) |

**Mục đích.** Cuộc trò chuyện với một thành viên; xem hồ sơ người đó.

**Dữ liệu hiển thị.** Tin nhắn hai chiều (văn bản, ảnh, mẫu), cảm xúc, trạng thái đọc.

**Thao tác chính.** Gửi, chọn mẫu ✨, gửi ảnh, xem ảnh, thả cảm xúc.

**API gọi** (12):

- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/greetings/family-thread`
- `GET /v1/families/:fid/members/:uid/greetings`
- `POST /v1/families/:fid/greetings/family-thread/read`
- `POST /v1/families/:fid/members/:uid/greetings/read`
- `GET /v1/families/:fid/conversations`
- `POST /v1/families/:fid/greetings/broadcast`
- `POST /v1/families/:fid/greetings`
- `PUT /v1/greetings/:gid/react`
- `GET /v1/greetings/templates` — qua `ChatComposer`
- `POST /v1/upload/presigned` — qua `ChatComposer`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useGreetingUnreadStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `ChatBubble`, `ChatComposer`

**Chuỗi giao diện hiện có:** “Hồ sơ” · “Gia đình chưa có ai khác” · “Mời người thân vào gia đình để cùng nhắn tin và chia sẻ lời chúc.” · “Mời người thân” · “Gõ vài chữ bên dưới, hoặc bấm ✨ để chọn lời chúc có sẵn.” · “Quay lại danh sách” · “Xem ảnh” · “Đóng”

---

## Sức khoẻ

### `/health` — Tổng quan sức khoẻ

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên (dữ liệu của chính mình) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/health/HealthDashboardPage.tsx` (309 dòng) |

**Mục đích.** Bảng chỉ số hôm nay: uống thuốc, bước chân, nước, cân nặng/BMI và xu hướng.

**Dữ liệu hiển thị.** Hồ sơ sức khoẻ hôm nay, chuỗi ngày gần đây, thuốc hôm nay, lịch sử BMI.

**Thao tác chính.** Đi tới Bước chân / Nước / Thuốc / BMI.

**API gọi** (4):

- `GET /v1/health/records/:date`
- `GET /v1/health/records`
- `GET /v1/health/medications/today`
- `GET /v1/health/bmi-records`

**Store:** `useAuthStore`

**Chuỗi giao diện hiện có:** “Hôm nay” · “Uống thuốc hôm nay” · “Không có lịch” · “Hoàn thành” · “Bước chân” · “Nâng cấp để theo dõi” · “Nước uống” · “Cân nặng” · “Chưa có BMI” · “Chỉ số cơ thể” · “Cập nhật →” · “Xu hướng cân nặng” · “Theo dõi Sức khỏe”

**Ghi chú.** Tính năng nâng cao theo gói (nhãn "Nâng cấp để theo dõi").

### `/health/steps` — Bước chân

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/health/StepsPage.tsx` (162 dòng) |

**Mục đích.** Nhập bước chân/phút vận động hôm nay, mục tiêu, lịch sử.

**Dữ liệu hiển thị.** Bản ghi sức khoẻ theo ngày.

**Thao tác chính.** Lưu dữ liệu vận động.

**API gọi** (3):

- `GET /v1/health/records`
- `GET /v1/health/records/:date`
- `PUT /v1/health/records/:date`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePlanGate`, `UpgradePrompt`

**Chuỗi giao diện hiện có:** “phút” · “Đã lưu dữ liệu vận động” · “Lưu dữ liệu vận động” · “Bước chân hôm nay” · “Đếm bước chân để rèn luyện tim mạch và tăng cường sức dẻo dai” · “Số bước đi hôm nay” · “Mục tiêu bước đi”

### `/health/water` — Uống nước

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/health/WaterTrackerPage.tsx` (183 dòng) |

**Mục đích.** Thêm nhanh lượng nước, theo dõi tiến độ trong ngày.

**Dữ liệu hiển thị.** Bản ghi sức khoẻ theo ngày.

**Thao tác chính.** Thêm nhanh ml.

**API gọi** (3):

- `GET /v1/health/records`
- `GET /v1/health/records/:date`
- `PUT /v1/health/records/:date`

**Store:** `useAuthStore`, `useFamilyStore`

**Thành phần/hook chuyên biệt:** `usePlanGate`, `UpgradePrompt`

**Chuỗi giao diện hiện có:** “Thêm nhanh lượng nước uống” · “Nước uống hôm nay” · “Uống đủ nước để duy trì sức khoẻ và năng lượng mỗi ngày” · “Cung cấp đủ nước để duy trì năng lượng và thanh lọc cơ thể”

### `/health/medications` — Quản lý uống thuốc

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/health/MedicationPage.tsx` (662 dòng) |

**Mục đích.** Lịch thuốc, nhật ký uống hôm nay, tỉ lệ tuân thủ; thêm thuốc thủ công hoặc quét đơn thuốc bằng ảnh.

**Dữ liệu hiển thị.** Thuốc (tên, liều, khung giờ, ngày bắt đầu, tổng số liều, ghi chú, ảnh), nhật ký (`taken/skipped/pending/missed`), tuân thủ N ngày.

**Thao tác chính.** Thêm/sửa/xoá thuốc, đánh dấu đã uống/bỏ qua, quét đơn (OCR) rồi xác nhận từng thuốc.

**API gọi** (12):

- `GET /v1/health/medications/adherence`
- `GET /v1/health/medications/today`
- `GET /v1/health/medications`
- `PUT /v1/health/medications/logs/:logId`
- `POST /v1/upload/presigned`
- `POST /v1/health/medications`
- `PUT /v1/health/medications/:id`
- `DELETE /v1/health/medications/:id`
- `POST /v1/health/prescriptions/scan-image`
- `POST /v1/health/prescriptions/:scanId/confirm`
- `GET /v1/auth/config` — qua `useAppConfig`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `useAppConfig`

**Chuỗi giao diện hiện có:** “Thêm” · “Nâng cấp lên BASIC” · “để thêm không giới hạn.” · “Tuân thủ uống thuốc” · “Hôm nay” · “Hoàn thành” · “Đã uống” · “Bỏ lỡ” · “Thêm lịch thuốc đầu tiên” · “Ảnh đơn thuốc *” · “Ảnh chỉ dùng để nhận dạng thuốc, không lưu trên hồ sơ sức khỏe.” · “Hủy” · “Kiểm tra và sửa lại nếu cần trước khi lưu lịch uống thuốc.” · “Không còn thuốc nào. Hủy bỏ hoặc thêm thủ công.” · “Quản lý uống thuốc” · “Lên lịch nhắc nhở uống thuốc và theo dõi tiến độ của gia đình” · “Chưa có lịch uống thuốc nào” · “Thêm lịch uống thuốc mới”

**Ghi chú.** Gói Free giới hạn số thuốc ("Nâng cấp lên BASIC").

### `/health/bmi` — Chỉ số BMI

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/health/BMIPage.tsx` (586 dòng) |

**Mục đích.** Nhập chiều cao/cân nặng, xem BMI, thang đo, TDEE, mục tiêu và xu hướng.

**Dữ liệu hiển thị.** Hồ sơ cơ thể (users: weight/height/bmi), lịch sử `bmi_records`, bản ghi sức khoẻ.

**Thao tác chính.** Tính, lưu, đặt mục tiêu, đổi ảnh.

**API gọi** (9):

- `GET /v1/health/records`
- `GET /v1/health/bmi-records`
- `GET /v1/health/records/:date`
- `PUT /v1/auth/profile`
- `POST /v1/upload/presigned`
- `POST /v1/health/calculate`
- `POST /v1/health/bmi-records`
- `PUT /v1/health/records/:date`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Đổi ảnh” · “Chỉ số dưới đây được tính riêng cho bạn” · “Chỉ dùng để tính TDEE chính xác hơn, không lưu vào hồ sơ” · “Chỉ số BMI của bạn” · “Cân nặng hiện tại” · “so với lần trước” · “Không thay đổi” · “Lượng calo cần để duy trì cân nặng hiện tại” · “Thang đo BMI tiêu chuẩn” · “Thiếu” · “Bình thường” · “Thừa cân” · “Béo phì” · “Đã lưu — cân nặng/chiều cao thay đổi, cập nhật hồ sơ” · “Kết quả đã được lưu tự động” · “Xu hướng cân nặng” · “Lưu” · “Hủy”

**Ghi chú.** Kết quả tự lưu.

---

## Gia đình, dòng họ & cây phả hệ

### `/family-group` — Gia đình / Dòng họ

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/FamilyGroupPage.tsx` (415 dòng) |

**Mục đích.** Trung tâm gia đình: dòng họ và các nhánh, thành viên, mã mời + QR, thêm ông bà, "Người thân cả họ hôm nay", thống kê; tạo/tham gia dòng họ.

**Dữ liệu hiển thị.** Dòng họ, các gia đình nhỏ, thành viên + vai trò, mã mời, danh sách gia đình của tôi.

**Thao tác chính.** Sao chép/chia sẻ mã & QR, thêm nhánh, thêm ông bà, rời gia đình, tạo/tham gia dòng họ, mở cây, xem thống kê.

**API gọi** (7):

- `GET /v1/family-groups/:gid`
- `GET /v1/families/:id`
- `POST /v1/family-groups`
- `GET /v1/family-groups/:gid/families`
- `DELETE /v1/families/:fid/members/me`
- `GET /v1/families`
- `GET /v1/auth/config` — qua `useAppConfig`

**Store:** `useFamilyStore`, `useAuthStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `useAppConfig`, `PairQr`

**Chuỗi giao diện hiện có:** “Tạo dòng họ mới” · “Bạn sẽ là Trưởng họ, mời các gia đình khác tham gia bằng mã” · “Tôi có mã dòng họ” · “Nhập mã do Trưởng họ gửi để tham gia” · “Thử lại” · “Cây gia đình” · “Thêm nhánh mới” · “Xem thống kê” · “Mời con cháu vào gia đình” · “Sao chép” · “Chia sẻ” · “Thêm ông bà →” · “Mã QR tham gia dòng họ” · “ngay lập tức.” · “Mã không hết hạn cho đến khi bạn tạo mã mới.” · “Người thân cả họ hôm nay thế nào” · “Các nhánh gia đình” · “Trước”

**Ghi chú.** ADR-0014 gộp "Dòng họ" và "Thành viên" ra khỏi Cài đặt.

### `/family-group/members/:userId` — Hồ sơ thành viên

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/MemberProfilePage.tsx` (215 dòng) |

**Mục đích.** Một thành viên: sức khoẻ hôm nay, lời chúc qua lại, kỷ niệm đã đăng.

**Dữ liệu hiển thị.** Thành viên, "Hôm nay", kỷ niệm, lời chúc 2 người.

**Thao tác chính.** Gửi lời chúc.

**API gọi** (4):

- `GET /v1/families/:id/members`
- `GET /v1/families/:fid/members/:uid/today`
- `GET /v1/families/:fid/memories`
- `GET /v1/families/:fid/members/:uid/greetings`

**Store:** `useFamilyStore`, `useAuthStore`

**Chuỗi giao diện hiện có:** “Về trang Dòng họ” · “Gửi lời chúc” · “Sức khỏe hôm nay” · “Chưa có dữ liệu sức khỏe hôm nay.” · “Lời chúc qua lại” · “Chưa có lời chúc nào giữa 2 người.” · “Kỷ niệm đã đăng” · “Không tìm thấy thành viên” · “Thuốc hôm nay” · “Liều kế tiếp” · “Uống nước” · “Bước chân”

### `/family-group/add-elder` — Thêm người thân (ông bà)

| | |
|---|---|
| Vai trò truy cập | Quản trị gia đình |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/settings/AddElderPage.tsx` (185 dòng) |

**Mục đích.** Tạo hộ tài khoản ông bà (không cần email/SĐT) và nhận link/QR ghép một lần.

**Dữ liệu hiển thị.** Gói & giới hạn thành viên, danh sách thành viên.

**Thao tác chính.** Tạo người thân (+ SĐT liên hệ tuỳ chọn) → hiện link/QR; cấp lại link.

**API gọi** (4):

- `GET /v1/families/:fid/subscription`
- `GET /v1/subscriptions/plans`
- `GET /v1/families/:id/members`
- `POST /v1/families/:fid/elders`

**Store:** `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `PairingShare`

**Chuỗi giao diện hiện có:** “Quay lại” · “Đưa mã bên dưới cho người thân để đăng nhập trên điện thoại của họ.” · “Trong khi chờ người thân quét mã, bạn có thể chuẩn bị sẵn:” · “Gói hiện tại đã đủ chỗ nên chưa thêm được người thân. Hãy nâng cấp gói để thêm.” · “Xem các gói” · “Chỉ quản trị viên gia đình mới thêm được người thân” · “Thêm người thân” · “Tạo sẵn tài khoản — người thân chỉ cần quét mã, không cần email hay mật khẩu” · “Tên người thân” · “Ví dụ: Bà Lan” · “Để con cháu gọi nhanh khi cần. Không dùng để đăng nhập.”

**Ghi chú.** Chặn khi đủ chỗ theo gói → "Xem các gói".

### `/family-group/create-branch` — Thêm gia đình nhỏ (nhánh)

| | |
|---|---|
| Vai trò truy cập | Quản trị dòng họ |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/CreateFamilyBranchPage.tsx` (110 dòng) |

**Mục đích.** Tạo thêm một nhánh trong dòng họ.

**Dữ liệu hiển thị.** Tên nhánh.

**Thao tác chính.** Tạo.

**API gọi** (3):

- `GET /v1/families/:id`
- `GET /v1/family-groups/:gid`
- `POST /v1/family-groups/:gid/families`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Quay lại” · “Hủy bỏ” · “Tạo gia đình nhỏ” · “Bạn không có quyền tạo nhánh mới” · “Thêm gia đình nhỏ” · “Tạo 1 nhánh mới trong dòng họ” · “Tên gia đình nhỏ *” · “Gia đình chú Hùng”

### `/family-group/elders-today` — Người thân cả họ hôm nay

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/GroupEldersTodayPage.tsx` (148 dòng) |

**Mục đích.** Tình hình ông bà toàn dòng họ (đã đồng ý chia sẻ): thuốc, nước, bước chân.

**Dữ liệu hiển thị.** Danh sách ông bà + "Hôm nay".

**Thao tác chính.** Gửi lời chúc.

**API gọi** (2):

- `GET /v1/family-groups/:gid/elders/today`
- `GET /v1/families/:id`

**Store:** `useFamilyStore`, `useAuthStore`

**Chuỗi giao diện hiện có:** “Về trang chủ” · “Thử lại” · “Gửi lời chúc” · “Màn này dành cho Con cháu” · “Không tải được thông tin” · “Người thân cả họ hôm nay thế nào” · “Gồm mọi người thân đã đồng ý chia sẻ — nhánh mình và nhánh khác cùng dòng họ” · “Chưa có người thân nào chia sẻ” · “Thuốc hôm nay” · “Liều kế tiếp” · “Uống nước” · “Bước chân”

### `/family-group/stats` — Thống kê dòng họ

| | |
|---|---|
| Vai trò truy cập | Trưởng họ |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/GroupStatsPage.tsx` (113 dòng) |

**Mục đích.** So sánh hoạt động giữa các nhánh: thành viên, người thân, kỷ niệm, sự kiện.

**Dữ liệu hiển thị.** Chỉ số toàn họ và từng nhánh.

**Thao tác chính.** Xem.

**API gọi** (2):

- `GET /v1/family-groups/:gid/stats`
- `GET /v1/families/:id`

**Store:** `useFamilyStore`

**Chuỗi giao diện hiện có:** “Thử lại” · “Toàn dòng họ” · “Nhánh” · “Thành viên” · “Người thân” · “Kỷ niệm” · “Sự kiện” · “Chỉ Trưởng họ mới xem được trang này” · “Không tải được thống kê” · “Thống kê dòng họ” · “So sánh hoạt động giữa các nhánh” · “Dòng họ chưa có nhánh nào”

### `/family-tree` — Cây dòng họ

| | |
|---|---|
| Vai trò truy cập | Thành viên dòng họ (cờ `family_tree`) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/FamilyTreePage.tsx` (424 dòng) |

**Mục đích.** Sơ đồ phả hệ có kéo/zoom, tìm người, thêm người thân ngay trên thẻ, xuất/in, nhập hàng loạt.

**Dữ liệu hiển thị.** Cây (nút, cạnh cha–con, hôn nhân; tối đa 500 nút), người của tôi, các nhánh.

**Thao tác chính.** Bấm một người → +Cha mẹ/+Vợ chồng/+Con/+Anh chị em; xuất GEDCOM/in; nhập nhiều người.

**API gọi** (24):

- `GET /v1/auth/config`
- `GET /v1/family-groups/:gid/tree`
- `GET /v1/family-groups/:gid/me/person`
- `GET /v1/family-groups/:gid/families`
- `GET /v1/family-groups/:gid/persons/:pid`
- `POST /v1/family-groups/:gid/persons/bootstrap`
- `GET /v1/family-groups/:gid/persons` — qua `TreeToolbar`
- `GET /v1/family-groups/:gid/persons/:pid` — qua `PersonQuickPanel`
- `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId` — qua `PersonQuickPanel`
- `GET /v1/family-groups/:gid/persons` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/parents` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/unions` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-parent` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-child` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-spouse` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-sibling` — qua `AddRelativeModal`
- `GET /v1/family-groups/:gid/me/person` — qua `ElderTreeView`
- `GET /v1/family-groups/:gid/tree` — qua `ElderTreeView`
- `POST /v1/upload/presigned` — qua `PersonForm`
- `PATCH /v1/family-groups/:gid/persons/:pid` — qua `PersonForm`
- `POST /v1/family-groups/:gid/persons` — qua `PersonForm`
- `GET /v1/family-groups/:gid/export/tree` — qua `ExportDialog`
- `GET /v1/family-groups/:gid/export/gedcom` — qua `ExportDialog`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `TreeCanvas`, `TreeToolbar`, `PersonQuickPanel`, `AddRelativeModal`, `ElderTreeView`, `PersonForm`, `ExportDialog`

**Chuỗi giao diện hiện có:** “Về trang Gia đình” · “Tạo / tham gia gia đình” · “Xuất / In” · “Thêm nhiều người” · “Thử lại” · “Thêm cả nhà vào cây” · “Hoặc nhập nhiều người cùng lúc” · “Chỉ thêm một người” · “Bấm vào một người” · “, rồi bấm” · “+ Cha mẹ, + Vợ/chồng, + Con” · “hoặc” · “+ Anh chị em” · “hiện ngay dưới thẻ để thêm người thân.” · “Đã hiểu” · “để xem thông tin và biết mình gọi người đó là gì.” · “Thêm người thân:” · “sau khi bấm vào một người, dùng các nút”

**Ghi chú.** Người đang sống bị che theo quyền xem. Menu hiện "Soon" khi cờ tắt.

### `/family-tree/people/:pid` — Hồ sơ một người trên cây

| | |
|---|---|
| Vai trò truy cập | Thành viên dòng họ |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/PersonProfilePage.tsx` (397 dòng) |

**Mục đích.** Thông tin, xưng hô ("Bạn gọi người này là…"), cha mẹ/vợ chồng/con, kỷ niệm & sự kiện gắn, lịch sử sửa, khôi phục.

**Dữ liệu hiển thị.** Người, họ hàng, kỷ niệm/sự kiện gắn, lịch sử.

**Thao tác chính.** Sửa, thêm người thân nhanh, nhận nút, liên kết tài khoản, xoá/khôi phục.

**API gọi** (34):

- `GET /v1/family-groups/:gid/persons/:pid`
- `GET /v1/family-groups/:gid/persons/:pid/relatives`
- `GET /v1/family-groups/:gid/me/person`
- `GET /v1/families/:fid/persons/:pid/memories`
- `GET /v1/families/:fid/persons/:pid/events`
- `GET /v1/family-groups/:gid/claims`
- `GET /v1/family-groups/:gid/persons/:pid/history`
- `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId`
- `GET /v1/family-groups/:gid/families`
- `GET /v1/families/:id/members`
- `POST /v1/family-groups/:gid/persons/:pid/restore`
- `PATCH /v1/family-groups/:gid/persons/:pid/parents/:parentId`
- `DELETE /v1/family-groups/:gid/persons/:pid/link-user`
- `POST /v1/family-groups/:gid/persons/:pid/claim`
- `POST /v1/family-groups/:gid/claims/:cid/approve`
- `POST /v1/family-groups/:gid/claims/:cid/reject`
- `PUT /v1/family-groups/:gid/persons/:pid/link-user`
- `GET /v1/family-groups/:gid/persons/:pid/invite`
- `DELETE /v1/family-groups/:gid/persons/:pid`
- `DELETE /v1/family-groups/:gid/persons/:pid/parents/:parentId`
- `DELETE /v1/family-groups/:gid/unions/:uid`
- `PATCH /v1/family-groups/:gid/unions/:uid`
- `GET /v1/auth/config` — qua `useAppConfig`
- `POST /v1/upload/presigned` — qua `PersonForm`
- `PATCH /v1/family-groups/:gid/persons/:pid` — qua `PersonForm`
- `POST /v1/family-groups/:gid/persons` — qua `PersonForm`
- `GET /v1/family-groups/:gid/persons` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/parents` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/unions` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-parent` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-child` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-spouse` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-sibling` — qua `AddRelativeModal`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `useAppConfig`, `PersonForm`, `AddRelativeModal`, `AddRelativeMenu`

**Chuỗi giao diện hiện có:** “Về cây dòng họ” · “Người này đã được xoá khỏi cây.” · “Khôi phục” · “Về cây” · “Đây là bạn” · “† Đã mất” · “Có tài khoản” · “Bạn gọi người này là” · “Người này gọi bạn là” · “Xem trên cây” · “Sửa” · “Giới tính” · “Ngày sinh” · “Ngày mất” · “Ngày giỗ” · “Nơi an táng” · “Một số thông tin của người đang sống được ẩn theo cài đặt riêng tư.” · “Thêm người thân nhanh”

### `/family-tree/build` — Dựng cây gia đình (trình hướng dẫn)

| | |
|---|---|
| Vai trò truy cập | Quản trị |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/family/BuildTreePage.tsx` (159 dòng) |

**Mục đích.** Các bước: đưa thành viên vào cây → nối quan hệ → nhập thêm → rà soát.

**Dữ liệu hiển thị.** Gia đình trong dòng họ, tình trạng cây (health).

**Thao tác chính.** Từng bước; "Hoàn tất — xem cây".

**API gọi** (14):

- `GET /v1/family-groups/:gid/tree/health`
- `GET /v1/family-groups/:gid/families`
- `POST /v1/family-groups/:gid/persons/bootstrap`
- `GET /v1/family-groups/:gid/persons/:pid`
- `GET /v1/auth/config` — qua `useAppConfig`
- `POST /v1/family-groups/:gid/persons/import` — qua `BulkPasteImport`
- `POST /v1/family-groups/:gid/import/gedcom` — qua `GedcomImport`
- `GET /v1/family-groups/:gid/persons` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/parents` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/unions` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-parent` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-child` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-spouse` — qua `AddRelativeModal`
- `POST /v1/family-groups/:gid/persons/:pid/add-sibling` — qua `AddRelativeModal`

**Store:** `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `useAppConfig`, `BulkPasteImport`, `GedcomImport`, `AddRelativeModal`

**Chuỗi giao diện hiện có:** “Về cây dòng họ” · “Đưa những người đang dùng ứng dụng vào cây” · “Đưa thành viên vào cây” · “Nối quan hệ” · “+ Cha/Mẹ” · “+ Vợ/Chồng” · “+ Con” · “Nhập thêm” · “Rà soát” · “Không có.” · “— cha/mẹ” · “Làm mới” · “Hoàn tất — xem cây” · “Quay lại” · “Bước tiếp” · “Cây gia đình sắp ra mắt” · “Chưa có dòng họ” · “Chưa dùng được trình dựng cây”

### `/dev/tree-preview` — Xem trước cây (chỉ dev)

| | |
|---|---|
| Vai trò truy cập | Chỉ môi trường dev |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/dev/TreePreviewPage.tsx` (37 dòng) |

**Mục đích.** Công cụ nội bộ.

**Dữ liệu hiển thị.** Dữ liệu giả.

**Thao tác chính.** —

**API gọi** (2):

- `GET /v1/family-groups/:gid/persons/:pid` — qua `PersonQuickPanel`
- `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId` — qua `PersonQuickPanel`

**Thành phần/hook chuyên biệt:** `TreeCanvas`, `PersonQuickPanel`

**Ghi chú.** Không xuất hiện ở production.

---

## Cài đặt, gói & thanh toán

### `/subscription/result` — Kết quả thanh toán

| | |
|---|---|
| Vai trò truy cập | Công khai (router) — cần phiên để đọc giao dịch |
| Guard (router) | Không bọc guard ở router |
| Tệp nguồn | `web/src/pages/subscription/PaymentResultPage.tsx` (260 dòng) |

**Mục đích.** Trang trả về sau thanh toán PayOS: hiện đã kích hoạt gói, số tiền, người nhận, nội dung chuyển khoản; cho thử lại/kiểm tra lại.

**Dữ liệu hiển thị.** Giao dịch (`status`, `plan`, `amount`, thông tin chuyển khoản QR).

**Thao tác chính.** Kiểm tra lại, mở trang PayOS, về trang chủ.

**API gọi** (1):

- `GET /v1/families/:fid/transactions/:txid`

**Store:** `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `PairQr`

**Chuỗi giao diện hiện có:** “đã được kích hoạt cho gia đình bạn.” · “Số tiền” · “Người nhận” · “Nội dung” · “Mở trang thanh toán PayOS” · “Về trang chủ” · “Thử lại” · “Kiểm tra lại” · “Không sao chép được. Hãy nhập nội dung chuyển khoản thủ công.”

**Ghi chú.** Dành cho con cháu (ông bà không bao giờ thấy luồng thanh toán).

### `/settings` — Cài đặt

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên (ông bà thấy bản rút gọn) |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/settings/SettingsPage.tsx` (217 dòng) |

**Mục đích.** Thẻ hồ sơ (bấm vào → `/settings/profile`), các công tắc, rồi danh sách theo nhóm. Con cháu: Tài khoản (Hồ sơ, Gói đăng ký + badge gói, Lịch sử giao dịch) · Gia đình (Dòng họ, Người thân hôm nay thế nào) · Ứng dụng (Chính sách bảo mật, Điều khoản, Hỗ trợ, Đăng xuất) · Vùng nguy hiểm (Xoá tài khoản). Ông bà chỉ có: Hồ sơ cá nhân, Đăng xuất, Xoá tài khoản.

**Dữ liệu hiển thị.** Người dùng, gia đình hiện tại + gói, cờ AI gia đình, cờ bản tin tuần, đồng ý chia sẻ sức khoẻ, trạng thái thông báo đẩy.

**Thao tác chính.** Bật/tắt: thông báo đẩy (con cháu), chia sẻ sức khoẻ (mọi người), bản tin tuần (con cháu), AI gia đình (con cháu/quản trị); đăng xuất; xoá tài khoản (hộp xác nhận).

**API gọi** (7):

- `POST /v1/auth/logout`
- `DELETE /v1/auth/me`
- `PUT /v1/auth/me/health-sharing` — qua `HealthSharingToggle`
- `GET /v1/families/:fid/ai-settings` — qua `AiSettingsCard`
- `PUT /v1/families/:fid/ai-settings` — qua `AiSettingsCard`
- `GET /v1/digest/settings` — qua `DigestToggle`
- `PUT /v1/digest/settings` — qua `DigestToggle`

**Store:** `useAuthStore`, `useFamilyStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `PushToggle`, `HealthSharingToggle`, `AiSettingsCard`, `DigestToggle`

**Chuỗi giao diện hiện có:** “Golden Memories v1.0.0” · “Cài đặt” · “Quản lý tài khoản cá nhân, thông tin gia đình và cấu hình ứng dụng” · “Xoá tài khoản?”

**Ghi chú.** Đăng xuất và Xoá tài khoản được tách thành hai nhóm khác nhau để tránh bấm nhầm (ghi chú trong code). Ông bà không thấy gói/giao dịch/quản lý thành viên.

### `/settings/profile` — Hồ sơ cá nhân

| | |
|---|---|
| Vai trò truy cập | Mọi thành viên |
| Guard (router) | RequireAuth → RequireFamily → `AppLayout` (sidebar + thanh trên + panel phải) |
| Tệp nguồn | `web/src/pages/settings/ProfilePage.tsx` (169 dòng) |

**Mục đích.** Sửa họ tên, ngày sinh, cỡ chữ hiển thị (normal/large/x-large), đổi ảnh đại diện; xem SĐT; mục "Chỉ số sức khỏe".

**Dữ liệu hiển thị.** Người dùng (`name`, `birth_date`, `font_size`, `avatar_url`, `phone`).

**Thao tác chính.** Lưu thay đổi; đổi ảnh (nén client + presigned upload).

**API gọi** (4):

- `PUT /v1/auth/profile`
- `POST /v1/upload/presigned` — qua `useAvatarUpload`
- `PUT /v1/auth/profile` — qua `useAvatarUpload`
- `PUT /v1/upload/:filename` — qua `putToPresignedUrl (fetch tới upload_url)`

**Store:** `useAuthStore`, `useToastStore`

**Thành phần/hook chuyên biệt:** `AvatarUploader`

**Chuỗi giao diện hiện có:** “Chỉ số sức khỏe” · “Số điện thoại” · “Cỡ chữ hiển thị” · “Lưu thay đổi” · “Hồ sơ cá nhân” · “Cập nhật tên hiển thị và cỡ chữ phù hợp với bạn” · “Họ và tên” · “Ngày sinh”

**Ghi chú.** Cỡ chữ áp dụng toàn app qua thuộc tính `data-font-scale` trên `<html>`.

### `/subscription` — Gói dịch vụ gia đình

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/subscription/PlansPage.tsx` (263 dòng) |

**Mục đích.** Chọn/nâng/hạ gói; cảnh báo khi vượt giới hạn thành viên.

**Dữ liệu hiển thị.** Gói hiện tại, dung lượng, cờ thanh toán.

**Thao tác chính.** Chọn gói → thanh toán; xem lịch sử.

**API gọi** (2):

- `GET /v1/families/:fid/subscription`
- `GET /v1/auth/config`

**Store:** `useFamilyStore`, `useAuthStore`

**Chuỗi giao diện hiện có:** “Tính năng này không khả dụng.” · “Lịch sử giao dịch” · “/ tháng” · “Sắp ra mắt” · “Mặc định” · “. Vui lòng xóa bớt” · “thành viên trước.” · “Đóng” · “, vượt giới hạn” · “Huỷ” · “Gói dịch vụ gia đình”

**Ghi chú.** Nhãn "Sắp ra mắt" khi chưa bật thanh toán (beta: mọi gia đình có hạn mức FAMILY+).

### `/subscription/payment` — Thanh toán

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/subscription/PaymentPage.tsx` (108 dòng) |

**Mục đích.** Chọn phương thức (chuyển khoản MB Bank/PayOS QR) và thanh toán.

**Dữ liệu hiển thị.** Gói & số tiền.

**Thao tác chính.** Thanh toán → trang PayOS → `/subscription/result`.

**API gọi** (1):

- `POST /v1/subscriptions/checkout`

**Store:** `useFamilyStore`, `useAuthStore`, `useToastStore`

**Chuỗi giao diện hiện có:** “Tính năng này không khả dụng.” · “Phương thức thanh toán” · “🔒 Giao dịch được mã hoá và bảo mật” · “Thanh toán” · “Hoàn tất nâng cấp gói lưu trữ cho gia đình”

### `/subscription/history` — Lịch sử giao dịch

| | |
|---|---|
| Vai trò truy cập | Con cháu |
| Guard (router) | RequireAuth → RequireFamily → RequireNotElder (ông bà bị chuyển sang `/elder-home`) |
| Tệp nguồn | `web/src/pages/subscription/TransactionHistoryPage.tsx` (83 dòng) |

**Mục đích.** Toàn bộ giao dịch nâng cấp gói của gia đình.

**Dữ liệu hiển thị.** Giao dịch (plan, số tiền, trạng thái, thời gian).

**Thao tác chính.** Xem.

**API gọi** (1):

- `GET /v1/families/:fid/transactions`

**Store:** `useFamilyStore`, `useAuthStore`

**Chuỗi giao diện hiện có:** “Tính năng này không khả dụng.” · “Lịch sử giao dịch” · “Toàn bộ giao dịch nâng cấp gói của gia đình” · “Chưa có giao dịch nào”
