# Caching Strategy

## Hiện trạng

Dự án hiện dùng caching đơn giản, chưa có Redis.

## Client-side caching (Web)

### Page cache

`web/src/utils/pageCache.ts` — in-memory cache cho tab switching:

```typescript
// Cache 5 phút, invalidate khi user action
setCache('home-tasks', data, 300_000);
const cached = getCache('home-tasks');
```

### Service Worker (PWA)

- Cache static assets (JS, CSS, fonts) — network-first với fallback
- Cache API responses chọn lọc cho offline mode

### React Query

- Server state được cache bởi React Query (stale time tùy endpoint)
- Background refetch khi window focus

## Server-side caching

Hiện tại: không có caching layer (không Redis, không Memcached).

Kế hoạch tương lai:
- Redis cho session tokens
- Redis cho rate limiting counters  
- Cache digest AI result (tốn kém, không cần regenerate trong ngày)

## Database query caching

MySQL query cache đã bị remove từ MySQL 8. Dùng application-level cache khi cần.

## CDN

Ảnh và media được serve qua Cloudflare R2 + CDN — không qua server.
Cache TTL: 1 năm cho ảnh đã upload (immutable).
