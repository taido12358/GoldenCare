# 04 — Tham chiếu API

> Trích xuất tự động từ `server/src/routes/*.ts` (tên route, middleware, trường `req.body`/`req.query`, mã lỗi, dạng `res.json`) rồi đối chiếu với lời gọi của web (`web/src/services`, trang, hook, component). **197 endpoint**. Dạng đầy đủ của dữ liệu trả về xem file 06 (kiểu client) và 05 (bảng DB). Nguồn sự thật vẫn là code; spec OpenAPI cũ ở `docs/api/openapi/openapi.yaml` (93 thao tác, viết 2026-09-05) đã lỗi thời so với danh sách này.

## Quy ước chung

- **Gốc URL:** `https://api.goldenmemories.vn/v1` (web gọi qua `VITE_API_BASE_URL`). Tệp tải lên phục vụ ở `/static/...`.
- **Bọc phản hồi:** thành công `{ "success": true, "data": … }`; lỗi `{ "success": false, "error": "<câu tiếng Việt hiển thị được>" }` (cây dòng họ có thể thêm `errors: string[]`). Mã HTTP thường dùng: 400 (thiếu/không hợp lệ), 401, 403, 404, 409, 413, 429 (rate-limit), 501 (tính năng tắt).
- **Xác thực:** header `Authorization: Bearer <access_token>`. Access token mặc định 7 ngày, refresh token 30 ngày (tài khoản ông bà ghép bằng link có thời hạn phiên riêng). Khi 401 web tự gọi `POST /auth/token/refresh` một lần rồi thử lại; refresh hỏng → đăng xuất. Tài khoản bị khoá (`is_locked`) bị chặn trong ≤ 30 giây.
- **Phiên đăng nhập:** các endpoint đăng nhập trả `data: issueSession(...)` = `{ user, access_token, refresh_token, is_new_user }` (`user` là bản an toàn: id, name, phone/email, role, avatar_url, font_size, …; xem `User` trong file 06).
- **Phân biệt nền tảng:** web luôn gửi `X-Platform: web` (thống kê admin). Mọi thao tác ghi thành công làm web xoá bộ nhớ đệm trang (`clearPageCache`).
- **Phân trang:** danh sách ảnh/kỷ niệm/thông báo/người dùng dùng `page`+`limit` (có `limit` tối đa 50–100); hội thoại chat dùng con trỏ `before_id`/`after_id` (≤ 50).
- **Ngày giờ:** ngày dùng `YYYY-MM-DD`; lịch Âm lưu song song `lunar_month`, `lunar_day`, `is_leap_month`; ngày trên cây dòng họ có thể thiếu (`YYYY`, `YYYY-MM`).
- **Tải ảnh/âm thanh:** 3 bước — `POST /upload/presigned` (xin URL) → `PUT` nhị phân tới `upload_url` (kèm Bearer) → gọi API ghi metadata (vd. `POST …/memories/:mid/photos`). Ảnh luôn được nén ở client trước (thumbnail 200px + bản đầy đủ 1080px); tối đa 15 MB/tệp.
- **Hiệu lực theo gói:** nhiều endpoint kiểm tra giới hạn gói (dung lượng, số thành viên, số sự kiện/tháng); khi `PAYMENTS_ENABLED` tắt (beta) mọi gia đình có hạn mức FAMILY+.
- **Cờ tính năng công khai:** `GET /auth/config` trả `sms_login_enabled`, `email_login_enabled`, `google_login_enabled`, `google_client_id`, `payments_enabled`, `family_tree`, `family_tree_beta`, `ai`. Web dùng để ẩn/hiện form đăng nhập, mục "Cây gia đình" (hiện "Soon" khi tắt), thanh toán và các nút AI.

## Mục lục

- A. Xác thực & phiên — 16 endpoint
- B. Gia đình (nhánh nhỏ) & thành viên — 11 endpoint
- C. Dòng họ — 7 endpoint
- D. Cây dòng họ (phả hệ) — 41 endpoint
- E. Kỷ niệm, ảnh & tải lên — 21 endpoint
- F. Lịch & sự kiện — 24 endpoint
- G. Lời chúc & trò chuyện — 15 endpoint
- H. Sức khoẻ, thuốc & BMI — 20 endpoint
- I. Gói & thanh toán — 6 endpoint
- J. Thông báo & đẩy — 8 endpoint
- K. Hôm nay, tìm kiếm, tổng hợp & trợ lý — 15 endpoint
- L. Thiệp yêu thương (guiyeuthuong.goldenmemories.vn) — 3 endpoint
- M. Quản trị hệ thống (admin.html) — 8 endpoint
- N. Hệ thống & thống kê — 2 endpoint

---

## A. Xác thực & phiên

### `GET /v1/auth/config`

- **Mô tả:** cờ tính năng công khai cho client (web ẩn/hiện form đăng nhập tương ứng).
- **Quyền:** Công khai (không cần đăng nhập)
- **Trả về:** `{ success: true, data: { sms_login_enabled: SMS_LOGIN_ENABLED, email_login_enabled: isEmailEnabled(), google_login_enabled: !!process.env.GOOGLE_CLIENT_ID, google_client_id: process.env.GOOGLE_CLIENT_ID || '', payments_enabled: PA`
- **Trang dùng:** `/login`, `/memories/:id`, `/greetings/send`, `/health/medications`, `/family-group`, `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`, `/subscription`, `Khung ứng dụng (mọi trang sau đăng nhập)`, `Thiệp: /dang-nhap`

### `POST /v1/auth/otp/request`

- **Quyền:** rate-limit (otpRequestLimiter)
- **Body:** `phone`
- **Trả về:** `{ success: true, data: { message: 'OTP đã gửi', expires_in_seconds: 600 } }`
- **Lỗi:** `400: phone là bắt buộc` · `400: Số điện thoại không hợp lệ` · `501: Đăng nhập bằng số điện thoại chưa khả dụng. Vui lòng dùng email hoặc Google.`
- **Trang dùng:** `/login`, `/otp`

### `POST /v1/auth/otp/verify`

- **Quyền:** rate-limit (otpVerifyLimiter)
- **Body:** `phone`, `otp_code`
- **Trả về:** `{ success: true, data: await issueSession(user, isNewUser) }`
- **Lỗi:** `400: phone và otp_code là bắt buộc` · `429: Quá nhiều lần thử sai. Vui lòng đợi 1 giờ rồi thử lại.` · `400: OTP không đúng hoặc đã hết hạn`
- **Trang dùng:** `/otp`

### `POST /v1/auth/email/request`

- **Mô tả:** sinh mã 6 số + token cho magic link, gửi cả hai qua email.
- **Quyền:** rate-limit (emailRequestLimiter)
- **Body:** `email`
- **Trả về:** `{ success: true, data: { message: 'Đã gửi email', expires_in_seconds: 600 } }`
- **Lỗi:** `400: Email không hợp lệ` · `500: Server chưa cấu hình gửi email` · `429: Vui lòng đợi ${retry_after_seconds} giây trước khi gửi lại.` · `500: Không gửi được email. Vui lòng thử lại sau.`
- **Trang dùng:** `/login`, `/email-otp`, `Thiệp: /dang-nhap`

### `POST /v1/auth/email/verify`

- **Mô tả:** xác thực bằng mã OTP người dùng nhập.
- **Quyền:** rate-limit (emailVerifyLimiter)
- **Body:** `email`, `otp_code`
- **Trả về:** `{ success: true, data: await issueSession(user, isNewUser) }`
- **Lỗi:** `400: email và otp_code là bắt buộc` · `429: Quá nhiều lần thử sai. Vui lòng đợi 1 giờ rồi thử lại.` · `400: Mã không đúng hoặc đã hết hạn`
- **Trang dùng:** `/email-otp`, `Thiệp: /dang-nhap`

### `POST /v1/auth/email/verify-link`

- **Mô tả:** xác thực bằng token trong magic link (không cần nhập mã).
- **Quyền:** rate-limit (emailVerifyLimiter)
- **Body:** `token`
- **Trả về:** `{ success: true, data: await issueSession(user, isNewUser) }`
- **Lỗi:** `400: token là bắt buộc` · `400: Liên kết không hợp lệ hoặc đã hết hạn`
- **Trang dùng:** `/verify-email`

### `POST /v1/auth/google`

- **Mô tả:** đăng nhập bằng Google Identity Services (ID token, không phải Gmail API). Frontend lấy `credential` (ID token JWT) từ nút "Sign in with Google" rồi gửi lên đây để xác minh.
- **Quyền:** rate-limit (googleLoginLimiter)
- **Body:** `credential`
- **Trả về:** `{ success: true, data: await issueSession(user, isNewUser) }`
- **Lỗi:** `400: credential là bắt buộc` · `500: Server chưa cấu hình GOOGLE_CLIENT_ID` · `401: Token Google không hợp lệ` · `409: Email này đã được dùng cho một tài khoản khác`
- **Trang dùng:** `/login`, `Thiệp: /dang-nhap`

### `POST /v1/auth/token/refresh`

- **Quyền:** rate-limit (refreshLimiter)
- **Body:** `refresh_token`
- **Trả về:** `{ success: true, data: { access_token: newAccess, refresh_token: newRefresh } }`
- **Lỗi:** `400: refresh_token là bắt buộc` · `401: Refresh token không hợp lệ` · `401: User không tồn tại` · `403: Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`, `Thiệp: phiên`

### `GET /v1/auth/me`

- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { user: safeUser(user) } }`
- **Lỗi:** `404: User không tồn tại`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`, `Thiệp: phiên`

### `PUT /v1/auth/me/health-sharing`

- **Mô tả:** { share: boolean; scope?: 'family'|'group' } — người dùng TỰ quyết định có cho gia đình xem/nhận thông báo về sức khỏe của mình không (thuốc, nước, bước chân, lần hoạt động cuối). Chỉ đặt cho CHÍNH…
- **Quyền:** Đăng nhập
- **Body:** `share`, `scope`
- **Trả về:** `{ success: true, data: { share_health: share, health_consent_at: at.toISOString(), health_share_scope: row?.health_share_scope ?? 'family' } }`
- **Lỗi:** `400: share phải là true hoặc false`
- **Trang dùng:** `/elder-home`, `/settings`

### `PUT /v1/auth/profile`

- **Mô tả:** `role` (grandchild/parent/elder) quyết định toàn bộ giao diện tối giản + ẩn thanh toán cho Ông bà — trước đây route này cho tự đổi `role` bất cứ lúc nào không giới hạn, đủ để 1 tài khoản elder tự đặt…
- **Quyền:** Đăng nhập
- **Body:** `name`, `role`, `font_size`, `avatar_url`, `birth_date`, `header_mode`, `header_preset`, `header_photo_url`
- **Trả về:** `{ success: true, data: { user: safeUser(user!) } }`
- **Lỗi:** `400: header_mode không hợp lệ` · `400: header_preset không hợp lệ` · `400: Ảnh header phải là ảnh đã tải lên Golden Memories` · `400: Chọn ảnh header trước` · `400: role không hợp lệ`
- **Trang dùng:** `/profile-setup`, `/home`, `/health/bmi`, `/settings/profile`

