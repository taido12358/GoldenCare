# API Documentation

Trạng thái: **WRITTEN** — OpenAPI 3.0.3 spec tại [`openapi/openapi.yaml`](openapi/openapi.yaml) (viết tay 2026-09-05, đối chiếu trực tiếp với route thật lúc viết — 93 operations trên 76 path, 17 domain). **Có thể lệch** nếu route đổi sau mà quên cập nhật — nguồn sự thật vẫn là `server/src/routes/`.

Khi sửa/thêm route, cập nhật `openapi.yaml` trong cùng PR. Rules API: [`../../rules/api/README.md`](../../rules/api/README.md).

Cách xem trực quan: dán nội dung `openapi.yaml` vào [Swagger Editor](https://editor.swagger.io) hoặc chạy `npx @redocly/cli preview-docs docs/api/openapi/openapi.yaml`.

## Tài liệu bổ sung

- [AUTHENTICATION.md](AUTHENTICATION.md) — luồng đăng nhập OTP và Google OAuth
- [PAGINATION.md](PAGINATION.md) — cách dùng pagination và filter
- [ERROR_CODES.md](ERROR_CODES.md) — danh sách HTTP status và error codes
