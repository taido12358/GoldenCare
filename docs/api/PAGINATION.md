# API Pagination

## Format chung

Tất cả list endpoints dùng cursor-based hoặc offset pagination.

### Offset pagination (mặc định)

```http
GET /api/memories?page=1&limit=20
```

Response:

```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

### Giới hạn

- `limit` tối đa: 100 items/request
- Request với `limit > 100` → 400 Bad Request
- Default limit: 20

## Sắp xếp

```http
GET /api/memories?sort=createdAt&order=desc
```

- `sort`: tên field cần sort
- `order`: `asc` | `desc` (default: `desc`)

## Lọc theo ngày

```http
GET /api/calendar/events?from=2026-01-01&to=2026-12-31
```

Format ngày: `YYYY-MM-DD` (ISO 8601, timezone Asia/Ho_Chi_Minh)