### `POST /v1/auth/logout`

- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { message: 'Đã đăng xuất' } }`
- **Trang dùng:** `/settings`, `Khung ứng dụng (mọi trang sau đăng nhập)`

### `DELETE /v1/auth/me`

- **Mô tả:** người dùng tự xoá tài khoản (PDPD / yêu cầu của cửa hàng ứng dụng). Body: { confirm: 'DELETE' } (chống gọi nhầm). Thiết kế: KHÔNG xoá cứng dòng `users` — nhiều bảng nội dung chung của gia đình…
- **Quyền:** Đăng nhập
- **Body:** `confirm`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá tài khoản' } }`
- **Lỗi:** `400: Thiếu xác nhận xoá tài khoản`
- **Trang dùng:** `/settings`

### `POST /v1/families/:fid/elders`

- **Mô tả:** tạo tài khoản ông bà (do con cháu quản lý) + link ghép đầu tiên.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole + rate-limit (createElderLimiter)
- **Body:** `name`, `contact_phone`
- **Path:** `:fid`
- **Trả về:** `[201] { success: true, data: { elder: { id: elderId, member_id: memberId, name, contact_phone: contactPhone }, pairing } }`
- **Lỗi:** `400: Tên người thân là bắt buộc (tối đa 100 ký tự)` · `400: Số điện thoại liên hệ không hợp lệ`
- **Trang dùng:** `/getting-started`, `/family-group/add-elder`

### `POST /v1/families/:fid/elders/:uid/pairing`

- **Mô tả:** cấp LẠI link (mất máy, link hết hạn). Link cũ chưa dùng bị thu hồi; revoke_sessions=true còn đăng xuất ông bà khỏi mọi máy đang dùng.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole + rate-limit (createElderLimiter)
- **Body:** `revoke_sessions`
- **Path:** `:fid`, `:uid`
- **Trả về:** `{ success: true, data: { pairing } }`
- **Lỗi:** `404: Không tìm thấy tài khoản người thân do bạn quản lý trong gia đình này`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `POST /v1/auth/pair/redeem`

- **Mô tả:** { token } — đổi link 1 lần lấy phiên đăng nhập. Công khai (ông bà chưa đăng nhập).
- **Quyền:** rate-limit (redeemLimiter)
- **Body:** `token`
- **Trả về:** `{ success: true, data: out.session }`
- **Lỗi:** `401: Mã không hợp lệ hoặc đã hết hạn. Nhờ con cháu tạo mã mới nhé.` · `403: Tài khoản đã bị khóa. Vui lòng liên hệ con cháu.`
- **Trang dùng:** `/pair`

---

## B. Gia đình (nhánh nhỏ) & thành viên

### `POST /v1/families`

- **Mô tả:** tạo 1 gia đình nhỏ ĐỘC LẬP (chưa thuộc dòng họ nào có sẵn). ADR-0011: mọi `families` bắt buộc có `family_group_id` (NOT NULL từ migration 026) — route này tự tạo kèm 1 `family_groups` mới 1-1 (giống…
- **Quyền:** Đăng nhập
- **Body:** `name`
- **Trả về:** `[201] { success: true, data: { family: family ? hideStorageIfElder(family, creator?.role) : family } }`
- **Lỗi:** `400: Tên gia đình là bắt buộc`
- **Trang dùng:** `/create-family`

### `POST /v1/families/join`

- **Quyền:** Đăng nhập + rate-limit (joinFamilyLimiter)
- **Body:** `invite_code`
- **Trả về:** `{ success: true, data: { family: full ? hideStorageIfElder(full, myRole) : full, member_role: myRole } }`
- **Lỗi:** `400: invite_code là bắt buộc` · `404: Mã mời không hợp lệ hoặc đã hết hạn` · `400: Bạn đã là thành viên của nhóm này rồi`
- **Trang dùng:** `/join-family`

### `GET /v1/families`

- **Mô tả:** Fallback storage_limit_bytes trước đây hardcode 1GB ở đây nhưng 2GB ở _getFamilyWithStorage() bên dưới — 2 route trả 2 con số khác nhau cho CÙNG 1 gia đình (chưa có bản ghi subscriptions) tuỳ gọi qua…
- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { families: rows.map(r => hideStorageIfElder(r, r.my_role)) } }`
- **Trang dùng:** `/login`, `/otp`, `/email-otp`, `/verify-email`, `/pair`, `/family-group`, `Khung ứng dụng (mọi trang sau đăng nhập)`

### `GET /v1/families/:id`

- **Mô tả:** chỉ thành viên của chính gia đình đó mới xem được.
- **Quyền:** Đăng nhập
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { family: { ...hideStorageIfElder(family, member.role), group_role: groupMember?.role ?? null } } }`
- **Lỗi:** `403: Bạn không thuộc gia đình này` · `404: Không tìm thấy gia đình`
- **Trang dùng:** `/home`, `/family-group`, `/family-group/create-branch`, `/family-group/elders-today`, `/family-group/stats`

### `GET /v1/families/:id/members`

- **Mô tả:** chỉ thành viên của chính gia đình đó mới xem được (tên/SĐT/avatar của toàn bộ thành viên là dữ liệu cá nhân, không được lộ cho người ngoài gia đình).
- **Quyền:** Đăng nhập
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { members } }`
- **Lỗi:** `403: Bạn không thuộc gia đình này`
- **Trang dùng:** `/home`, `/elder-care`, `/getting-started`, `/elder-home`, `/greetings/send`, `/greetings/family`, `/greetings/:userId`, `/family-group/members/:userId`, `/family-group/add-elder`, `/family-tree/people/:pid`

### `POST /v1/families/:fid/invite-code/regenerate`

- **Mô tả:** chỉ admin. Mã mời trước đây vĩnh viễn và không thể thu hồi (rủi ro bảo mật tích luỹ theo thời gian nếu mã bị lộ) — cho phép admin tạo mã mới, mã cũ ngay lập tức mất hiệu lực (không còn khớp bản ghi…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { invite_code: inviteCode } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `PUT /v1/families/:fid/members/:mid`

- **Mô tả:** chỉ admin của CHÍNH gia đình đó mới đổi được vai trò.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole
- **Body:** `role`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { message: 'Cập nhật vai trò thành công' } }`
- **Lỗi:** `400: Vai trò không hợp lệ` · `400: Đây là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi đổi vai trò này` · `404: Không tìm thấy thành viên`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `DELETE /v1/families/:fid/members/me`

- **Mô tả:** tự rời gia đình. - Non-admin (member/elder): luôn được rời. - Admin mà còn thành viên khác: phải chỉ định admin mới trước. - Admin mà là người duy nhất: rời = xoá gia đình (family orphan tránh được…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { message: 'Đã rời gia đình' } }`
- **Lỗi:** `404: Bạn không thuộc gia đình này` · `400: Bạn là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi rời gia đình`
- **Trang dùng:** `/family-group`

### `DELETE /v1/families/:fid/members/:mid`

- **Mô tả:** chỉ admin của CHÍNH gia đình đó mới xoá được thành viên.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá thành viên' } }`
- **Lỗi:** `400: Đây là quản trị viên duy nhất — hãy chỉ định người khác làm quản trị trước khi xoá`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/families/:fid/engagement-insight`

- **Mô tả:** nhắc nhẹ admin gia đình "cháu nào lâu chưa gửi lời chúc/ghé thăm" (Giai đoạn D, mục 13 của docs/project/ui-ux-upgrade-plan.md). Chỉ admin xem được (không phải thông tin ai cũng cần thấy); chỉ tính…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { members } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/families/:fid/dashboard`

