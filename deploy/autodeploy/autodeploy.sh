#!/usr/bin/env bash
# Golden Memories — tự động deploy nhánh `autodeploy` (chạy trên VPS bởi systemd timer, mỗi 2 phút).
#
# Mỗi lần chạy:  fetch origin/autodeploy → nếu có commit mới → kiểm tra điều kiện → (backup DB nếu có migration)
#                → git reset --hard → docker compose up -d --build → chờ healthcheck
#                → lỗi: quay lại commit đang chạy tốt + đánh dấu commit hỏng (không thử lại tới khi có commit mới).
#
# Chạy bằng user `deploy` (thuộc nhóm docker). KHÔNG mount docker.sock vào container nào cả.
# Không đụng: server/.env, volume mysql_data / uploads_data (nằm ngoài git / ngoài thư mục repo).
set -Eeuo pipefail

REPO_DIR="${REPO_DIR:-/home/deploy/GoldenCare}"
BRANCH="${BRANCH:-autodeploy}"
STATE_DIR="${STATE_DIR:-/home/deploy/autodeploy}"
BACKUP_DIR="${BACKUP_DIR:-/home/deploy/backups}"
COMPOSE_FILE="docker-compose.cloudflared.yml"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-300}"      # giây chờ các service lên "healthy"
MIN_FREE_GB="${MIN_FREE_GB:-3}"              # dưới mức này thì không build (tránh đầy ổ đĩa giữa chừng)
# Biến bắt buộc phải có trong server/.env — thiếu thì API tự thoát khi khởi động (fail-fast), nên chặn từ trước.
REQUIRED_ENV="${REQUIRED_ENV:-ADMIN_LOGIN_EMAIL ADMIN_PASSWORD_HASH ADMIN_JWT_SECRET}"
SERVICES_TO_WAIT="${SERVICES_TO_WAIT:-mysql api web web-admin}"

# git reset --hard sẽ ghi đè chính file này khi đang chạy → bash đọc file theo từng đoạn nên có thể chạy sai.
# Tự chép sang file tạm rồi chạy bản chép.
if [ -z "${AUTODEPLOY_COPY:-}" ]; then
  tmp="$(mktemp /tmp/autodeploy.XXXXXX)"
  cp "$0" "$tmp"
  AUTODEPLOY_COPY=1 exec bash "$tmp" "$@"
fi
trap 'rm -f "$0"' EXIT

mkdir -p "$STATE_DIR"
LOG="$STATE_DIR/autodeploy.log"
if [ -f "$LOG" ] && [ "$(stat -c %s "$LOG")" -gt 2097152 ]; then mv -f "$LOG" "$LOG.1"; fi

log() { printf '%s [%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$$" "$*" | tee -a "$LOG"; }

# Chỉ một tiến trình tại một thời điểm (build có thể lâu hơn chu kỳ timer).
exec 9>"$STATE_DIR/lock"
flock -n 9 || exit 0

compose() { (cd "$REPO_DIR/server" && docker compose -f "$COMPOSE_FILE" --env-file .env "$@"); }
short() { printf '%s' "${1:0:7}"; }

env_value() { # đọc giá trị một biến từ server/.env (không in ra log)
  grep -E "^$1=" "$REPO_DIR/server/.env" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true
}

wait_healthy() { # 0 = tất cả healthy trước hạn
  local deadline=$((SECONDS + HEALTH_TIMEOUT)) svc cid status all_ok
  while [ "$SECONDS" -lt "$deadline" ]; do
    all_ok=1
    for svc in $SERVICES_TO_WAIT; do
      cid="$(compose ps -q "$svc" 2>/dev/null | head -n1)"
      if [ -z "$cid" ]; then all_ok=0; continue; fi
      status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null || echo unknown)"
      case "$status" in healthy|running) ;; *) all_ok=0 ;; esac
    done
    [ "$all_ok" = 1 ] && return 0
    sleep 5
  done
  return 1
}

build_and_start() { compose up -d --build </dev/null >>"$LOG" 2>&1; }

cd "$REPO_DIR"
[ -d .git ] || { log "LỖI: $REPO_DIR không phải git repo (chạy install.sh trước)"; exit 1; }

if ! git fetch --quiet origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" 2>>"$LOG"; then
  log "Không fetch được origin/$BRANCH (mạng/GitHub?) — thử lại lần sau"
  exit 0
fi

remote="$(git rev-parse "refs/remotes/origin/$BRANCH")"
deployed="$(cat "$STATE_DIR/deployed_sha" 2>/dev/null || echo none)"
failed="$(cat "$STATE_DIR/failed_sha" 2>/dev/null || echo none)"

