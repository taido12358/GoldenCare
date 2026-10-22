# Database Seed

## Mục đích

Seed data cho môi trường development và demo.

## Scripts

| Script | Mô tả |
|--------|-------|
| `seed.ts` | Data mẫu cơ bản (1 gia đình, vài kỷ niệm) |
| `seedDemoWeek.ts` | 48 tài khoản demo với data phong phú |
| `seedFakeUsers.ts` | Nhiều users ngẫu nhiên để test pagination |

## Chạy seed

```bash
cd server
NODE_ENV=development npx ts-node src/scripts/seed.ts
NODE_ENV=development npx ts-node src/scripts/seedDemoWeek.ts
```

**Chỉ chạy trong `development`** — script sẽ từ chối nếu `NODE_ENV=production`.

## Demo accounts

Sau khi chạy `seedDemoWeek.ts`:

| Email | Password | Role |
|-------|----------|------|
| demo1@example.com | demo123 | grandchild |
| elder1@example.com | demo123 | elder |
| admin@goldenmemories.vn | (xem server/credentials) | admin |

## Reset data

```bash
cd server
npx ts-node src/scripts/purgeFamilyTree.ts  # Chỉ xóa cây gia phả
# Hoặc: xóa và tạo lại DB schema
npx ts-node src/scripts/migrate.ts
npx ts-node src/scripts/seed.ts
```
