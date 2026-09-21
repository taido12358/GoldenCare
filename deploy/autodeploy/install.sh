#!/usr/bin/env bash
# Cài autodeploy lên VPS (chạy MỘT LẦN, bằng user `deploy`, có sudo NOPASSWD).
#   bash install.sh            # chuyển /home/deploy/GoldenCare thành git repo + cài systemd timer
#
# An toàn: thư mục cũ được giữ lại (đổi tên .pre-autodeploy-<giờ>), server/.env được chép sang bản mới,
# volume mysql_data / uploads_data không bị động tới (compose project cố định `goldencare`).
# Chưa deploy gì cả — timer sẽ tự deploy commit mới nhất của nhánh ở lần chạy đầu (sau ~2 phút).
set -Eeuo pipefail

REPO_URL="${REPO_URL:-https://github.com/taido12358/GoldenCare.git}"
BRANCH="${BRANCH:-autodeploy}"
REPO_DIR="${REPO_DIR:-/home/deploy/GoldenCare}"
STATE_DIR="${STATE_DIR:-/home/deploy/autodeploy}"
RUN_USER="${RUN_USER:-deploy}"

command -v git >/dev/null || { echo ">> Cài git"; sudo apt-get update -qq && sudo apt-get install -y -qq git; }
command -v flock >/dev/null || { echo "Thiếu flock (util-linux)"; exit 1; }
docker compose version >/dev/null

if [ -d "$REPO_DIR/.git" ]; then
  echo ">> $REPO_DIR đã là git repo — bỏ qua bước clone"
else
  [ -f "$REPO_DIR/server/.env" ] || { echo "Không thấy $REPO_DIR/server/.env — dừng"; exit 1; }
  old="$REPO_DIR.pre-autodeploy-$(date +%Y%m%d-%H%M%S)"
  echo ">> Chuyển thư mục cũ sang $old"
  mv "$REPO_DIR" "$old"
  echo ">> Clone nhánh $BRANCH"
  git clone --quiet --branch "$BRANCH" --single-branch "$REPO_URL" "$REPO_DIR"
  cp -p "$old/server/.env" "$REPO_DIR/server/.env"
  chmod 600 "$REPO_DIR/server/.env"
fi

mkdir -p "$STATE_DIR"
chmod +x "$REPO_DIR/deploy/autodeploy/autodeploy.sh"

for unit in goldencare-autodeploy.service goldencare-autodeploy.timer; do
  sed -e "s#@RUN_USER@#$RUN_USER#g" -e "s#@REPO_DIR@#$REPO_DIR#g" -e "s#@BRANCH@#$BRANCH#g" \
      "$REPO_DIR/deploy/autodeploy/$unit" | sudo tee "/etc/systemd/system/$unit" >/dev/null
done
sudo systemctl daemon-reload
sudo systemctl enable --now goldencare-autodeploy.timer
systemctl list-timers goldencare-autodeploy.timer --no-pager
echo ">> Xong. Theo dõi:  tail -f $STATE_DIR/autodeploy.log"
