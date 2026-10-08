# Khôi phục từ bản sao lưu

Sao lưu do `server/scripts/backup.sh` tạo: `db-<thời gian>.sql.gz` (MySQL) và `uploads-<thời gian>.tgz` (ảnh + audio).

> Bản sao lưu chưa từng khôi phục thử thì chưa phải là backup. **Diễn tập khôi phục ít nhất 1 lần** trên máy sạch trước khi ra mắt, và mỗi quý sau đó.

## 1. Dựng lại stack (máy mới hoặc sau sự cố)
```bash
cd server
docker compose -f docker-compose.cloudflared.yml --env-file .env up -d mysql
```
Chờ MySQL healthy (`docker compose ... ps`).

## 2. Khôi phục database
```bash
gunzip -c /var/backups/goldencare/db-YYYYMMDD-HHMMSS.sql.gz | \
  docker compose -f docker-compose.cloudflared.yml --env-file .env exec -T mysql \
  sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
```

## 3. Khôi phục uploads
```bash
docker run --rm -v goldencare_uploads_data:/data -v /var/backups/goldencare:/backup alpine \
  sh -c 'cd /data && tar xzf /backup/uploads-YYYYMMDD-HHMMSS.tgz'
```

## 4. Chạy toàn bộ và kiểm tra
```bash
docker compose -f docker-compose.cloudflared.yml --env-file .env up -d
curl -fsS https://api.<domain>/health
```
Đăng nhập, mở 1 kỷ niệm có ảnh, kiểm tra ảnh hiển thị đúng và số lượng người dùng/gia đình khớp bản gốc.
