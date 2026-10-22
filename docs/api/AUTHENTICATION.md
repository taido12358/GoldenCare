# Authentication

## Tổng quan

Golden Memories dùng JWT (JSON Web Token) cho authentication.

## Luồng đăng nhập

### Email + OTP

```
1. POST /api/auth/request-otp  { email }
   → Server gửi OTP 6 số qua email (Brevo)
   
2. POST /api/auth/verify-otp   { email, otp }
   → Server trả về { token, user }
```

### Google OAuth

```
1. GET /api/auth/google
   → Redirect đến Google consent screen
   
2. GET /api/auth/google/callback?code=...
   → Server verify, tạo/update user, trả về { token, user }
```

## JWT Token

```typescript
// Payload
{
  id: number;
  email: string;
  role: 'grandchild' | 'elder' | 'admin';
  familyId: number;
  iat: number;
  exp: number;  // 30 ngày
}
```

## Gửi token

```http
Authorization: Bearer <token>
```

## Refresh

Không có refresh token. Khi token hết hạn (30 ngày), user đăng nhập lại.

## Rate limiting

- OTP request: 3 lần/phút/email
- Login: 10 lần/phút/IP
