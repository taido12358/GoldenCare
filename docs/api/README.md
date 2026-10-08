# API Documentation

Trạng thái: **WRITTEN** — OpenAPI 3.0.3 spec tại [`openapi/openapi.yaml`](openapi/openapi.yaml) (viết tay 2026-09-05, đối chiếu trực tiếp với route thật lúc viết — 93 operations trên 76 path, 17 domain khớp `server/src/routes/`).

Nguồn thật vẫn là code tại `server/src/routes/` (mỗi file = 1 domain) kết hợp `server/src/services/` (logic thật) — spec này viết tay để đối chiếu lại, **không tự sinh**, nên có thể lệch nếu route đổi sau mà quên cập nhật spec. Khi sửa/thêm route, cập nhật `openapi.yaml` trong cùng PR. Rules API: [`../../rules/api/README.md`](../../rules/api/README.md).

Cách xem trực quan: dán nội dung `openapi.yaml` vào [Swagger Editor](https://editor.swagger.io) hoặc chạy `npx @redocly/cli preview-docs docs/api/openapi/openapi.yaml`.
