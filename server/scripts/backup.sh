#!/usr/bin/env bash
# Sao lưu Golden Memories: dump MySQL + nén thư mục uploads (ảnh, audio) từ stack docker compose.
#
# Chạy từ máy chủ (host) — KHÔNG chạy trong container:
#   bash server/scripts/backup.sh
# Cron mỗi ngày 02:00:
#   0 2 * * * /opt/goldencare/server/scripts/backup.sh >> /var/log/goldencare-backup.log 2>&1
#
# Biến môi trường (tuỳ chọn):
#   BACKUP_DIR      Thư mục lưu bản sao lưu (mặc định /var/backups/goldencare)
#   KEEP_DAYS       Số ngày giữ bản cục bộ (mặc định 14)
#   RCLONE_REMOTE   Nếu đặt (vd r2:goldencare-backup) thì đẩy bản mới ra ngoài VPS bằng `rclone copy`.
#                   Bản chỉ nằm trên chính VPS KHÔNG phải backup thật — mất VPS là mất tất cả.
set -euo pipefail

cd "$(dirname "$0")/.."   # server/
BACKUP_DIR="${BACKUP_DIR:-/var/backups/goldencare}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
COMPOSE="docker compose -f ${COMPOSE_FILE:-docker-compose.cloudflared.yml} --env-file .env"
UPLOADS_VOLUME="goldencare_uploads_data"   # tên project `goldencare` + volume `uploads_data`

mkdir -p "$BACKUP_DIR"

echo "[$(date -Is)] Dump MySQL..."
# Đọc mật khẩu/tên DB từ biến môi trường BÊN TRONG container mysql (không lộ ra tham số dòng lệnh host).
$COMPOSE exec -T mysql sh -c 'exec mysqldump --single-transaction --routines --triggers -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

echo "[$(date -Is)] Nén uploads..."
docker run --rm -v "$UPLOADS_VOLUME":/data:ro -v "$BACKUP_DIR":/backup alpine \
  tar czf "/backup/uploads-$STAMP.tgz" -C /data .

# Kiểm tra nhanh file dump không rỗng/hỏng trước khi dọn bản cũ.
gzip -t "$BACKUP_DIR/db-$STAMP.sql.gz"
tar tzf "$BACKUP_DIR/uploads-$STAMP.tgz" > /dev/null

if [ -n "${RCLONE_REMOTE:-}" ]; then
  echo "[$(date -Is)] Đẩy ra $RCLONE_REMOTE..."
  rclone copy "$BACKUP_DIR/db-$STAMP.sql.gz" "$RCLONE_REMOTE"
  rclone copy "$BACKUP_DIR/uploads-$STAMP.tgz" "$RCLONE_REMOTE"
fi

echo "[$(date -Is)] Dọn bản cũ hơn $KEEP_DAYS ngày..."
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.sql.gz' -o -name 'uploads-*.tgz' \) -mtime +"$KEEP_DAYS" -delete

echo "[$(date -Is)] Xong: db-$STAMP.sql.gz, uploads-$STAMP.tgz"