- **Mô tả:** Family Dashboard: tổng hợp trạng thái gia đình Trả về: trạng thái sức khỏe ông bà, thời gian hoạt động cuối, thuốc hôm nay, sự kiện 7 ngày tới
- **Quyền:** Đăng nhập
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { elder: elder ? { user_id: elder.user_id, name: elder.name, last_active_at: elder.last_active_at, health_status: elder.health_status as 'healthy'|'tired'|'call_me'|null, health_status_at: elder.health_statu`
- **Lỗi:** `403: Không phải thành viên`
- **Trang dùng:** `/home`

---

## C. Dòng họ

### `POST /v1/family-groups`

- **Mô tả:** tạo 1 dòng họ mới. Người tạo trở thành group_admin (trưởng họ). Không tự tạo gia đình nhỏ nào — dòng họ có thể chưa có nhánh nào cho tới khi gọi POST /:gid/families (hoặc gộp các gia đình nhỏ đã tồn…
- **Quyền:** Đăng nhập
- **Body:** `name`
- **Trả về:** `[201] { success: true, data: { group_role: 'group_admin', family_group: group ? hideGroupBillingIfElder(group, isElder) : group } }`
- **Lỗi:** `400: Tên dòng họ là bắt buộc`
- **Trang dùng:** `/family-group`

### `POST /v1/family-groups/join`

- **Mô tả:** tham gia dòng họ bằng mã mời dòng họ. Tạo gia đình mới cho người dùng trong dòng họ đó; người dùng trở thành admin của gia đình mới và group_member của dòng họ. Phân biệt với POST /v1/families/join…
- **Quyền:** Đăng nhập + rate-limit (joinGroupLimiter)
- **Body:** `invite_code`
- **Trả về:** `[201] { success: true, data: { family: family ? hideFamilyStorageIfElder(family, isElder) : family, member_role: 'admin' } }`
- **Lỗi:** `400: invite_code là bắt buộc` · `404: Mã mời không hợp lệ hoặc đã hết hạn` · `400: Bạn đã là thành viên của dòng họ này rồi` · `500: Không thể tạo mã mời duy nhất`
- **Trang dùng:** `/join-family`

### `GET /v1/family-groups/:gid`

- **Mô tả:** thông tin dòng họ + tóm tắt (số nhánh, số thành viên). Danh sách đầy đủ các nhánh (có phân trang/search) ở GET /:gid/families bên dưới — dòng họ lớn không load hết ở đây.
- **Quyền:** Đăng nhập + thành viên dòng họ `:gid`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { family_group: hideGroupBillingIfElder(group, isElder), group_role: req.groupRole, family_count: counts?.family_count ?? 0, member_count: counts?.member_count ?? 0, }, }`
- **Lỗi:** `404: Không tìm thấy dòng họ`
- **Trang dùng:** `/home`, `/family-group`, `/family-group/create-branch`

### `GET /v1/family-groups/:gid/families`

- **Mô tả:** liệt kê các gia đình nhỏ trong dòng họ. BẮT BUỘC phân trang (ADR-0011: dòng họ lớn có thể vài trăm người) — không load hết 1 lần.
- **Quyền:** Đăng nhập + thành viên dòng họ `:gid`
- **Query:** `page`, `limit`, `search`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { families, pagination: { page: pageNum, limit: limitNum, total } } }`
- **Trang dùng:** `/family-group`, `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `GET /v1/family-groups/:gid/stats`

- **Mô tả:** thống kê so sánh các nhánh trong dòng họ (ADR-0013). Chỉ group_admin (Trưởng họ) xem — cùng gate `requireGroupRole('group_admin')` đã dùng ở POST /:gid/families. KHÔNG phân trang (khác GET…
- **Quyền:** Đăng nhập + thành viên dòng họ `:gid` + vai trò dòng họ requireGroupRole
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { totals: { family_count: totals?.family_count ?? 0, member_count: totals?.member_count ?? 0, elder_count: totals?.elder_count ?? 0, memory_count: totals?.memory_count ?? 0, event_count: totals?.event_count `
- **Trang dùng:** `/family-group/stats`

### `POST /v1/family-groups/:gid/families`

- **Mô tả:** tạo 1 gia đình nhỏ (nhánh) mới trong dòng họ. Chỉ group_admin (trưởng họ) — con cháu muốn lập gia đình riêng nhưng chưa có dòng họ thì vẫn dùng POST /v1/families như cũ (route đó tự tạo 1 dòng họ 1-1…
- **Quyền:** Đăng nhập + thành viên dòng họ `:gid` + vai trò dòng họ requireGroupRole
- **Body:** `name`
- **Path:** `:gid`
- **Trả về:** `[201] { success: true, data: { family: family ? (isElder ? familySafe : family) : family } }`
- **Lỗi:** `400: Tên gia đình là bắt buộc` · `404: Không tìm thấy dòng họ`
- **Trang dùng:** `/family-group/create-branch`

### `GET /v1/family-groups/:gid/elders/today`

- **Mô tả:** "Ông bà cả họ hôm nay thế nào" (ADR-0012, TASK-018). Gom TẤT CẢ ông bà trong dòng họ (kể cả nhánh của chính người gọi, không chỉ nhánh khác — 1 màn duy nhất, không bắt người dùng xem 2 chỗ). Ông bà…
- **Quyền:** Đăng nhập + thành viên dòng họ `:gid`
- **Query:** `date`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { date, elders: results } }`
- **Lỗi:** `400: date không hợp lệ — dùng định dạng YYYY-MM-DD`
- **Trang dùng:** `/family-group/elders-today`

---

## D. Cây dòng họ (phả hệ)

### `GET /v1/family-groups/:gid/persons`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Query:** `page`, `limit`, `family_id`, `search`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { persons: rows.map(r => redactPerson(r, v)), page, limit, total: Number(total) } }`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/sync-calendar`

- **Mô tả:** (group_admin) đồng bộ lại giỗ/sinh nhật của mọi người sang Lịch (dùng sau khi bật tính năng hoặc nhập hàng loạt)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { persons: rows.length, ...total } }`
- **Lỗi:** `403: Chỉ quản trị dòng họ mới đồng bộ lịch` · `429: Bạn đã đồng bộ nhiều lần. Vui lòng thử lại sau.`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/family-groups/:gid/persons/:pid`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { ...redactPerson(row, v), can_edit: canEditBranch(v, row.family_id) } }`
- **Lỗi:** `404: Không tìm thấy người này`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`, `/dev/tree-preview`

### `POST /v1/family-groups/:gid/persons`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trả về:** `[201] { success: true, data: { ...redactPerson(row, v), can_edit: true } }`
- **Lỗi:** `403: Chỉ quản trị dòng họ hoặc quản trị nhánh mới thêm được người vào cây` · `400: Nhánh không thuộc dòng họ này` · `400: Ảnh đại diện phải là ảnh bạn vừa tải lên`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`

### `PATCH /v1/family-groups/:gid/persons/:pid`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { ...redactPerson(row, v), can_edit: canEditBranch(v, row.family_id) } }`
- **Lỗi:** `404: Không tìm thấy người này` · `403: Bạn không có quyền sửa người này` · `403: Bạn không có quyền chuyển người sang nhánh này` · `400: Nhánh không thuộc dòng họ này` · `400: Ảnh đại diện phải là ảnh bạn vừa tải lên`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`

### `DELETE /v1/family-groups/:gid/persons/:pid`

- **Mô tả:** xoá mềm (giữ nguyên cạnh quan hệ để khôi phục được; KHÔNG đụng tài khoản liên kết)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { id: existing.id, deleted: true } }`
- **Lỗi:** `404: Không tìm thấy người này` · `403: Bạn không có quyền xoá người này`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/:pid/restore`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { ...redactPerson(row, v), can_edit: true } }`
- **Lỗi:** `404: Không tìm thấy người này` · `403: Bạn không có quyền khôi phục người này` · `409: Người này chưa bị xoá`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/:pid/parents`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/:pid/children`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `DELETE /v1/family-groups/:gid/persons/:pid/parents/:parentId`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`, `:parentId`
- **Trang dùng:** `/family-tree/people/:pid`

### `PATCH /v1/family-groups/:gid/persons/:pid/parents/:parentId`

- **Mô tả:** {kind} — đổi loại quan hệ (ruột ↔ nuôi ↔ kế)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `kind`
- **Path:** `:gid`, `:pid`, `:parentId`
- **Lỗi:** `400: Loại quan hệ không hợp lệ`
- **Trang dùng:** `/family-tree/people/:pid`

### `GET /v1/family-groups/:gid/persons/:pid/relatives`

- **Mô tả:** cha mẹ, vợ/chồng, con, anh chị em (để dựng trang hồ sơ)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { parents: parents.map(e => ({ person: pick(e.parentId), kind: e.kind })).filter(x => x.person), spouses: unions.map(u => ({ person: pick(u.aId === pid ? u.bId : u.aId), union: { id: u.id, kind: u.kind, star`
- **Lỗi:** `404: Không tìm thấy người này`
- **Trang dùng:** `/family-tree/people/:pid`

### `GET /v1/family-groups/:gid/persons/:pid/history`

- **Mô tả:** nhật ký chỉnh sửa gần đây (chỉ quản trị nhánh/dòng họ hoặc chính chủ)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { history: rows } }`
- **Lỗi:** `404: Không tìm thấy người này` · `403: Bạn không có quyền xem nhật ký này`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/:pid/unions`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `PATCH /v1/family-groups/:gid/unions/:uid`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:uid`
- **Lỗi:** `400: Loại quan hệ vợ/chồng không hợp lệ` · `400: Lý do kết thúc không hợp lệ` · `400: Không có thay đổi nào`
- **Trang dùng:** `/family-tree/people/:pid`

### `DELETE /v1/family-groups/:gid/unions/:uid`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:uid`
- **Trang dùng:** `/family-tree/people/:pid`

### `GET /v1/family-groups/:gid/tree`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Query:** `direction`, `depth`, `root`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { root_id: null, root_ids: [], total_persons: 0, persons: [], parents: [], unions: [], expandable: [], truncated: false } }` · `{ success: true, data: { root_id: rootIds[0], root_ids: rootIds, total_persons: total, persons, parents, unions, expandable: sel.expandable, truncated: sel.truncated } }`
- **Lỗi:** `400: direction không hợp lệ` · `404: Không tìm thấy người gốc`
- **Trang dùng:** `/family-tree`

### `GET /v1/family-groups/:gid/tree/path`

- **Mô tả:** đường nối hai người (cho tính xưng hô, TASK-041)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Query:** `from`, `to`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { connected: false, path: [] } }` · `{ success: true, data: { connected: true, path: path.map(p => ({ id: p.id, via: p.via, display_name: nm.get(p.id) ?? '' })) } }`
- **Lỗi:** `400: Thiếu from/to` · `404: Không tìm thấy người này`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId`

- **Mô tả:** cách gọi hai chiều (TASK-041)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Query:** `order`
- **Path:** `:gid`, `:pid`, `:otherId`
- **Trả về:** `{ success: true, data: { a: { id: req.params.pid, display_name: nm.get(req.params.pid) ?? '' }, b: { id: req.params.otherId, display_name: nm.get(req.params.otherId) ?? '' }, order, ...pair, } }`
- **Lỗi:** `404: Không tìm thấy người này`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/dev/tree-preview`

### `GET /v1/family-groups/:gid/me/person`

- **Mô tả:** nút của chính mình trên cây (nếu đã liên kết) + yêu cầu đang chờ
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { person_id: linked?.id ?? null, display_name: linked?.display_name ?? null, pending_claims: pending.map(p => p.person_id) } }`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`

### `GET /v1/family-groups/:gid/claims`

- **Mô tả:** yêu cầu mình duyệt được + yêu cầu của chính mình
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Query:** `status`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { claims } }`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/:pid/claim`

- **Mô tả:** {message?} — "đây là tôi"
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `message`
- **Path:** `:gid`, `:pid`
- **Lỗi:** `400: Lời nhắn tối đa 500 ký tự`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/claims/:cid/approve`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:cid`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/claims/:cid/reject`

- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:cid`
- **Trang dùng:** `/family-tree/people/:pid`

### `PUT /v1/family-groups/:gid/persons/:pid/link-user`

- **Mô tả:** {user_id} — quản trị liên kết trực tiếp
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `user_id`
- **Path:** `:gid`, `:pid`
- **Lỗi:** `400: Thiếu user_id`
- **Trang dùng:** `/family-tree/people/:pid`

### `DELETE /v1/family-groups/:gid/persons/:pid/link-user`

- **Mô tả:** gỡ liên kết (GIỮ nút trên cây)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trang dùng:** `/family-tree/people/:pid`

### `GET /v1/family-groups/:gid/persons/:pid/invite`

- **Mô tả:** mã/đường dẫn mời cho người CHƯA có tài khoản (dùng mã mời của nhánh)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`, `:pid`
- **Trả về:** `{ success: true, data: { family_id: fam.id, family_name: fam.name, invite_code: fam.invite_code, join_path: '/join-family?code=${fam.invite_code}', person_id: person.id, hint: 'Sau khi người này vào gia đình, hãy liên kết tài khoả`
- **Lỗi:** `404: Không tìm thấy người này` · `403: Bạn không có quyền mời cho người này` · `409: Người này đã có tài khoản` · `409: Không thể mời người đã mất` · `422: Hãy gắn người này vào một nhánh (gia đình) trước khi mời`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/bootstrap`

- **Mô tả:** tạo nút từ thành viên chưa có nút (chỉ group_admin; chạy lại không tạo trùng)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Lỗi:** `403: Chỉ quản trị dòng họ mới tạo cây từ danh sách thành viên` · `429: Bạn đã tạo cây từ danh sách thành viên nhiều lần. Vui lòng thử lại sau.`
- **Trang dùng:** `/family-tree`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/import`

- **Mô tả:** { text, family_id?, dry_run?, force? } — bảng dán
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trang dùng:** `/family-tree/build`

### `POST /v1/family-groups/:gid/import/gedcom`

- **Mô tả:** { text, family_id?, dry_run?, force? } — GEDCOM 5.5.1 (UTF-8)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trang dùng:** `/family-tree/build`

### `GET /v1/family-groups/:gid/export/gedcom`

- **Mô tả:** chỉ quản trị dòng họ (xuất đầy đủ, KHÔNG che)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Lỗi:** `403: Chỉ quản trị dòng họ mới xuất GEDCOM` · `429: Bạn xuất quá nhiều lần. Vui lòng thử lại sau.`
- **Trang dùng:** `/family-tree`

### `GET /v1/family-groups/:gid/export/tree`

