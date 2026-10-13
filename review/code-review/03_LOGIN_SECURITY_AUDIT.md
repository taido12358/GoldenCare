# 03 — LOGIN / AUTH SECURITY AUDIT (GoldenCare, 2026-10-05)

> Phương pháp: đọc toàn bộ code xác thực backend + web + cấu hình deploy. **Không có test nào được chạy** (không có Node/MySQL — xem `05_TEST_RESULTS.md`). Nhãn `CONFIRMED` = chứng minh bằng đọc code, chưa tái hiện động. Mã F-xxx tham chiếu `06_FINDINGS.md`.

## 1. Kiến trúc đăng nhập

| Thành phần | Thực tế trong code |
|---|---|
| Phương thức cho người dùng | (1) **Email OTP** + magic link, (2) **Google ID token**, (3) **Ghép QR/link cho ông bà** (tài khoản `is_managed`), (4) SMS-OTP **chỉ dev** (`SMS_LOGIN_ENABLED = DEV_OTP_ENABLED`; production trả 501) |
| Phiên | **Bearer token** (không cookie): access JWT HS256 (`JWT_SECRET`, mặc định **7 ngày**), refresh JWT (`REFRESH_TOKEN_SECRET`, 30 ngày; **365 ngày** cho tài khoản ghép) lưu **SHA-256** trong `refresh_tokens`, xoay vòng mỗi lần refresh |
| Admin | **1 tài khoản cố định** từ env (`ADMIN_LOGIN_EMAIL`, `ADMIN_PASSWORD_HASH` scrypt), token riêng `ADMIN_JWT_SECRET`, `aud=admin`, TTL ≤ 60 phút, `jti` thu hồi in-RAM |
| Phân quyền | **Không dựa vào `role` trong JWT** (`req.user.role` không được dùng ở đâu); mỗi route truy vấn DB (`requireFamilyMember`, `requireFamilyRole`, `requireGroupAccess/Role`) |
| Khoá tài khoản | `is_locked` kiểm tra mỗi request, cache RAM 30s, `invalidateLockCache` khi admin khoá |
| Web | Zustand `persist` → `localStorage['gm-auth']` (user + access + refresh); interceptor axios tự refresh; guard route phía client |
| Mobile | Zustand + MMKV (không mã hoá); `allowBackup=false` |

Luồng chính (email OTP): `POST /auth/email/request` → sinh OTP 6 số (`randomInt`) + token magic-link 32 byte → `email_otp_codes` (OTP **plaintext**) → SMTP → `POST /auth/email/verify` (`checkOtpCode`) → `findOrCreateUserByEmail` (`INSERT IGNORE`) → `issueSession`.

## 2. Đánh giá theo yêu cầu

### 2.1 OTP
| Câu hỏi | Kết luận | Bằng chứng |
|---|---|---|
| Đủ entropy / CSPRNG? | **Có**: `crypto.randomInt(100000,1000000)` (≈ 19,8 bit — 900k khả năng). Magic-link token 256 bit | `auth.ts:177,245-246` |
| Predictable? | Không | |
| Lưu plaintext trong DB? | **Có** (`code` thô) — F-023 | `auth.ts:179,248`, `otpService.ts:18-23` |
| Hash OTP? | Không | |
| Hết hạn đúng? | **NEEDS_VERIFICATION** — logic `expires_at > NOW()` đúng, nhưng `expires_at` ghi bằng `Date` JS (`+07:00`) còn MySQL phiên UTC ⇒ có thể ~7h10p (F-011) | `auth.ts:178,247`, `otpService.ts:19`, `db.ts:16` |
| Dùng lại? | Bị chặn sau thành công (`used=1`); **race**: 2 verify song song cùng mã đều qua (cùng nhận phiên) — P3 | `auth.ts:268-274` |
| Brute-force? | Chặn **5 lần/mã** (`attempts` lưu DB, bền qua restart) + limiter RAM 10/10 phút/(IP, email). **Nhưng**: xin mã mới (cooldown 60s) reset bộ đếm ⇒ trần ≈ 5 đoán/phút/email ⇒ ~0,8%/ngày duy trì; key limiter không `trim` ⇒ bypass bằng khoảng trắng — F-023 | `otpService.ts`, `rateLimit.ts:53-57` |
| Giới hạn xin OTP? | 5/10 phút/(IP, email) + **60 giây cooldown phía DB** (đúng chuẩn hoá email) ⇒ tốt chống mail-bomb | `auth.ts:225-241` |
| Giới hạn verify? | Có (10/10 phút) | `auth.ts:24-25` |
| Spam email? | Giới hạn như trên; nhưng không CAPTCHA, kẻ tấn công vẫn gửi ≤1 mail/phút tới nạn nhân bất kỳ | |
| Bypass OTP? | Chỉ `111111` khi `ALLOW_DEV_OTP=1` **và** `NODE_ENV!=='production'`; production từ chối khởi động nếu `ALLOW_DEV_OTP=1` | `auth.ts:41,199`, `env.ts:14-16` |
| Race khi verify? | Có (xem "Dùng lại") | |
| OTP bị log ở production? | **Không**: `logger.debug` chỉ in khi `NODE_ENV!=='production'` | `utils/logger.ts:12-14` |
| `console` provider vô tình bật production? | `validateProductionEnv` chặn trường hợp **không có** phương thức đăng nhập nào, nhưng **cho phép** `EMAIL_PROVIDER=console` miễn có `GOOGLE_CLIENT_ID`, và `isEmailEnabled()` trả `true` cho `console` ⇒ người dùng **không nhận được mã** — F-024 | `emailService.ts:36-41`, `env.ts:43-46` |
| SMTP an toàn? | `secure` theo cổng (465), STARTTLS ở 587 (nodemailer mặc định `requireTLS=false` — có thể hạ cấp nếu máy chủ không quảng bá STARTTLS); **không timeout** (F-042); thông tin xác thực chỉ từ env | `emailService.ts:24-34` |

