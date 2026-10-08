# Security Rules

- Không lưu token/secret trong code — luôn qua `.env`, không commit `.env` thật (chỉ commit `.env.example`).
- OTP dev mode (`SMS_PROVIDER=console`, `EMAIL_PROVIDER=console`) in ra terminal **chỉ dùng cho dev** — không được bật ở production (`taido/deploy/` phải cấu hình provider thật trước khi go-live).
- Chỉ **Con cháu** (`admin`/`member`) mới thấy màn hình thanh toán — Ông bà (`elder`) không bao giờ thấy thông báo dung lượng/gói cước (kiểm tra role trước khi render, không chỉ ẩn UI phía client).
- Auth: JWT + refresh token; Google Sign-In dùng Google Identity Services (không phải Gmail API) — xem [`../../taido/app-google-signin.md`](../../taido/app-google-signin.md).
- Không có security checklist chính thức riêng — khi cần review bảo mật, dùng skill `security-review` của Claude Code thay vì tự suy diễn.