- **Mô tả:** dữ liệu để IN (mọi thành viên; đã che người sống theo quyền người xem)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { group_name: group[0]?.name ?? '', persons: rows.map(r => redactPerson(r, v)), parents, unions } }`
- **Lỗi:** `429: Bạn xuất quá nhiều lần. Vui lòng thử lại sau.`
- **Trang dùng:** `/family-tree`

### `GET /v1/family-groups/:gid/tree/health`

- **Mô tả:** gợi ý rà soát: người chưa nối, cha mẹ nhỏ tuổi hơn con, nghi trùng tên (chỉ quản trị)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { persons: g.nodes.size, roots: noParents, max_import_rows: MAX_IMPORT_ROWS, isolated: isolated.slice(0, 50).map(id => ({ id, display_name: name(names, id) })), isolated_total: isolated.length, age_warnings:`
- **Lỗi:** `403: Chỉ quản trị mới xem được phần rà soát cây`
- **Trang dùng:** `/family-tree/build`

### `GET /v1/families/:fid/memories/:mid/persons`

- **Mô tả:** những người được gắn vào kỷ niệm (chỉ thông tin tối thiểu: tên, ảnh)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { people: people.map(p => ({ id: p.id, display_name: p.display_name, avatar_url: p.avatar_url, is_deceased: !!p.is_deceased })) } }`
- **Lỗi:** `404: Không tìm thấy kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `PUT /v1/families/:fid/memories/:mid/persons`

- **Mô tả:** { person_ids } — thay toàn bộ danh sách người được gắn (người tạo hoặc quản trị gia đình)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên gia đình `:fid`
- **Body:** `person_ids`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { person_ids: ids } }`
- **Lỗi:** `400: person_ids phải là danh sách tối đa ${MAX_PEOPLE} người` · `429: Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.` · `404: Không tìm thấy kỷ niệm` · `403: Chỉ người tạo hoặc quản trị gia đình mới gắn người vào kỷ niệm` · `400: Chỉ gắn được người thuộc cùng dòng họ`
- **Trang dùng:** `/memories/:id`

### `GET /v1/families/:fid/persons/:pid/memories`

- **Mô tả:** kỷ niệm có người này (chỉ những kỷ niệm người xem được thấy: nhánh mình + phạm vi dòng họ)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên gia đình `:fid`
- **Query:** `limit`
- **Path:** `:fid`, `:pid`
- **Trả về:** `{ success: true, data: { memories: rows } }`
- **Lỗi:** `404: Không tìm thấy người này`
- **Trang dùng:** `/family-tree/people/:pid`

### `GET /v1/families/:fid/persons/:pid/events`

- **Mô tả:** giỗ / sinh nhật / sự kiện gắn với người này (không lộ sự kiện riêng tư của người khác)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:pid`
- **Trả về:** `{ success: true, data: { events: rows } }`
- **Lỗi:** `404: Không tìm thấy người này`
- **Trang dùng:** `/family-tree/people/:pid`

### `POST /v1/family-groups/:gid/persons/:pid/add-parent`

- **Mô tả:** Lối tắt: tạo người MỚI và nối quan hệ trong MỘT giao dịch (add-parent = thêm cha/mẹ | con | vợ-chồng | anh-chị-em cho người :pid)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `person`, `kind`, `force`, `started_at`
- **Path:** `:gid`, `:pid`
- **Trả về:** `[201] { success: true, data: { id, display_name, family_id, relation, warnings } }`
- **Lỗi:** `400: Thiếu thông tin người cần thêm (person)`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/:pid/add-child`

- **Mô tả:** Lối tắt: tạo người MỚI và nối quan hệ trong MỘT giao dịch (add-child = thêm cha/mẹ | con | vợ-chồng | anh-chị-em cho người :pid)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `person`, `kind`, `force`, `started_at`
- **Path:** `:gid`, `:pid`
- **Trả về:** `[201] { success: true, data: { id, display_name, family_id, relation, warnings } }`
- **Lỗi:** `400: Thiếu thông tin người cần thêm (person)`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/:pid/add-spouse`

- **Mô tả:** Lối tắt: tạo người MỚI và nối quan hệ trong MỘT giao dịch (add-spouse = thêm cha/mẹ | con | vợ-chồng | anh-chị-em cho người :pid)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `person`, `kind`, `force`, `started_at`
- **Path:** `:gid`, `:pid`
- **Trả về:** `[201] { success: true, data: { id, display_name, family_id, relation, warnings } }`
- **Lỗi:** `400: Thiếu thông tin người cần thêm (person)`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

### `POST /v1/family-groups/:gid/persons/:pid/add-sibling`

- **Mô tả:** Lối tắt: tạo người MỚI và nối quan hệ trong MỘT giao dịch (add-sibling = thêm cha/mẹ | con | vợ-chồng | anh-chị-em cho người :pid)
- **Quyền:** Cờ `family_tree` bật + đăng nhập + thành viên dòng họ `:gid` (+ quyền nhánh; giới hạn ghi 300 lần/10 phút)
- **Body:** `person`, `kind`, `force`, `started_at`
- **Path:** `:gid`, `:pid`
- **Trả về:** `[201] { success: true, data: { id, display_name, family_id, relation, warnings } }`
- **Lỗi:** `400: Thiếu thông tin người cần thêm (person)`
- **Trang dùng:** `/family-tree`, `/family-tree/people/:pid`, `/family-tree/build`

---

## E. Kỷ niệm, ảnh & tải lên

### `GET /v1/families/:fid/memories/calendar-dots`

- **Mô tả:** Trả về số lượng kỷ niệm theo từng ngày trong khoảng — dùng để vẽ dot trên ô lịch. Đăng ký TRƯỚC route /:fid/memories để không bị /:mid nuốt (cùng path shape).
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `start`, `end`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { dots } }`
- **Lỗi:** `400: start và end là bắt buộc`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/families/:fid/memories/by-range`

- **Mô tả:** Kỷ niệm trong khoảng ngày kèm ảnh bìa + vài ảnh nhỏ — để Lịch hiện ảnh thật trên từng ngày (thay cho chấm đếm). Cùng phạm vi xem với GET /memories. Khoảng tối đa 400 ngày, tối đa 500 kỷ niệm. Đăng ký…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `from`, `to`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { memories: memories.map(m => ({ ...m, thumbnails: thumbs.get(String(m.id)) ?? [] })) } }`
- **Lỗi:** `400: from và to là bắt buộc, dạng YYYY-MM-DD` · `400: Khoảng ngày không hợp lệ (tối đa 400 ngày)`
- **Trang dùng:** `/calendar`

### `GET /v1/families/:fid/photos`

- **Mô tả:** Danh sách ảnh phẳng của cả nhà (không qua từng kỷ niệm) cho trang "Ảnh" và bộ chọn ảnh bìa. Phạm vi xem giống GET /memories: ảnh của kỷ niệm trong nhánh này + kỷ niệm phạm vi 'group' cùng dòng họ.…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `page`, `limit`, `sort`, `from`, `to`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { photos: rows.slice(0, limitNum), pagination: { page: pageNum, limit: limitNum, has_more: hasMore } } }`
- **Lỗi:** `400: from/to phải có dạng YYYY-MM-DD`
- **Trang dùng:** `/photos`, `Khung ứng dụng (mọi trang sau đăng nhập)`

### `GET /v1/families/:fid/memories`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `page`, `limit`, `sort`, `month`, `uploaded_by`, `event_id`, `person_id`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { memories: shaped, pagination: { page: pageNum, limit: limitNum, total } } }`
- **Trang dùng:** `/home`, `/getting-started`, `/calendar/event/:id`, `/family-group/members/:userId`

### `POST /v1/families/:fid/memories`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `title`, `event_date`, `description`, `visibility_scope`, `event_id`
- **Path:** `:fid`
- **Trả về:** `[200] { success: true, data: { memory } }` · `[201] { success: true, data: { memory } }`
- **Lỗi:** `400: title là bắt buộc`
- **Trang dùng:** `/home`, `/getting-started`, `/photos`, `/story`, `/calendar`, `/calendar/event/:id`, `/greetings/send`

### `GET /v1/families/:fid/memories/on-this-day`

- **Mô tả:** kỷ niệm cùng ngày-tháng ở các năm trước ("Ngày này năm xưa"). Đăng ký TRƯỚC route /:mid bên dưới — cùng shape path nên Express khớp theo thứ tự khai báo, đăng ký sau "on-this-day" sẽ bị route /:mid…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { memories } }`
- **Trang dùng:** `/home`

### `GET /v1/families/:fid/memories/search`

- **Mô tả:** tìm nhanh kỷ niệm theo tiêu đề (cho command palette). Đăng ký TRƯỚC /:mid — cùng shape, "search" bị bắt nhầm là mid nếu đăng ký sau.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `q`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { memories: [] } }` · `{ success: true, data: { memories } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/families/:fid/memories/:mid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { memory: { ...memory, photos, audio, comment_count: commentCountRow?.total ?? 0, reaction_count: reactionCountRow?.total ?? 0, user_reaction: myReaction?.reaction ?? null, }, }, }`
- **Lỗi:** `404: Không tìm thấy kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `GET /v1/families/:fid/memories/:mid/comments`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { comments: shaped } }`
- **Trang dùng:** `/memories/:id`

### `POST /v1/families/:fid/memories/:mid/comments`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `content`
- **Path:** `:fid`, `:mid`
- **Trả về:** `[201] { success: true, data: { comment } }`
- **Lỗi:** `403: Tính năng này dành cho Con cháu` · `400: content là bắt buộc` · `404: Không tìm thấy kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `DELETE /v1/families/:fid/memories/:mid/comments/:cid`

- **Mô tả:** chính người bình luận, hoặc QUẢN TRỊ gia đình (gỡ bình luận không phù hợp).
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`, `:cid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá bình luận' } }`
- **Lỗi:** `404: Không tìm thấy bình luận` · `403: Chỉ người viết hoặc quản trị gia đình mới xoá được bình luận`
- **Trang dùng:** `/memories/:id`

### `POST /v1/families/:fid/memories/:mid/reaction`

- **Mô tả:** bấm lại CÙNG cảm xúc để bỏ (toggle), bấm cảm xúc khác để đổi. Mặc định 'heart' nếu không truyền.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `reaction`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { user_reaction: userReaction, reaction_count: countRow?.total ?? 0 } }`
- **Lỗi:** `400: reaction không hợp lệ` · `404: Không tìm thấy kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `PATCH /v1/families/:fid/memories/:mid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { memory } }`
- **Lỗi:** `400: Tiêu đề phải từ 1 đến 200 ký tự` · `400: Mô tả tối đa ${MAX_MEMORY_DESCRIPTION} ký tự` · `400: Không có gì để cập nhật` · `404: Không tìm thấy kỷ niệm` · `403: Chỉ người tạo hoặc quản trị gia đình mới sửa được kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `DELETE /v1/families/:fid/memories/:mid`

- **Mô tả:** Xoá cả memory (không phải từng ảnh) trước đây KHÔNG trừ storage_used_bytes — bảng photos có ON DELETE CASCADE (xoá memory tự xoá theo photos ở tầng DB) nên hoàn toàn bỏ qua logic trừ dung lượng ở…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá kỷ niệm' } }`
- **Lỗi:** `404: Không tìm thấy kỷ niệm` · `403: Chỉ người tạo hoặc quản trị gia đình mới xoá được kỷ niệm`
- **Trang dùng:** `/memories/:id`

