# API Rules

REST, không gRPC (monolith, không microservices — xem [`../architecture/README.md`](../architecture/README.md)).

- Base path cố định `/v1` (`http://localhost:3000/v1` ở dev).
- Không phá vỡ contract cũ khi sửa endpoint đang dùng — ưu tiên thêm field optional thay vì đổi kiểu/xoá field.
- Auth qua Bearer token (JWT), refresh token qua axios interceptor phía client (`src/services/api.ts`, `web/src/services/`).
- Danh sách endpoint theo tính năng: xem route thật tại `server/src/routes/`, hoặc OpenAPI spec tại [`../../docs/api/openapi/openapi.yaml`](../../docs/api/openapi/openapi.yaml) (xem [`../../docs/api/README.md`](../../docs/api/README.md)).
