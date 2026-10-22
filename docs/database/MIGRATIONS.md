# Database Migrations

## Tổng quan

Golden Memories dùng custom migration system (không dùng ORM).

- Migration files: `server/migrations/`
- Script: `server/src/scripts/migrate.ts`

## Naming convention

```
NNNN-mo-ta-migration.sql
```

Ví dụ: `0015-add-family-tree-table.sql`

## Chạy migration

```bash
cd server
npx ts-node src/scripts/migrate.ts
```

Script sẽ:
1. Kiểm tra bảng `migrations` (tạo nếu chưa có)
2. So sánh với migration files đã chạy
3. Chạy tuần tự các migration chưa chạy
4. Ghi lại vào bảng `migrations`

## Viết migration mới

```sql
-- NNNN-mo-ta.sql
-- Migration là idempotent: kiểm tra tồn tại trước khi tạo

CREATE TABLE IF NOT EXISTS new_table (
  id INT AUTO_INCREMENT PRIMARY KEY,
  family_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES family_groups(id) ON DELETE CASCADE
);
```

## Rollback

**Không có auto-rollback.** Nếu migration lỗi:
1. Fix migration file
2. Rollback thủ công SQL nếu cần
3. Chạy lại migrate script

## Production

Migration chạy tự động khi deploy (trước khi start server).
Xem `deploy/` cho config.