### `POST /v1/families/:fid/memories/:mid/photos`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `original_url`, `thumbnail_url`, `file_size_bytes`, `taken_at`
- **Path:** `:fid`, `:mid`
- **Trả về:** `[201] { success: true, data: { photo } }`
- **Lỗi:** `400: original_url là bắt buộc` · `400: file_size_bytes không hợp lệ` · `404: Không tìm thấy kỷ niệm` · `413: Đã hết dung lượng lưu trữ. Vui lòng nâng cấp gói để tiếp tục tải ảnh lên.`
- **Trang dùng:** `/memories/:id`

### `DELETE /v1/families/:fid/memories/:mid/photos/:pid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`, `:pid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá ảnh' } }`
- **Lỗi:** `404: Không tìm thấy ảnh` · `403: Chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình mới xoá được ảnh`
- **Trang dùng:** `/memories/:id`

### `POST /v1/families/:fid/memories/:mid/audio`

- **Mô tả:** { audio_url, duration_sec, file_size_bytes, transcript? } File đã được PUT lên /v1/upload/:file (presigned, đuôi .webm/.m4a/.ogg). Mọi thành viên (kể cả ông bà) thêm được.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (audioLimiter)
- **Body:** `audio_url`, `duration_sec`, `file_size_bytes`, `transcript`
- **Path:** `:fid`, `:mid`
- **Trả về:** `[201] { success: true, data: { audio: { id: aid, audio_url: url, duration_sec: duration, file_size_bytes: size, transcript, transcript_source: transcriptSource, transcript_status: transcriptStatus } } }`
- **Lỗi:** `400: audio_url không hợp lệ` · `400: Độ dài ghi âm không hợp lệ (1–${MAX_AUDIO_SECONDS} giây)` · `400: file_size_bytes không hợp lệ` · `400: Văn bản quá dài hoặc không hợp lệ` · `404: Không tìm thấy kỷ niệm`
- **Trang dùng:** `/story`

### `PATCH /v1/families/:fid/memories/:mid/audio/:aid`

- **Mô tả:** { transcript } — sửa văn bản (nhận dạng giọng nói có thể sai, nhất là giọng địa phương). Người ghi âm, hoặc con cháu (không phải ông bà khác) trong gia đình đều sửa được.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `transcript`
- **Path:** `:fid`, `:mid`, `:aid`
- **Trả về:** `{ success: true, data: { transcript: clean } }`
- **Lỗi:** `400: Văn bản quá dài hoặc không hợp lệ` · `404: Không tìm thấy bản ghi âm` · `403: Bạn không có quyền sửa văn bản này`
- **Trang dùng:** `/memories/:id`

### `DELETE /v1/families/:fid/memories/:mid/audio/:aid`

- **Mô tả:** người ghi âm hoặc admin gia đình. Giải phóng dung lượng + xoá file.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:mid`, `:aid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá bản ghi âm' } }`
- **Lỗi:** `404: Không tìm thấy bản ghi âm` · `403: Chỉ người ghi âm hoặc quản trị gia đình mới xoá được`
- **Trang dùng:** `/memories/:id`

### `POST /v1/upload/presigned`

- **Quyền:** Đăng nhập + rate-limit (presignedLimiter)
- **Body:** `file_name`
- **Trả về:** `{ success: true, data: { upload_url: uploadUrl, file_key: fileName, public_url: publicUrl, expires_in_seconds: 900 } }`
- **Trang dùng:** `/profile-setup`, `/home`, `/story`, `/memories/:id`, `/greetings/family`, `/greetings/:userId`, `/health/medications`, `/health/bmi`, `/settings/profile`, `/family-tree`, `/family-tree/people/:pid`

### `PUT /v1/upload/:filename`

- **Mô tả:** nhận raw body (kiểu presigned PUT).
- **Quyền:** Đăng nhập
- **Path:** `:filename`
- **Lỗi:** `403: Liên kết tải lên không hợp lệ hoặc đã hết hạn` · `403: Liên kết tải lên này không thuộc về bạn` · `413: File quá lớn (tối đa 15MB)` · `500: Lưu file thất bại`
- **Trang dùng:** `/profile-setup`, `/home`, `/story`, `/memories/:id`, `/greetings/family`, `/greetings/:userId`, `/health/medications`, `/health/bmi`, `/settings/profile`, `/family-tree`, `/family-tree/people/:pid`, `Khung ứng dụng (mọi trang sau đăng nhập) — qua avatar/ảnh bìa/chat`

---

## F. Lịch & sự kiện

### `GET /v1/families/:fid/medications/calendar-dots`

- **Mô tả:** Trả về tổng số lần uống thuốc mỗi ngày trong kỳ cho toàn bộ thành viên gia đình. Dùng để vẽ chấm/badge trên ô lịch — không trả chi tiết.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `start`, `end`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { dots } }`
- **Lỗi:** `400: start và end là bắt buộc`
- **Trang dùng:** `/calendar`

### `GET /v1/families/:fid/events/upcoming`

- **Mô tả:** Nếu không có sự kiện trong N ngày → trả về sự kiện gần nhất kế tiếp (Commad.md #4).
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `days`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { events } }`
- **Trang dùng:** `/home`, `/elder-care`, `/getting-started`, `/calendar/upcoming`

### `GET /v1/families/:fid/events/search`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `q`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { events: [] } }` · `{ success: true, data: { events } }`
- **Trang dùng:** `/calendar/search`

### `GET /v1/families/:fid/events/:eid/ics`

- **Mô tả:** xuất 1 sự kiện ra file .ics để nhập vào Google Calendar/Outlook/Apple Calendar. Xem docs/project/ui-ux-upgrade-plan.md mục 5 (P1).
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Lỗi:** `404: Không tìm thấy sự kiện`
- **Trang dùng:** `/calendar/event/:id`

### `GET /v1/families/:fid/calendar.ics`

- **Mô tả:** xuất TOÀN BỘ sự kiện sắp tới (2 năm) trong 1 file, để nhập 1 lần vào lịch ngoài. Đây là export tải về (import thủ công), KHÔNG phải feed đăng ký (webcal://) tự làm mới — feed cần token công khai…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trang dùng:** `/calendar/upcoming`

### `GET /v1/families/:fid/events`

- **Mô tả:** (lọc theo ?month=YYYY-MM hoặc ?from=&to=)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `month`, `from`, `to`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { events } }`
- **Trang dùng:** `/calendar`, `/calendar/add`

### `GET /v1/families/:fid/events/:eid`

- **Mô tả:** (chi tiết — bản gốc đã lưu)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { event: toOccurrence(row, occ, today) } }`
- **Lỗi:** `404: Không tìm thấy sự kiện`
- **Trang dùng:** `/calendar/event/:id`

### `POST /v1/families/:fid/events`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `[201] { success: true, data: { event: row ? toOccurrence(row, occ, today) : null } }`
- **Lỗi:** `403: Gói ${planName} chỉ tạo tối đa ${monthLimit} sự kiện/tháng. Nâng cấp gói để tạo thêm.` · `400: title là bắt buộc`
- **Trang dùng:** `/getting-started`, `/calendar/add`

### `PUT /v1/families/:fid/events/:eid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật sự kiện' } }`
- **Lỗi:** `404: Không tìm thấy sự kiện`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `DELETE /v1/families/:fid/events/:eid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá sự kiện' } }`
- **Trang dùng:** `/calendar`, `/calendar/event/:id`

### `GET /v1/families/:fid/categories`

- **Mô tả:** (tự tạo danh mục mặc định nếu chưa có)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { categories } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `POST /v1/families/:fid/categories`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `name`, `color`, `icon`
- **Path:** `:fid`
- **Trả về:** `[201] { success: true, data: { category } }`
- **Lỗi:** `400: Tên phân loại là bắt buộc`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `PUT /v1/families/:fid/categories/:cid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `name`, `color`, `icon`
- **Path:** `:fid`, `:cid`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật phân loại' } }`
- **Lỗi:** `404: Không tìm thấy phân loại`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `DELETE /v1/families/:fid/categories/:cid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:cid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá phân loại' } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/families/:fid/events/:eid/todos`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { todos } }`
- **Trang dùng:** `/calendar/event/:id`

### `POST /v1/families/:fid/events/:eid/todos`

- **Mô tả:** ({title})
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `title`
- **Path:** `:fid`, `:eid`
- **Trả về:** `[201] { success: true, data: { todo } }`
- **Lỗi:** `400: Nội dung việc là bắt buộc`
- **Trang dùng:** `/calendar/event/:id`

### `POST /v1/families/:fid/events/:eid/todos/apply-template`

- **Mô tả:** (tạo sẵn danh sách mẫu)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `event_type`
- **Path:** `:fid`, `:eid`
- **Trả về:** `[201] { success: true, data: { todos } }`
- **Trang dùng:** `/calendar/event/:id`

### `PUT /v1/families/:fid/events/:eid/todos/:tid`

- **Mô tả:** ({title?, is_done?})
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `title`, `is_done`
- **Path:** `:fid`, `:eid`, `:tid`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật việc' } }`
- **Lỗi:** `404: Không tìm thấy việc`
- **Trang dùng:** `/home`, `/calendar/event/:id`

### `DELETE /v1/families/:fid/events/:eid/todos/:tid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`, `:tid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá việc' } }`
- **Trang dùng:** `/calendar/event/:id`

### `GET /v1/families/:fid/events/:eid/invitees`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { invitees } }`
- **Trang dùng:** `/calendar/event/:id`

### `POST /v1/families/:fid/events/:eid/invitees`

- **Mô tả:** ({name, phone?, status?, note?})
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `name`, `phone`, `status`, `note`
- **Path:** `:fid`, `:eid`
- **Trả về:** `[201] { success: true, data: { invitee } }`
- **Lỗi:** `400: Tên người mời là bắt buộc` · `400: Trạng thái không hợp lệ`
- **Trang dùng:** `/calendar/event/:id`

### `PUT /v1/families/:fid/events/:eid/invitees/:iid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `name`, `phone`, `status`, `note`
- **Path:** `:fid`, `:eid`, `:iid`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật người mời' } }`
- **Lỗi:** `400: Trạng thái không hợp lệ` · `404: Không tìm thấy người mời`
- **Trang dùng:** `/calendar/event/:id`

### `DELETE /v1/families/:fid/events/:eid/invitees/:iid`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:eid`, `:iid`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá người mời' } }`
- **Trang dùng:** `/calendar/event/:id`

### `GET /v1/families/:fid/voice-reminder/today`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (limitRefresh)
- **Query:** `refresh`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { reminder: result, tts_enabled: isTTSEnabled() } }`
- **Trang dùng:** `/home`, `/elder-home`

---

## G. Lời chúc & trò chuyện

### `POST /v1/families/:fid/greetings/draft`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (draftLimiter)
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { drafts } }`
- **Lỗi:** `400: Phong cách không hợp lệ` · `400: Cách xưng hô không hợp lệ` · `400: Dịp không hợp lệ` · `400: Người nhận không hợp lệ` · `400: Người nhận không thuộc gia đình này`
- **Trang dùng:** `/greetings/send`

