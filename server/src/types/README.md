# server/src/types

TypeScript type declarations và extensions.

## Files

| File | Mô tả |
|------|-------|
| `express.d.ts` | Extend Express `Request` với `user` property |

## Express Request extension

```typescript
// express.d.ts
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
        role: 'grandchild' | 'elder' | 'admin';
        familyId: number;
      };
    }
  }
}
```

Sau khi `requireAuth` middleware chạy, `req.user` luôn có giá trị trong route handlers.

## Shared types

Types dùng chung giữa routes và services nên được đặt ở đây hoặc trong file tương ứng trong `routes/` / `services/`.
