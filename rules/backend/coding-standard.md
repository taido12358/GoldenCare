# Backend Coding Standard

- TypeScript strict, không dùng `any` — dùng `unknown` rồi narrow.
- Route handler (`server/src/routes/*.ts`) phải **mỏng**: parse input, gọi service, trả response. Logic nghiệp vụ đặt ở `server/src/services/`.
- Migration mới phải **idempotent** (chạy lại `npm run migrate` nhiều lần không lỗi) — xem quy ước tại [`../database/README.md`](../database/README.md).
- Đặt tên file: camelCase + `Service` suffix cho service (`authService.ts`), route theo domain (`health.ts`, `family.ts`).
- API version cố định `/v1` — không phá vỡ contract cũ khi thêm field (thêm optional field, không đổi kiểu/xoá field đang dùng).
