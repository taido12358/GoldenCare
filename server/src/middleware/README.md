# server/src/middleware

Express middleware.

## Files

| File | Mô tả |
|------|-------|
| `auth.ts` | JWT verification, attach `req.user` |
| `adminAuth.ts` | Admin role verification |
| `errorHandler.ts` | Global error handler, map lỗi thành HTTP response |
| `rateLimit.ts` | Rate limiting (express-rate-limit) |

## Chi tiết

### `auth.ts`

```typescript
// Dùng trên tất cả protected routes
router.get('/protected', requireAuth, handler);

// req.user sau khi pass middleware
interface AuthUser {
  id: number;
  email: string;
  role: 'grandchild' | 'elder' | 'admin';
  familyId: number;
}
```

### `errorHandler.ts`

Bắt tất cả lỗi chưa được handle, map thành response có format:

```json
{
  "error": "MESSAGE_KEY",
  "message": "Human readable message"
}
```

Lỗi validation từ DB → 400, auth → 401, permission → 403, not found → 404.
