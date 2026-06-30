# Database — Golden Memories

MySQL 8.0 với utf8mb4 (hỗ trợ tiếng Việt và emoji).

## Chạy nhanh bằng Docker

```bash
cd db
docker compose up -d
```

MySQL sẽ tự động chạy `001_schema.sql` (tạo bảng) và `002_seed.sql` (dữ liệu mẫu).

**Kết nối:**
```
Host:     localhost:3306
Database: golden_memories
User:     gcuser
Password: goldencare123
```

## Cài thủ công (không có Docker)

```bash
mysql -u root -p <<'EOF'
CREATE DATABASE golden_memories CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'gcuser'@'localhost' IDENTIFIED BY 'goldencare123';
GRANT ALL PRIVILEGES ON golden_memories.* TO 'gcuser'@'localhost';
FLUSH PRIVILEGES;
EOF

mysql -u gcuser -pgoldencare123 golden_memories --default-character-set=utf8mb4 < 001_schema.sql
mysql -u gcuser -pgoldencare123 golden_memories --default-character-set=utf8mb4 < 002_seed.sql
```

## Dữ liệu mẫu

| Bảng | Số bản ghi |
|------|-----------|
| users | 4 (2 con cháu + 2 ông bà) |
| families | 2 |
| family_members | 4 |
| memories | 4 |
| calendar_events | 7 |
| greetings | 4 |
| greeting_templates | 9 |
| health_records | 14 (7 ngày × 2 ông bà) |
| medications | 4 |
| medication_logs | 4 |
| widget_states | 2 |

## Tài khoản test

| Tên | SĐT | Vai trò | Gia đình |
|-----|-----|---------|---------|
| Nguyễn Tuấn Anh | 0901234567 | grandchild | Gia đình Nguyễn |
| Bà Nguyễn Thị Lan | 0901234568 | elder | Gia đình Nguyễn |
| Trần Minh Quân | 0912345678 | grandchild | Gia đình Trần |
| Ông Trần Văn Hùng | 0912345679 | elder | Gia đình Trần |

> Môi trường dev dùng `SMS_PROVIDER=console` — OTP sẽ in ra terminal server thay vì gửi SMS thật.