[ "$remote" = "$deployed" ] && exit 0
if [ "$remote" = "$failed" ]; then exit 0; fi   # commit này đã hỏng — chờ commit mới

skip() { # điều kiện MÔI TRƯỜNG chưa đủ (không phải lỗi của commit): không đánh dấu hỏng, tự thử lại lần sau, chỉ log khi nội dung đổi
  local msg="$1" last
  last="$(cat "$STATE_DIR/last_skip" 2>/dev/null || true)"
  if [ "$msg" != "$last" ]; then log "TẠM HOÃN $(short "$remote"): $msg"; printf '%s' "$msg" > "$STATE_DIR/last_skip"; fi
  exit 0
}

fail() { # lỗi do commit: đánh dấu hỏng để không lặp vô hạn
  log "THẤT BẠI: $1"
  echo "$remote" > "$STATE_DIR/failed_sha"
  exit 1
}

# ── Điều kiện môi trường trước khi đụng vào hệ thống đang chạy ───────────────
free_gb="$(df -BG --output=avail / | tail -n1 | tr -dc '0-9')"
[ "${free_gb:-0}" -ge "$MIN_FREE_GB" ] || skip "ổ đĩa còn ${free_gb}GB < ${MIN_FREE_GB}GB"

[ -f "$REPO_DIR/server/.env" ] || skip "thiếu $REPO_DIR/server/.env"
missing=""
for k in $REQUIRED_ENV; do [ -n "$(env_value "$k")" ] || missing="$missing $k"; done
[ -z "$missing" ] || skip "server/.env thiếu biến bắt buộc:$missing (deploy sẽ làm API sập) — bổ sung vào .env, hệ thống tự deploy lại"
rm -f "$STATE_DIR/last_skip"

log "=== Có commit mới: $(short "$deployed") → $(short "$remote") ($(git log -1 --format=%s "$remote" | cut -c1-80)) ==="

# ── Backup DB trước khi chạy migration mới ──────────────────────────────────
need_backup=1
if [ "$deployed" != none ] && git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  git diff --quiet "$deployed" "$remote" -- server/migrations && need_backup=0
fi
if [ "$need_backup" = 1 ]; then
  log "Có migration mới (hoặc lần deploy đầu) → backup DB trước"
  if [ -f "$REPO_DIR/server/scripts/backup.sh" ]; then
    BACKUP_DIR="$BACKUP_DIR" bash "$REPO_DIR/server/scripts/backup.sh" </dev/null >>"$LOG" 2>&1 || fail "backup DB lỗi — không deploy"
  else
    fail "không thấy server/scripts/backup.sh"
  fi
fi

# ── Deploy ──────────────────────────────────────────────────────────────────
previous_head="$(git rev-parse HEAD)"
git reset --hard --quiet "$remote"
chmod +x "$REPO_DIR/deploy/autodeploy/"*.sh 2>/dev/null || true   # phòng thủ: đảm bảo lần chạy sau vẫn thực thi được
log "Đã checkout $(short "$remote"), đang build…"

if build_and_start && wait_healthy; then
  echo "$remote" > "$STATE_DIR/deployed_sha"
  rm -f "$STATE_DIR/failed_sha"
  docker image prune -f >>"$LOG" 2>&1 || true
  log "THÀNH CÔNG: đang chạy $(short "$remote")"
  exit 0
fi

# ── Lỗi → quay lại bản đang chạy tốt ────────────────────────────────────────
log "Build/healthcheck lỗi. 40 dòng log api gần nhất:"
compose logs --tail=40 api 2>&1 | sed 's/^/    /' | tee -a "$LOG" >/dev/null || true

if [ "$deployed" != none ] && git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  log "ROLLBACK về $(short "$deployed")"
  git reset --hard --quiet "$deployed"
  if build_and_start && wait_healthy; then
    log "Rollback xong, hệ thống chạy lại $(short "$deployed"). Lưu ý: migration DB (nếu đã chạy) KHÔNG được hoàn tác."
  else
    log "CẢNH BÁO: rollback cũng không healthy — cần kiểm tra thủ công ngay (docker compose ps / logs)"
  fi
else
  git reset --hard --quiet "$previous_head" || true
  log "Không có bản tốt trước đó để quay lại (lần deploy đầu qua autodeploy) — cần kiểm tra thủ công"
fi
fail "commit $(short "$remote") không lên được healthy"
