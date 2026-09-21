#!/usr/bin/env bash
# Cài autodeploy lên VPS (chạy MỘT LẦN, bằng user `deploy`, có sudo NOPASSWD).
#   bash install.sh            # chuyển /home/deploy/GoldenCare thành git repo + cài systemd timer
#
# An toàn: thư mục cũ được giữ lại (đổi tên .pre-autodeploy-<giờ>), server/.env được chép sang bản mới,
# volume mysql_data / uploads_data không bị động tới (compose project cố định `goldencare`).
# Chưa deploy gì cả — timer sẽ tự deploy commit mới nhất của nhánh ở lần chạy đầu (sau ~2 phút).
set -Eeuo pipefail

# Repo PRIVATE → VPS đọc qua SSH bằng deploy key CHỈ-ĐỌC (đăng ký ở GitHub: Settings → Deploy keys, KHÔNG tick "Allow write").
REPO_URL="${REPO_URL:-git@github.com:taido12358/GoldenCare.git}"
DEPLOY_KEY="${DEPLOY_KEY:-$HOME/.ssh/goldencare_github_deploy}"
export GIT_SSH_COMMAND="ssh -i $DEPLOY_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes"
BRANCH="${BRANCH:-autodeploy}"
REPO_DIR="${REPO_DIR:-/home/deploy/GoldenCare}"
STATE_DIR="${STATE_DIR:-/home/deploy/autodeploy}"
RUN_USER="${RUN_USER:-deploy}"

command -v git >/dev/null || { echo ">> Cài git"; sudo apt-get update -qq && sudo apt-get install -y -qq git; }
command -v flock >/dev/null || { echo "Thiếu flock (util-linux)"; exit 1; }
docker compose version >/dev/null
[ -f "$DEPLOY_KEY" ] || { echo "Thiếu deploy key $DEPLOY_KEY (ssh-keygen -t ed25519 -N \"\" -f $DEPLOY_KEY, rồi đăng ký .pub lên GitHub)"; exit 1; }
git ls-remote "$REPO_URL" "refs/heads/$BRANCH" | grep -q . || { echo "Không đọc được $REPO_URL nhánh $BRANCH — deploy key đã đăng ký trên GitHub chưa?"; exit 1; }

if [ -d "$REPO_DIR/.git" ]; then
  echo ">> $REPO_DIR đã là git repo — bỏ qua bước clone"
else
  [ -f "$REPO_DIR/server/.env" ] || { echo "Không thấy $REPO_DIR/server/.env — dừng"; exit 1; }
  old="$REPO_DIR.pre-autodeploy-$(date +%Y%m%d-%H%M%S)"
  echo ">> Chuyển thư mục cũ sang $old"
  mv "$REPO_DIR" "$old"
  echo ">> Clone nhánh $BRANCH"
  git clone --quiet --branch "$BRANCH" --single-branch "$REPO_URL" "$REPO_DIR"
  git -C "$REPO_DIR" config core.sshCommand "$GIT_SSH_COMMAND"   # timer chạy không có biến môi trường này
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
