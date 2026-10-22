# Security Architecture

## Authentication & Authorization

- JWT tokens (30 ngày expiry)
- OTP qua email (Brevo) — 6 số, 5 phút TTL
- Google OAuth 2.0
- Role-based access control: `grandchild`, `elder`, `admin`

## Elder Protection

Ông bà (`role: elder`) được bảo vệ đặc biệt:
- **Không bao giờ** thấy thông tin thanh toán
- **Không bao giờ** thấy cảnh báo dung lượng
- Không thể thực hiện thao tác tài chính

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| OTP request | 3/phút/email |
| Login | 10/phút/IP |
| Upload | 20/phút/user |
| API chung | 100/phút/IP |

## File Upload Security

- Whitelist MIME types (chỉ ảnh/video/audio)
- Giới hạn file size theo gói dịch vụ
- Presigned URL từ Cloudflare R2 — không qua server
- Quota enforcement server-side (không chỉ client)

## Database

- Tất cả queries dùng parameterized statements (mysql2)
- Không raw SQL từ user input
- Sensitive data không log (password, token, OTP)

## CORS

Production: chỉ cho phép domain `goldenmemories.vn` và `taido.fun`.

## Headers

- Helmet.js: X-Frame-Options, X-Content-Type-Options, HSTS
- CSP header trên web frontend
