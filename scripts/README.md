# scripts/

Utility scripts dùng trong development và maintenance.

## Danh sách

| Script | Mô tả |
|--------|-------|
| `server/src/scripts/migrate.ts` | Chạy database migrations |
| `server/src/scripts/seed.ts` | Seed data mẫu (dev) |
| `server/src/scripts/seedDemoWeek.ts` | Seed 48 tài khoản demo |
| `server/src/scripts/seedFakeUsers.ts` | Seed users giả cho testing |
| `server/src/scripts/hashAdminPassword.ts` | Hash password admin |
| `server/src/scripts/purgeFamilyTree.ts` | Xóa data cây gia phả test |

## Chạy scripts

```bash
cd server
npx ts-node src/scripts/migrate.ts
npx ts-node src/scripts/seed.ts
```

## Lưu ý

- Scripts seed chỉ chạy trong môi trường `development`
- Script `purgeFamilyTree.ts` xóa data thật — xác nhận kỹ trước khi chạy
- Migration là idempotent — có thể chạy nhiều lần
