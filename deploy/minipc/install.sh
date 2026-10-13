#!/usr/bin/env bash
# Cài autodeploy nhánh `minipc` lên minipc (taido@100.93.254.127).
# Chạy MỘT LẦN bằng user `taido`:
#   bash install.sh
#
# Yêu cầu:
#   - user `taido` thuộc nhóm `docker`
#   - deploy key đọc GitHub tại ~/.ssh/goldencare_github_deploy (ed25519, chỉ đọc)
#     Tạo: ssh-keygen -t ed25519 -N "" -f ~/.ssh/goldencare_github_deploy
#     Đăng ký .pub lên GitHub → Settings → Deploy keys (KHÔNG tick write)
#   - sudo với mật khẩu (chỉ dùng để copy service/timer + systemctl)
set -Eeuo pipefail

REPO_URL="${REPO_URL:-git@github.com:taido12358/GoldenCare.git}"
DEPLOY_KEY="${DEPLOY_KEY:-$HOME/.ssh/goldencare_github_deploy}"
export GIT_SSH_COMMAND="ssh -i $DEPLOY_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes"
BRANCH="${BRANCH:-minipc}"
REPO_DIR="${REPO_DIR:-/home/taido/GoldenCare}"
STATE_DIR="${STATE_DIR:-/home/taido/minipc-autodeploy}"
RUN_USER="${RUN_USER:-taido}"

command -v git >/dev/null || { echo ">> Cài git"; sudo apt-get update -qq && sudo apt-get install -y -qq git; }
command -v flock >/dev/null || { echo "Thiếu flock"; exit 1; }
docker compose version >/dev/null

[ -f "$DEPLOY_KEY" ] || {
  echo "Thiếu deploy key $DEPLOY_KEY"
  echo "Tạo bằng: ssh-keygen -t ed25519 -N \"\" -f $DEPLOY_KEY"
  echo "Sau đó đăng ký nội dung $DEPLOY_KEY.pub lên GitHub → Settings → Deploy keys"
  exit 1
}

git ls-remote "$REPO_URL" "refs/heads/$BRANCH" | grep -q . || {
  echo "Không đọc được $REPO_URL nhánh $BRANCH — deploy key đã đăng ký trên GitHub chưa?"
  exit 1
}

if [ -d "$REPO_DIR/.git" ]; then
  echo ">> $REPO_DIR đã là git repo — bỏ qua bước clone"
else
  [ -f "$REPO_DIR/server/.env" ] || { echo "Không thấy $REPO_DIR/server/.env — dừng"; exit 1; }
  old="$REPO_DIR.pre-minipc-$(date +%Y%m%d-%H%M%S)"
  echo ">> Đổi tên thư mục cũ sang $old"
  mv "$REPO_DIR" "$old"
  echo ">> Clone nhánh $BRANCH"
  git clone --quiet --branch "$BRANCH" --single-branch "$REPO_URL" "$REPO_DIR"
  git -C "$REPO_DIR" config core.sshCommand "$GIT_SSH_COMMAND"
  cp -p "$old/server/.env" "$REPO_DIR/server/.env"
  chmod 600 "$REPO_DIR/server/.env"
fi

mkdir -p "$STATE_DIR"
chmod +x "$REPO_DIR/deploy/minipc/autodeploy.sh"

for unit in goldencare-minipc.service goldencare-minipc.timer; do
  sed -e "s#@RUN_USER@#$RUN_USER#g" -e "s#@REPO_DIR@#$REPO_DIR#g" -e "s#@BRANCH@#$BRANCH#g" \
      "$REPO_DIR/deploy/minipc/$unit" | sudo tee "/etc/systemd/system/$unit" >/dev/null
done
sudo systemctl daemon-reload
sudo systemctl enable --now goldencare-minipc.timer
systemctl list-timers goldencare-minipc.timer --no-pager
echo ">> Xong. Theo dõi: tail -f $STATE_DIR/autodeploy.log"
