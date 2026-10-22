# server/src/config

Configuration và initialization cho backend.

## Files

| File | Mô tả |
|------|-------|
| `db.ts` | MySQL connection pool (mysql2) |
| `env.ts` | Validate và export environment variables |
| `jwt.ts` | JWT sign/verify helpers |
| `adminAuth.ts` | Admin credentials từ env |
| `ai.ts` | OpenRouter API client config |
| `features.ts` | Feature flags (bật/tắt tính năng) |
| `uploadTypes.ts` | Allowed MIME types cho upload |

## Environment variables

Tất cả env vars được validate trong `env.ts` khi server start.
Nếu thiếu required var → server crash ngay với message rõ ràng.

Xem `.env.example` ở root project để biết danh sách đầy đủ.

## Feature flags

```typescript
import { isEnabled } from './features';

if (isEnabled('ai_digest')) {
  // chạy AI digest
}
```

Feature flags cho phép bật/tắt tính năng theo môi trường (dev/staging/prod).