### `GET /v1/greetings/calendar-dots`

- **Mô tả:** Lời chúc gửi + nhận của người dùng theo từng ngày — dùng để vẽ dot trên lịch.
- **Quyền:** Đăng nhập
- **Query:** `start`, `end`
- **Trả về:** `{ success: true, data: { dots } }`
- **Lỗi:** `400: start và end là bắt buộc`
- **Trang dùng:** `/calendar`

### `GET /v1/greetings/templates`

- **Quyền:** Đăng nhập
- **Query:** `occasion`, `style`
- **Trả về:** `{ success: true, data: { templates } }`
- **Trang dùng:** `/greetings/send`, `/greetings/family`, `/greetings/:userId`

### `GET /v1/greetings/received`

- **Quyền:** Đăng nhập
- **Query:** `page`, `limit`
- **Trả về:** `{ success: true, data: { greetings: parsed, pagination: { page, limit, total: totalRow?.total ?? 0 } } }`
- **Trang dùng:** `/home`

### `GET /v1/greetings/sent`

- **Mô tả:** lời chúc do mình gửi, kèm người nhận (có role) + trạng thái phản hồi
- **Quyền:** Đăng nhập
- **Query:** `page`, `limit`
- **Trả về:** `{ success: true, data: { greetings: parsed, pagination: { page, limit, total: totalRow?.total ?? 0 } } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `POST /v1/greetings/mark-all-read`

- **Mô tả:** đánh dấu tất cả lời chúc chưa đọc của người dùng là đã đọc. Gọi từ GreetingsPage khi mở trang, để badge trên nav biến mất và read_at phản ánh thực tế. Dùng POST (hành động thay đổi state) thay vì…
- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { message: 'Đã đánh dấu tất cả lời chúc là đã đọc' } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `PUT /v1/greetings/:gid/react`

- **Quyền:** Đăng nhập
- **Body:** `reaction`
- **Path:** `:gid`
- **Trả về:** `{ success: true, data: { message: 'Đã phản hồi' } }`
- **Lỗi:** `400: Phản hồi không hợp lệ`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`

### `GET /v1/families/:fid/members/:uid/greetings`

- **Mô tả:** lời chúc 2 chiều giữa người gọi và :uid, dùng cho trang Hồ sơ thành viên (điểm giao giữa các tính năng — TASK Hồ sơ thành viên). Cùng cách kiểm tra quyền với GET /:fid/members/:uid/today (today.ts):…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `limit`, `before_id`, `after_id`
- **Path:** `:fid`, `:uid`
- **Trả về:** `{ success: true, data: { greetings: parsed } }`
- **Lỗi:** `404: Không tìm thấy thành viên trong gia đình này` · `400: before_id/after_id không hợp lệ`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`, `/family-group/members/:userId`

### `GET /v1/families/:fid/greetings/by-event/:eid`

- **Mô tả:** lời chúc gắn với 1 sự kiện lịch
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `limit`
- **Path:** `:fid`, `:eid`
- **Trả về:** `{ success: true, data: { greetings: parsed } }`
- **Trang dùng:** `/calendar/event/:id`

### `POST /v1/families/:fid/greetings`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `receiver_id`, `content`, `occasion`, `photo_url`, `event_id`
- **Path:** `:fid`
- **Trả về:** `[201] { success: true, data: { greeting: row } }`
- **Lỗi:** `400: receiver_id và content là bắt buộc` · `400: Lời nhắn tối đa ${MAX_GREETING_CHARS} ký tự` · `400: Người nhận không thuộc gia đình này` · `400: Sự kiện không thuộc gia đình này`
- **Trang dùng:** `/greetings/send`, `/greetings/family`, `/greetings/:userId`

### `GET /v1/families/:fid/conversations`

- **Mô tả:** mỗi thành viên khác + tin cuối + số tin chưa đọc, kèm mục "Cả nhà". Người có tin gần nhất lên đầu; chưa nhắn bao giờ xếp sau theo tên.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { conversations: rows.map(r => ({ ...r, unread: Number(r.unread) })), family_thread: { last_content: family?.last_content ?? null, last_at: family?.last_at ?? null, last_sender_id: family?.last_sender_id ?? `
- **Trang dùng:** `/greetings`, `/greetings/family`, `/greetings/:userId`, `Khung ứng dụng (mọi trang sau đăng nhập)`

### `POST /v1/families/:fid/members/:uid/greetings/read`

- **Mô tả:** đã mở trò chuyện với :uid → tin :uid gửi riêng cho mình thành "đã đọc". Chỉ đụng tin 1-1 (batch_id NULL) của đúng cặp trong gia đình này.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:uid`
- **Trả về:** `{ success: true, data: { marked: Number(r?.affectedRows ?? 0) } }`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`

### `POST /v1/families/:fid/greetings/broadcast`

- **Mô tả:** gửi MỘT lời cho cả nhà (mọi thành viên khác): mỗi người nhận một dòng, chung batch_id.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Body:** `content`, `occasion`, `photo_url`
- **Path:** `:fid`
- **Trả về:** `[201] { success: true, data: { batch_id: batchId, sent: others.length, id: ids[0] } }`
- **Lỗi:** `400: content là bắt buộc` · `400: Lời nhắn tối đa ${MAX_GREETING_CHARS} ký tự` · `400: Gia đình chưa có ai khác để gửi`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`

### `GET /v1/families/:fid/greetings/family-thread`

- **Mô tả:** tin gửi chung cho cả nhà (mỗi lần gửi = MỘT tin), góc nhìn của người gọi: tin mình gửi hoặc tin gửi tới mình. Mới → cũ, phân trang con trỏ như trò chuyện 1-1.
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `limit`, `before_id`, `after_id`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { greetings: rows.map(g => ({ ...g, sender: typeof g.sender === 'string' ? JSON.parse(g.sender) : g.sender, is_mine: g.sender_id === me, })), }, }`
- **Lỗi:** `400: before_id/after_id không hợp lệ`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`

### `POST /v1/families/:fid/greetings/family-thread/read`

- **Mô tả:** đã mở mục "Cả nhà": mọi tin chung gửi tới mình thành "đã đọc".
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { marked: Number(r?.affectedRows ?? 0) } }`
- **Trang dùng:** `/greetings/family`, `/greetings/:userId`

---

## H. Sức khoẻ, thuốc & BMI

### `GET /v1/health/records`

- **Mô tả:** lịch sử theo khoảng (cho biểu đồ/xu hướng)
- **Quyền:** Đăng nhập
- **Query:** `user_id`, `from`, `to`
- **Trả về:** `{ success: true, data: { records } }`
- **Lỗi:** `400: from & to là bắt buộc`
- **Trang dùng:** `/health`, `/health/steps`, `/health/water`, `/health/bmi`

### `GET /v1/health/records/:date`

- **Quyền:** Đăng nhập
- **Query:** `user_id`
- **Path:** `:date`
- **Trả về:** `{ success: true, data: record }`
- **Trang dùng:** `/home`, `/health`, `/health/steps`, `/health/water`, `/health/bmi`

### `PUT /v1/health/records/:date`

- **Mô tả:** luôn ghi cho CHÍNH người gọi (không nhận user_id ở body/query, tránh 1 người ghi đè số liệu sức khoẻ của người khác qua route này).
- **Quyền:** Đăng nhập
- **Body:** `steps`, `step_goal`, `water_intake_ml`, `water_goal_ml`, `weight_kg`, `height_cm`
- **Path:** `:date`
- **Trả về:** `{ success: true, data: record }`
- **Trang dùng:** `/elder-home`, `/health/steps`, `/health/water`, `/health/bmi`

### `GET /v1/health/medications/today`

- **Mô tả:** sinh (nếu thiếu) + trả lịch uống thuốc hôm nay
- **Quyền:** Đăng nhập
- **Query:** `user_id`, `date`
- **Trả về:** `{ success: true, data: { logs } }`
- **Trang dùng:** `/health`, `/health/medications`

### `GET /v1/health/medications`

- **Quyền:** Đăng nhập
- **Query:** `user_id`
- **Trả về:** `{ success: true, data: { medications: parsed } }`
- **Trang dùng:** `/home`, `/getting-started`, `/health/medications`

### `POST /v1/health/medications`

- **Quyền:** Đăng nhập
- **Body:** `user_id`, `medication_name`, `dosage`, `reminder_times`, `start_date`, `end_date`, `notes`, `quantity_total`, `photo_url`
- **Trả về:** `[201] { success: true, data: { medication: med } }`
- **Lỗi:** `400: medication_name là bắt buộc` · `400: start_date là bắt buộc` · `400: Số lượng thuốc phải là số nguyên dương` · `404: Không tìm thấy thuốc` · `403: Bạn không có quyền sửa/xoá thuốc của người này`
- **Trang dùng:** `/health/medications`

### `PUT /v1/health/medications/:id`

- **Quyền:** Đăng nhập
- **Body:** `medication_name`, `dosage`, `reminder_times`, `start_date`, `end_date`, `notes`, `is_active`, `quantity_total`, `quantity_remaining`, `photo_url`
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật thuốc' } }`
- **Lỗi:** `400: Số lượng thuốc phải là số nguyên dương` · `400: Số lượng thuốc còn lại không hợp lệ`
- **Trang dùng:** `/health/medications`

### `DELETE /v1/health/medications/:id`

- **Quyền:** Đăng nhập
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá thuốc' } }`
- **Trang dùng:** `/health/medications`

### `GET /v1/health/medications/adherence`

- **Mô tả:** tỷ lệ tuân thủ theo ngày (cho biểu đồ). 'taken' tính là tuân thủ; 'pending' của NGÀY HÔM NAY chưa tính trượt.
- **Quyền:** Đăng nhập
- **Query:** `user_id`, `days`
- **Trả về:** `{ success: true, data: { from, to, days, overall_percent: sumTotal > 0 ? Math.round((sumTaken / sumTotal) * 100) : null, daily } }`
- **Trang dùng:** `/health/medications`

### `GET /v1/health/medications/logs`

- **Quyền:** Đăng nhập
- **Query:** `user_id`, `date`
- **Trả về:** `{ success: true, data: { logs } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `PUT /v1/health/medications/logs/:logId`

- **Mô tả:** Mỗi người chỉ được đánh dấu hoàn thành lịch uống thuốc CỦA CHÍNH MÌNH — xem lịch của người khác trong gia đình thì được (GET), nhưng không được sửa hộ.
- **Quyền:** Đăng nhập
- **Body:** `status`
- **Path:** `:logId`
- **Trả về:** `{ success: true, data: { message: 'Đã cập nhật nhật ký thuốc' } }`
- **Lỗi:** `400: Trạng thái không hợp lệ` · `404: Không tìm thấy nhật ký thuốc` · `403: Chỉ có thể cập nhật lịch uống thuốc của chính mình`
- **Trang dùng:** `/elder-home`, `/health/medications`

### `GET /v1/health/medications/logs/:logId/voice`

- **Mô tả:** lời nhắc GIỌNG NÓI cho 1 liều thuốc (Supertonic TTS, dùng chung hạ tầng với nhắc sự kiện). Audio cache theo thuốc+giờ (nội dung không đổi theo ngày). TTS tắt → audio_url=null, app tự hiển thị chữ.
- **Quyền:** Đăng nhập
- **Path:** `:logId`
- **Trả về:** `{ success: true, data: { text, audio_url: audioUrl } }`
- **Lỗi:** `404: Không tìm thấy nhật ký thuốc` · `403: Chỉ nghe được lời nhắc thuốc của chính mình`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/health/bmi-records`

