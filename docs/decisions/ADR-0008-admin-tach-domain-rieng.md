# ADR-0008: Tách trang quản trị sang tên miền riêng, 1 tài khoản admin cố định

Date: 2026-09-21
Status: Accepted

## Context

Trang `/admin` từng nằm chung web + chung API + chung JWT với người dùng thường: admin là cột `users.is_admin` / `can_view_reports`, **tự nâng quyền** nếu email/SĐT trùng `ADMIN_EMAILS` (mọi đường đăng nhập, kể cả tài khoản mới tạo), `PATCH /admin/users/:id` cấp/thu quyền cho người khác, token admin cùng `JWT_SECRET`/payload với token người dùng (không `aud`), token lưu `localStorage`, refresh token tới 365 ngày, không rate limit riêng, không audit log. Người dùng yêu cầu tách admin sang `adminExe.goldenmemories.vn` và chỉ có **một tài khoản admin cố định**.

## Decision

- **Tên miền**: `adminexe.goldenmemories.vn` (DNS không phân biệt hoa/thường). Web admin là **bản build riêng** (`vite build --mode admin` → `dist-admin/`, `web/admin.html`, `web/src/admin/`), chạy ở service `web-admin` (`web/Dockerfile.admin`), chỉ chứa code admin — không có code web người dùng, không Google Sign-In.
- **Tài khoản**: đúng 1, khai báo bằng env `ADMIN_LOGIN_EMAIL` + `ADMIN_PASSWORD_HASH` (scrypt của Node, định dạng `scrypt:N:r:p:salt:hash` — dùng `:` thay `$` vì Docker Compose nội suy `$` trong `.env`). **Không** nằm trong bảng `users`, không đăng ký, không cấp quyền qua API. Tạo hash: `npm run admin:hash:prod` (đọc mật khẩu từ STDIN).
- **Token**: `POST /v1/admin/auth/login` trả JWT HS256 ký bằng `ADMIN_JWT_SECRET` (≠ `JWT_SECRET`), `aud="admin"`, `iss` riêng, hạn ngắn (mặc định 60 phút, không refresh). Middleware `requireAdminToken` cho toàn bộ `/v1/admin/*`; `requireAuth` từ chối token admin và ngược lại. Web admin lưu token trong `sessionStorage` (khoá `gm-admin-auth`).
- **Chống dò mật khẩu**: giới hạn theo IP (5 lần sai/15 phút) + khoá toàn cục (20 lần sai/15 phút), rate limit 10 req/phút, so sánh thời gian không đổi, thông báo lỗi chung; audit log bền (`admin_audit_log`, migration 020) cho đăng nhập và khoá/mở khoá.
- **Gỡ cơ chế cũ**: `ADMIN_EMAILS` tự nâng quyền, cấp/thu `is_admin`/`can_view_reports`, `requireAdmin`/`requireReportAccess`; migration 020 đặt lại quyền admin cũ về 0. Admin chỉ còn khoá/mở khoá người dùng và xem thống kê.
- **CORS theo nhánh route**: `/v1/admin/*` chỉ cho `ADMIN_ORIGIN`; route người dùng loại origin admin. **CSP/nginx riêng** cho admin (`security-headers-admin.conf`, `nginx-admin.conf`): không script ngoài, `connect-src` chỉ API, `noindex`, `no-referrer`.
- **Hạ tầng**: Cloudflare Tunnel thêm route `adminexe.goldenmemories.vn` → `http://web-admin:80` (chứng chỉ Universal SSL đã phủ `*.goldenmemories.vn`). Khuyến nghị thêm Cloudflare Access (allowlist email) làm lớp thứ hai.

## Alternatives Considered

- Email OTP tới 1 email cố định — tái dùng SMTP nhưng an toàn phụ thuộc hộp thư.
- Email + mật khẩu + TOTP — an toàn nhất nhưng thêm code/bước thiết lập; có thể bổ sung sau.
- Giữ admin trong `users` — không đảm bảo "chỉ 1 admin" và vẫn dùng chung bề mặt tấn công.

## Consequences

- Mất khả năng cấp admin cho người khác — chủ đích. Đổi/đặt lại mật khẩu admin = đổi `ADMIN_PASSWORD_HASH` trong `.env` rồi khởi động lại `api`; nên giữ bản sao `.env` ngoài VPS.
- Bộ đếm chống dò nằm trong RAM (reset khi khởi động lại); audit log bền trong DB.
- Web người dùng mất route `/admin`; số liệu truy cập vẫn ghi qua `trackWebVisit` (`services/trackService.ts`).
