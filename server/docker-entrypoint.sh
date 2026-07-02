#!/bin/sh
# Tự chạy toàn bộ migration trong migrations/ (idempotent, chạy lại an toàn) rồi khởi động API.
# Có vòng lặp chờ MySQL sẵn sàng để không phụ thuộc hoàn toàn vào healthcheck.
set -e

echo "🔄 Đang chạy migration..."
n=0
until node dist/scripts/migrate.js; do
  n=$((n + 1))
  if [ "$n" -ge 15 ]; then
    echo "❌ Migration thất bại sau 15 lần thử (kiểm tra DB_* và MySQL)."
    exit 1
  fi
  echo "⏳ MySQL chưa sẵn sàng, thử lại lần $n/15 sau 3s..."
  sleep 3
done

echo "🚀 Khởi động API..."
exec node dist/index.js
