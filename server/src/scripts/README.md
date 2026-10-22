# server/src/scripts

One-off scripts cho database management và maintenance.

## Scripts

| File | Dùng khi nào |
|------|-------------|
| `migrate.ts` | Mỗi khi có migration mới cần chạy |
| `seed.ts` | Reset dev database với data mẫu cơ bản |
| `seedDemoWeek.ts` | Tạo 48 tài khoản demo đầy đủ |
| `seedFakeUsers.ts` | Tạo users giả số lượng lớn để test |
| `hashAdminPassword.ts` | Tạo bcrypt hash cho admin password mới |
| `purgeFamilyTree.ts` | Xóa toàn bộ data cây gia phả (test) |
| `demoWeekPlan.ts` | (Draft) Kế hoạch seed demo week |

## Cách chạy

```bash
cd server
npx ts-node src/scripts/<tên-script>.ts
```

## An toàn

- Các script destructive (`purge`, `seed`) có check `NODE_ENV !== 'production'`
- Đọc kỹ source code trước khi chạy trên staging/production
- Backup database trước khi chạy migration lớn