### 2.2 Email/Account enumeration
- `/email/request` luôn trả thành công/đồng nhất cho email hợp lệ, không tiết lộ tài khoản tồn tại. ✔
- `/email/verify` trả cùng thông điệp "Mã không đúng hoặc đã hết hạn". ✔
- Tạo tài khoản tự động khi xác thực lần đầu (không bước đăng ký riêng) ⇒ không có kênh dò. ✔
- Google: liên kết theo email **chỉ khi `email_verified=true`**. ✔ (`auth.ts:319-332`)
- Rủi ro còn lại: **DoS khoá người dùng** (F-023) — kẻ tấn công xin mã liên tục làm vô hiệu mã nạn nhân vừa nhận / làm đầy bucket `email/verify`.

### 2.3 Session / Token / Cookie
| Hạng mục | Kết luận |
|---|---|
| HttpOnly/Secure/SameSite/Domain/Path | **Không áp dụng — không dùng cookie.** Hệ quả: không có CSRF; nhưng token nằm ở `localStorage` ⇒ **XSS đọc được** (F-021). CSP của web (`script-src 'self' https://accounts.google.com/gsi/client`, `frame-ancestors 'none'`, `base-uri 'self'`) giảm thiểu nhưng cho phép `style-src 'unsafe-inline'`, `connect-src https:` (rộng) |
| Secret JWT | Không còn fallback hardcode (`config/jwt.ts:4-6`); `REFRESH_TOKEN_SECRET` tách riêng, production bắt buộc khác `JWT_SECRET` và `ADMIN_JWT_SECRET` ≥ 32 ký tự ✔ |
| Thuật toán | `jwt.verify(token, secret)` mặc định HS256; admin ép `algorithms:['HS256']`, `aud`, `iss` ✔ |
| Hạn access | **7 ngày** (mặc định) — dài; không `jti`/không thu hồi (F-021) |
| Refresh | Xoay vòng ✔, lưu băm ✔, **không nguyên tử** (SELECT→DELETE→INSERT), không phát hiện tái sử dụng, web coi 401 là đăng xuất ⇒ đa tab văng (F-022). Tài khoản ghép: 365 ngày |
| Session fixation | Không có session id do client chọn ⇒ không áp dụng |
| Session hijacking | Token bị đánh cắp dùng được tới hết hạn kể cả sau logout (F-021); **không ràng buộc thiết bị/IP** |
| Nhiều phiên | Cho phép (mỗi lần đăng nhập thêm 1 refresh token); `logout` xoá **tất cả** (F-033) |
| Logout | Server xoá refresh token; client xoá store (`Layout.tsx:56-58`, `SettingsPage.tsx:32-33`). Access token **không** bị vô hiệu |
| Khoá/xoá tài khoản | Khoá ⇒ chặn ≤30s ✔ (`middleware/auth.ts`); `DELETE /auth/me` đặt `is_locked=1`, xoá refresh token ✔ |
| Đồng bộ nhiều tab | `storage` event → `rehydrate` ✔ (nhưng kết hợp F-022) |

### 2.4 Rate limiting & brute force
- `rateLimit` **trong RAM** (`Map`), mất khi restart; khoá kép IP + (phone/email); `trust proxy 1` đúng với kiến trúc **Cloudflare Tunnel → container API (`expose` chỉ nội bộ)** — `req.ip` là phần tử cuối của `X-Forwarded-For` do Cloudflare thêm.
- Hạn chế: key không chuẩn hoá (`trim`), chỉ IP với route đăng nhập Google/refresh/pairing; IP chia sẻ (CGNAT/wifi gia đình) dùng chung hạn mức (F-032); không giới hạn theo **tài khoản** cho nhiều route đã đăng nhập; không CAPTCHA/backoff luỹ tiến.
- Admin: `loginBurstLimiter` 10/phút + `adminLoginGuard` (5 sai/IP/15 phút, 20 sai toàn cục/15 phút ⇒ kẻ tấn công có thể **tạm khoá** admin — chấp nhận được, ghi trong code).