- **Mô tả:** lịch sử tính BMI của người dùng hiện tại
- **Quyền:** Đăng nhập
- **Query:** `limit`
- **Trả về:** `{ success: true, data: { records } }`
- **Trang dùng:** `/health`, `/health/bmi`

### `POST /v1/health/bmi-records`

- **Mô tả:** lưu 1 lần tính BMI (gọi ngay sau /calculate thành công)
- **Quyền:** Đăng nhập
- **Body:** `weight_kg`, `height_cm`, `bmi`, `bmi_category`, `tdee_kcal`, `activity_level`, `gender`
- **Trả về:** `[201] { success: true, data: { record: record[0] } }`
- **Lỗi:** `400: Thiếu dữ liệu BMI để lưu`
- **Trang dùng:** `/health/bmi`

### `POST /v1/health/calculate`

- **Mô tả:** (BMI + TDEE — không cần DB)
- **Quyền:** Đăng nhập
- **Body:** `weight_kg`, `height_cm`, `age`, `activity_level`, `gender`
- **Trả về:** `{ success: true, data: { bmi: parseFloat(bmi.toFixed(1)), bmi_category, tdee_kcal, friendly_message } }`
- **Lỗi:** `400: weight_kg, height_cm, age là bắt buộc` · `400: gender (male/female) là bắt buộc để tính TDEE chính xác` · `400: weight_kg, height_cm hoặc age không hợp lệ`
- **Trang dùng:** `/health/bmi`

### `POST /v1/health/checkin`

- **Mô tả:** ông bà báo trạng thái sức khỏe tới con cháu status: 'healthy' | 'tired' | 'call_me' — giá trị khác trả 400 (F-010)
- **Quyền:** Đăng nhập + rate-limit (checkinLimiter)
- **Body:** `family_id`, `message`, `status`
- **Trả về:** `{ success: true, data: { sent: recipients > 0, recipients, health_status: healthStatus } }`
- **Lỗi:** `401: Chưa đăng nhập` · `400: family_id là bắt buộc` · `403: Không phải thành viên gia đình này`
- **Trang dùng:** `/elder-home`

### `POST /v1/health/prescriptions/scan`

- **Mô tả:** nhận văn bản đã đọc được từ ảnh đơn thuốc (OCR chạy NGAY TRÊN ĐIỆN THOẠI qua Google ML Kit — miễn phí, xem src/services/ocrService.ts phía app), tách thành danh sách thuốc gợi ý để người dùng xem…
- **Quyền:** Đăng nhập
- **Body:** `user_id`, `image_url`, `raw_text`
- **Trả về:** `[201] { success: true, data: { scan_id: scanId, raw_text: rawText, medications } }`
- **Lỗi:** `400: user_id là bắt buộc` · `403: Bạn không có quyền quét đơn thuốc cho người này` · `400: image_url là bắt buộc` · `422: Không nhận dạng được chữ trong ảnh — hãy chụp rõ nét, đủ sáng rồi thử lại`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `POST /v1/health/prescriptions/:scanId/confirm`

- **Mô tả:** người dùng đã xem/sửa xong ở màn hình review, tạo lịch uống thuốc thật (ghi vào bảng `medications`, dùng chung logic tạo thuốc thủ công).
- **Quyền:** Đăng nhập
- **Body:** `medications`, `medication_name`, `dosage`, `reminder_times`, `start_date`, `end_date`, `notes`
- **Path:** `:scanId`
- **Trả về:** `[201] { success: true, data: { medications: created } }`
- **Lỗi:** `404: Không tìm thấy lượt quét` · `403: Bạn không có quyền xác nhận lượt quét này` · `409: Lượt quét này đã được lưu trước đó` · `400: Cần ít nhất 1 thuốc để lưu` · `400: Không có thuốc hợp lệ để lưu (thiếu tên hoặc ngày bắt đầu)`
- **Trang dùng:** `/health/medications`

### `POST /v1/health/prescriptions/scan-image`

- **Mô tả:** quét ảnh đơn thuốc bằng AI vision (web app). Khác /scan: không cần raw_text client-side; server tự gọi AI để nhận dạng + tách thuốc. Ảnh đơn thuốc là dữ liệu SỨC KHOẺ gửi tới bên thứ ba → cần:…
- **Quyền:** Đăng nhập + rate-limit (scanImageLimiter)
- **Body:** `user_id`, `image_url`, `family_id`
- **Trả về:** `[201] { success: true, data: { scan_id: scanId, medications } }`
- **Lỗi:** `400: user_id là bắt buộc` · `400: image_url là bắt buộc` · `403: Bạn không có quyền quét đơn thuốc cho người này` · `400: Ảnh không hợp lệ hoặc đã hết hạn. Hãy tải ảnh đơn thuốc lên lại.`
- **Trang dùng:** `/health/medications`

### `DELETE /v1/health/prescriptions/:scanId`

- **Mô tả:** bỏ qua kết quả quét (không tạo lịch thuốc nào)
- **Quyền:** Đăng nhập
- **Path:** `:scanId`
- **Trả về:** `{ success: true, data: { message: 'Đã bỏ qua lượt quét' } }`
- **Lỗi:** `404: Không tìm thấy lượt quét` · `403: Bạn không có quyền bỏ qua lượt quét này`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

---

## I. Gói & thanh toán

### `GET /v1/subscriptions/plans`

- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { plans, payments_enabled: PAYMENTS_ENABLED } }`
- **Trang dùng:** `/family-group/add-elder`

### `POST /v1/subscriptions/checkout`

- **Quyền:** Đăng nhập + rate-limit (checkoutLimiter)
- **Body:** `family_id`, `plan`, `payment_method`
- **Trả về:** `{ success: true, data: { transaction_id: recentTx.id, payment_url: 'mock', expires_in_seconds: 1800 } }` · `{ success: true, data: { transaction_id: txId, payment_url: link.checkoutUrl, expires_in_seconds: 900, payos: { qr_code: link.qrCode, checkout_url: link.checkoutUrl, account_number: link.accountNumber, account_name: link.accountNa`
- **Lỗi:** `400: family_id và plan là bắt buộc` · `400: Gói không hợp lệ` · `400: Gói Miễn phí không cần thanh toán` · `403: Bạn không thuộc gia đình này` · `403: Chỉ con cháu mới có thể nâng cấp gói`
- **Trang dùng:** `/subscription/payment`

### `POST /v1/subscriptions/payos/webhook`

- **Mô tả:** PUBLIC (không cần auth, PayOS gọi trực tiếp)
- **Quyền:** Công khai (không cần đăng nhập)
- **Trả về:** `{ error: 0 }` · `{ error: 0 }`
- **Lỗi:** `403: Chỉ con cháu mới xem được thông tin gói và thanh toán`
- **Trang dùng:** `PayOS (máy chủ PayOS gọi, không phải web)`

### `GET /v1/families/:fid/subscription`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { ...sub, storage_percent: storagePercent } }`
- **Trang dùng:** `/home`, `/memories/:id`, `/family-group/add-elder`, `/subscription`

### `GET /v1/families/:fid/transactions`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { transactions } }`
- **Trang dùng:** `/subscription/history`

### `GET /v1/families/:fid/transactions/:txid`

- **Mô tả:** trạng thái 1 giao dịch, web dùng để chờ thanh toán QR. Theo dõi theo giao dịch thay vì so plan hiện tại: gia hạn đúng gói đang dùng thì plan đã trùng sẵn, so plan sẽ báo "thành công" trước khi người…
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`, `:txid`
- **Trả về:** `{ success: true, data: { transaction: tx } }`
- **Lỗi:** `404: Không tìm thấy giao dịch`
- **Trang dùng:** `/subscription/result`

---

## J. Thông báo & đẩy

### `GET /v1/notifications`

- **Mô tả:** danh sách + số chưa đọc.
- **Quyền:** Đăng nhập
- **Query:** `page`, `limit`
- **Trả về:** `{ success: true, data: { notifications: parsed, unread_count: unreadRow?.unread ?? 0, pagination: { page, limit, total: totalRow?.total ?? 0 } }, }`
- **Trang dùng:** `/notifications`

### `GET /v1/notifications/unread-count`

- **Mô tả:** riêng cho badge chuông, không cần tải cả danh sách.
- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { unread_count: row?.unread ?? 0 } }`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`

### `POST /v1/notifications/:id/read`

- **Quyền:** Đăng nhập
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { message: 'Đã đánh dấu đã đọc' } }`
- **Trang dùng:** `/notifications`

### `POST /v1/notifications/read-all`

- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { message: 'Đã đánh dấu tất cả đã đọc' } }`
- **Trang dùng:** `/notifications`

### `DELETE /v1/notifications/:id`

- **Quyền:** Đăng nhập
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { message: 'Đã xoá thông báo' } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/push/public-key`

- **Mô tả:** khoá công khai VAPID để trình duyệt tạo subscription. enabled=false → ẩn nút "Bật thông báo".
- **Quyền:** Công khai (không cần đăng nhập)
- **Trả về:** `{ success: true, data: { enabled: isPushEnabled(), public_key: isPushEnabled() ? getPublicKey() : null } }`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`

### `POST /v1/push/subscribe`

- **Mô tả:** { endpoint, keys: { p256dh, auth } } — đăng ký nhận thông báo đẩy trên thiết bị này.
- **Quyền:** Đăng nhập + rate-limit (subscribeLimiter)
- **Body:** `endpoint`, `keys`, `auth`
- **Trả về:** `[201] { success: true, data: { subscribed: true } }`
- **Lỗi:** `503: Thông báo đẩy chưa được bật trên máy chủ` · `400: Địa chỉ thông báo không hợp lệ` · `400: Khoá thông báo không hợp lệ`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`

### `DELETE /v1/push/subscribe`

- **Mô tả:** { endpoint } — tắt thông báo đẩy trên thiết bị này (chỉ subscription của chính mình).
- **Quyền:** Đăng nhập
- **Body:** `endpoint`
- **Trả về:** `{ success: true, data: { subscribed: false } }`
- **Lỗi:** `400: endpoint là bắt buộc`
- **Trang dùng:** `/settings (PushToggle, tắt thông báo đẩy)`

---

## K. Hôm nay, tìm kiếm, tổng hợp & trợ lý

### `GET /v1/families/:fid/members/:uid/today`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `date`
- **Path:** `:fid`, `:uid`
- **Trả về:** `{ success: true, data: summary }`
- **Lỗi:** `400: date không hợp lệ — dùng định dạng YYYY-MM-DD` · `404: Không tìm thấy thành viên trong gia đình này`
- **Trang dùng:** `/elder-care`, `/elder-home`, `/family-group/members/:userId`

### `GET /v1/families/:fid/tasks/today`

- **Mô tả:** danh sách nhiệm vụ hôm nay (tính từ dữ liệu thật, xem services/homeTasks.ts)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: await buildHomeTasks(req.params.fid, req.user!.id) }`
- **Lỗi:** `403: Chỉ người chăm sóc mới xem được nhiệm vụ hôm nay`
- **Trang dùng:** `/home`, `Khung ứng dụng (mọi trang sau đăng nhập)`

### `PUT /v1/families/:fid/tasks/:key/ack`

- **Mô tả:** đánh dấu "đã nhắc / đã gọi" cho cả gia đình (chỉ nhiệm vụ đang tồn tại hôm nay)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (ackLimiter)
- **Path:** `:fid`, `:key`
- **Trả về:** `{ success: true, data: { task: after.tasks.find(t => t.key === key) ?? null, summary: after.summary } }`
- **Lỗi:** `403: Chỉ người chăm sóc mới đánh dấu được nhiệm vụ` · `400: Mã nhiệm vụ không hợp lệ` · `404: Nhiệm vụ này không còn nữa (có thể người thân đã tự làm xong)`
- **Trang dùng:** `/home`

### `DELETE /v1/families/:fid/tasks/:key/ack`

- **Mô tả:** bỏ dấu "đã nhắc" (bấm nhầm)
- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (ackLimiter)
- **Path:** `:fid`, `:key`
- **Trả về:** `{ success: true, data: { ok: true } }`
- **Lỗi:** `403: Chỉ người chăm sóc mới bỏ được dấu nhiệm vụ` · `400: Mã nhiệm vụ không hợp lệ`
- **Trang dùng:** `/home`

### `GET /v1/families/:fid/search`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `q`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { memories: [], events: [], members: [], greetings: [] } }` · `{ success: true, data: { memories, events, members, greetings: parsedGreetings } }`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`

### `GET /v1/families/:fid/year-in-review`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `year`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { year, total_memories: memoryCountRow?.total ?? 0, total_photos: photoCountRow?.total ?? 0, total_greetings: greetingCountRow?.total ?? 0, total_family_events: occurrences.length, top_contributor: topContri`
- **Lỗi:** `400: year không hợp lệ`
- **Trang dùng:** `/memories/year-review`

### `GET /v1/families/:fid/ai-settings`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { ai_enabled: !!fam.ai_enabled, ai_enabled_at: fam.ai_enabled_at, can_manage: req.familyRole === 'admin', available: aiGloballyEnabled(), features: publicAiFlags(), }, }`
- **Lỗi:** `403: Chỉ con cháu xem được mục này` · `404: Không tìm thấy gia đình`
- **Trang dùng:** `/settings`

### `PUT /v1/families/:fid/ai-settings`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + vai trò requireFamilyRole
- **Body:** `ai_enabled`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { ai_enabled: v } }`
- **Lỗi:** `400: ai_enabled phải là true hoặc false`
- **Trang dùng:** `/settings`

### `POST /v1/families/:fid/memories/:mid/ai/suggest`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid` + rate-limit (suggestLimiter)
- **Path:** `:fid`, `:mid`
- **Trả về:** `{ success: true, data: { ...hit.value, cached: true } }` · `{ success: true, data: { ...suggestion, cached: false } }`
- **Lỗi:** `404: Không tìm thấy kỷ niệm` · `400: Kỷ niệm chưa có ảnh để gợi ý. Hãy thêm ảnh trước.` · `422: AI chưa đưa ra được gợi ý phù hợp. Hãy thử lại.`
- **Trang dùng:** `/memories/:id`

