# Performance Guide

## Frontend (Web)

### Tab switching

Trang chủ có 5 tabs — switch phải dưới 100ms:
- Dùng `pageCache.ts` để cache dữ liệu tab đã load
- Không re-fetch khi switch tab (dùng stale-while-revalidate)
- Xem [ADR-0013](../decisions/ADR-0013-hien-thi-nhanh-thong-ke.md)

### Images

- Client-side resize trước khi upload (`imageResize.ts`)
- Lazy loading với `LazyImage` component
- Cloudflare R2 phục vụ ảnh từ CDN

### Bundle size

- Code splitting theo route (`React.lazy`)
- Vite bundle analyzer: `npm run build -- --mode analyze`
- Giữ initial bundle < 200KB gzipped

## Backend

### Database queries

- Index trên các cột filter thường dùng (family_id, user_id, created_at)
- Pagination bắt buộc trên tất cả list endpoints
- Tránh N+1 queries — dùng JOIN hoặc batch fetch

### Caching

- Redis chưa được dùng (xem [docs/architecture/CACHING.md](CACHING.md))
- Memory cache đơn giản cho config và feature flags

### Response time target

| Endpoint | Target |
|----------|--------|
| API thông thường | < 200ms |
| Upload presigned URL | < 100ms |
| AI digest | < 5s (async) |