### 2.5 Ghép QR/link cho ông bà (đăng nhập không mật khẩu)
Thiết kế tốt: token 32 byte CSPRNG, **chỉ lưu SHA-256**, một lần dùng, hạn 24 giờ, đổi bằng một `UPDATE` điều kiện (nguyên tử), nằm ở **URL fragment** (không vào log/Referer), phải **chạm nút** mới đổi (chống bot xem trước link), thu hồi link cũ khi cấp lại, `revoke_sessions` tuỳ chọn, giới hạn 20/giờ khi tạo, 10/10 phút khi đổi.
Rủi ro còn lại: phiên 365 ngày của máy ông bà (con cháu **admin** thu hồi được); token đã đổi nhưng phiên không được cấp (lỗi DB/mạng) ⇒ mất link (F-034); đăng xuất nhầm khoá ông bà (F-033); ai cầm được link chưa dùng 24 giờ (qua chat/ảnh chụp QR) là chiếm tài khoản ông bà — **chấp nhận rủi ro thiết kế**, nên hiển thị cảnh báo "chỉ gửi cho đúng người".

### 2.6 Google Sign-In
`verifyIdToken({audience: GOOGLE_CLIENT_ID})` ✔; từ chối khi thiếu `sub`; chỉ auto-link theo email đã `email_verified`; xử lý race (`INSERT IGNORE` + SELECT lại) và xung đột email (409) ✔. Chưa kiểm tra `iss`/`hd` ngoài thư viện (mặc định thư viện đã kiểm tra `iss`). Giới hạn 20/10 phút/IP.

## 3. Authorization & cách ly dữ liệu (liên quan đăng nhập)
Xem chi tiết `04_API_SECURITY_AUDIT.md`. Điểm chính:
- **Mô hình tốt:** `requireFamilyMember` gần như phủ kín mọi route `:fid`; `sameFamily` + `share_health` cho dữ liệu sức khoẻ; log thuốc **chỉ sửa được bởi chính chủ** (`health.ts:406`).
- **Lỗ hổng cách ly (P1):** F-002 (xoá file gia đình khác), F-003 (mã mời mọi nhánh), F-007 (dashboard lộ sự kiện riêng tư/bỏ `share_health`), F-014/F-015 (gia đình mồ côi, quyền group không thu hồi), F-016 (không phân quyền xoá/sửa).
- **IDOR theo `fid/uid/mid`:** các route đã kiểm tra: `/:fid/**` (membership), `/:fid/members/:uid/today` (cả `uid` thuộc `fid` + `share_health`), `/health/*?user_id` (`sameFamily`), `/health/medications/:id`, `/health/prescriptions/:scanId`, `/greetings/:gid/react` (`receiver_id=?`), `/notifications/:id` (`user_id=?`), `/families/:id`, `/:id/members`. **Không phát hiện IDOR đọc chéo gia đình** ngoài F-002 (ghi) và F-003 (gián tiếp qua mã mời).

## 4. Ma trận test đăng nhập — **chưa chạy**
Xem `05_TEST_RESULTS.md` §3 (bảng happy path/failure path với "Dự đoán từ code" và cột "Đã chạy? ❌").

## 5. Rủi ro đăng nhập ưu tiên xử lý
| Ưu tiên | Việc | Finding |
|---|---|---|
| 1 | Xác minh múi giờ MySQL & hiệu lực thật của OTP/magic-link/upload token | F-011 |
| 2 | Cấu hình `EMAIL_PROVIDER=smtp` bắt buộc ở production, test gửi thật | F-024 |
| 3 | Thắt chặt brute-force email OTP (bộ đếm theo email, backoff, băm OTP) | F-023 |
| 4 | Rút access token xuống 15–30 phút + thu hồi khi logout; cân nhắc cookie HttpOnly cho refresh | F-021 |
| 5 | Refresh nguyên tử + khoan dung đa tab | F-022 |
| 6 | Không xoá toàn bộ refresh token khi ông bà (tài khoản ghép) đăng xuất/hoặc ẩn nút | F-033 |

## 6. Điểm số xác thực (chủ quan, dựa trên đọc code): **60/100**
Mạnh: CSPRNG, hash refresh/pairing token, token ghép QR, admin tách biệt, fail-fast cấu hình, chống INSERT race, đếm sai OTP lưu DB, không enumeration. Trừ điểm: OTP plaintext và trần brute-force thấp, access token 7 ngày không thu hồi, token ở localStorage, rủi ro lệch múi giờ làm kéo dài TTL OTP (cần xác minh), cấu hình email console dễ gây ngõ cụt, refresh không nguyên tử.