### `GET /v1/families/:fid/widget`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { widget_state: state } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `POST /v1/assistant/ask`

- **Mô tả:** { text, family_id? } — hỏi trợ lý (không LLM: an toàn → dữ liệu của chính họ → FAQ → chuyển con cháu).
- **Quyền:** Đăng nhập + rate-limit (askLimiter)
- **Body:** `family_id`
- **Trả về:** `{ success: true, data: { ...answer, audio_url } }`
- **Lỗi:** `400: Bác hãy nói hoặc gõ câu hỏi (tối đa ${MAX_TEXT} ký tự) ạ` · `403: Bạn chưa thuộc gia đình nào`
- **Trang dùng:** `/assistant`

### `POST /v1/assistant/forward`

- **Mô tả:** { text } — ông bà CHỦ ĐỘNG bấm "Nhắn con cháu": gửi câu hỏi tới con cháu trong gia đình.
- **Quyền:** Đăng nhập + rate-limit (forwardLimiter)
- **Trả về:** `{ success: true, data: { sent, message: sent ? 'Con đã nhắn cho con cháu rồi ạ.' : 'Con chưa nhắn được — bác gọi điện cho con cháu giúp con nhé.' } }`
- **Lỗi:** `400: Câu cần nhắn không hợp lệ`
- **Trang dùng:** `/assistant`

### `GET /v1/families/:fid/digests`

- **Quyền:** Đăng nhập + thành viên gia đình `:fid`
- **Query:** `limit`
- **Path:** `:fid`
- **Trả về:** `{ success: true, data: { digests } }`
- **Lỗi:** `403: Chỉ con cháu xem được bản tin tuần`
- **Trang dùng:** `/digest`

### `GET /v1/digest/settings`

- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { digest_opt_in: row ? !!row.digest_opt_in : true } }`
- **Trang dùng:** `/settings`

### `PUT /v1/digest/settings`

- **Quyền:** Đăng nhập
- **Body:** `digest_opt_in`
- **Trả về:** `{ success: true, data: { digest_opt_in: v } }`
- **Lỗi:** `400: digest_opt_in phải là true hoặc false`
- **Trang dùng:** `/settings`

---

## L. Thiệp yêu thương (guiyeuthuong.goldenmemories.vn)

### `POST /v1/greeting-cards`

- **Mô tả:** tạo thiệp (bắt buộc đăng nhập)
- **Quyền:** Đăng nhập + rate-limit (createLimiter)
- **Body:** `recipient_name`, `message`, `template`, `occasion`, `sender_name`
- **Trả về:** `[201] { success: true, data: { id, template: tpl, occasion: occ } }`
- **Lỗi:** `400: recipient_name và message là bắt buộc` · `400: Lời chúc tối đa ${MAX_MESSAGE_LEN} ký tự` · `400: Tên người nhận quá dài`
- **Trang dùng:** `Thiệp: /tao-thiep`

### `GET /v1/greeting-cards/mine`

- **Mô tả:** danh sách thiệp đã tạo (yêu cầu đăng nhập)
- **Quyền:** Đăng nhập
- **Trả về:** `{ success: true, data: { cards } }`
- **Trang dùng:** `Thiệp: /thiep-cua-toi`

### `GET /v1/greeting-cards/:id`

- **Mô tả:** xem thiệp (công khai)
- **Quyền:** rate-limit (viewLimiter)
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { card } }`
- **Lỗi:** `404: Thiệp không tồn tại`
- **Trang dùng:** `Thiệp: /v/:id`

---

## M. Quản trị hệ thống (admin.html)

### `POST /v1/admin/auth/login`

- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Trả về:** `{ success: true, data: { access_token: signed.token, expires_in: signed.expiresInSec, admin: { email: account.email, role: account.role } } }`
- **Lỗi:** `503: Chức năng quản trị chưa được cấu hình` · `429: Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ` · `401: Email hoặc mật khẩu không đúng`
- **Trang dùng:** `Admin: /login`

### `GET /v1/admin/auth/me`

- **Mô tả:** xác nhận phiên admin còn hiệu lực (web admin dùng khi tải trang).
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Trả về:** `{ success: true, data: { admin: { email: req.admin!.email, role: req.admin!.role } } }`
- **Trang dùng:** `Admin: phiên`

### `POST /v1/admin/auth/logout`

- **Mô tả:** revoke token hiện tại ngay lập tức (không cần đợi hết TTL).
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Query:** `demo`
- **Trả về:** `{ success: true, data: { message: 'Đã đăng xuất' } }`
- **Trang dùng:** _chưa thấy trang web nào gọi (có thể dành cho app di động, widget, webhook hoặc tính năng chưa nối UI)_

### `GET /v1/admin/overview`

- **Mô tả:** số liệu tổng quan toàn hệ thống
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Trả về:** `{ success: true, data: { users: { total: totalUsers, new_7d: newUsers7d, active_7d: activeUsers7d, locked: lockedUsers }, families: { total: totalFamilies }, content: { memories: totalMemories, photos: totalPhotos, audio: totalAud`
- **Trang dùng:** `Admin: /`

### `GET /v1/admin/timeseries`

- **Mô tả:** số liệu theo ngày cho biểu đồ (7–60 ngày)
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Query:** `days`
- **Trả về:** `{ success: true, data: { days, series: [...byDate.values()] } }`
- **Trang dùng:** `Admin: /`

### `GET /v1/admin/users`

- **Mô tả:** danh sách người dùng
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Query:** `search`, `limit`, `offset`, `kind`, `role`, `locked`, `plan`, `active`, `sort`, `order`
- **Trả về:** `{ success: true, data: { users, total, demo_total: demoTotal } }`
- **Trang dùng:** `Admin: /users`

### `PATCH /v1/admin/users/:id`

- **Mô tả:** khoá/mở khoá tài khoản người dùng. Việc CẤP/THU QUYỀN ADMIN đã bị gỡ hoàn toàn: admin là tài khoản cố định ngoài bảng users nên không có gì để cấp.
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Path:** `:id`
- **Trả về:** `{ success: true, data: { user } }`
- **Lỗi:** `400: Chỉ hỗ trợ khoá/mở khoá: cần trường is_locked (true/false)` · `404: Không tìm thấy người dùng`
- **Trang dùng:** `Admin: /users`

### `GET /v1/admin/families`

- **Mô tả:** danh sách gia đình + gói + dung lượng, có pagination. Sau migration 029: free = 0đ/500MB, basic = 129k/2GB, premium = 179k/10GB, family_plus = 249k/50GB. expires_at NULL = chưa từng thanh toán (gói…
- **Quyền:** Token admin (viewer chỉ đọc; ghi cần quyền admin)
- **Query:** `page`, `limit`
- **Trả về:** `{ success: true, data: { families, pagination: { page, limit, total: totalRow?.total ?? 0 } } }`
- **Trang dùng:** `Admin: /families`

---

## N. Hệ thống & thống kê

### `POST /v1/track/visit`

- **Quyền:** rate-limit (visitLimiter)
- **Body:** `platform`, `path`
- **Trả về:** `{ success: true, data: { ok: true } }`
- **Trang dùng:** `Khung ứng dụng (mọi trang sau đăng nhập)`

### `GET /health`

- **Mô tả:** Kiểm tra sống
- **Quyền:** Công khai (không cần đăng nhập)
- **Trả về:** `{ status: 'ok', uptime }`
- **Trang dùng:** `Giám sát hạ tầng (healthcheck)`
