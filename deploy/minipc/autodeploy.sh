#!/usr/bin/env bash
# Golden Memories minipc — tự động deploy nhánh `minipc` (chạy bởi systemd timer, mỗi 2 phút).
#
# Mỗi lần chạy:  fetch origin/minipc → nếu có commit mới → backup DB nếu có migration
#                → git reset --hard → docker compose up -d --build → chờ healthcheck
#                → lỗi: rollback về commit tốt trước + đánh dấu commit hỏng.
#
# Chạy bằng user `taido` (thuộc nhóm docker).
set -Eeuo pipefail

REPO_DIR="${REPO_DIR:-/home/taido/GoldenCare}"
BRANCH="${BRANCH:-minipc}"
STATE_DIR="${STATE_DIR:-/home/taido/minipc-autodeploy}"
BACKUP_DIR="${BACKUP_DIR:-/home/taido/backups}"
COMPOSE_FILE="docker-compose.minipc.yml"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-300}"
MIN_FREE_GB="${MIN_FREE_GB:-2}"
REQUIRED_ENV="${REQUIRED_ENV:-MYSQL_ROOT_PASSWORD DB_PASSWORD JWT_SECRET ADMIN_LOGIN_EMAIL ADMIN_PASSWORD_HASH ADMIN_JWT_SECRET}"
SERVICES_TO_WAIT="${SERVICES_TO_WAIT:-mysql api web web-admin}"

# Tự chép sang file tạm để tránh git reset --hard ghi đè khi đang chạy.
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

exec 9>"$STATE_DIR/lock"
flock -n 9 || exit 0

compose() { (cd "$REPO_DIR/server" && docker compose -f "$COMPOSE_FILE" --env-file .env "$@"); }
short() { printf '%s' "${1:0:7}"; }

env_value() {
  grep -E "^$1=" "$REPO_DIR/server/.env" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true
}

wait_healthy() {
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
[ "$remote" = "$failed" ] && exit 0

skip() {
  local msg="$1" last
  last="$(cat "$STATE_DIR/last_skip" 2>/dev/null || true)"
  if [ "$msg" != "$last" ]; then log "TẠM HOÃN $(short "$remote"): $msg"; printf '%s' "$msg" > "$STATE_DIR/last_skip"; fi
  exit 0
}

fail() {
  log "THẤT BẠI: $1"
  echo "$remote" > "$STATE_DIR/failed_sha"
  exit 1
}

# ── Kiểm tra điều kiện môi trường ────────────────────────────────────────────
free_gb="$(df -BG --output=avail / | tail -n1 | tr -dc '0-9')"
[ "${free_gb:-0}" -ge "$MIN_FREE_GB" ] || skip "ổ đĩa còn ${free_gb}GB < ${MIN_FREE_GB}GB"

[ -f "$REPO_DIR/server/.env" ] || skip "thiếu $REPO_DIR/server/.env"
missing=""
for k in $REQUIRED_ENV; do [ -n "$(env_value "$k")" ] || missing="$missing $k"; done
[ -z "$missing" ] || skip "server/.env thiếu biến:$missing — bổ sung vào .env rồi tự thử lại"
rm -f "$STATE_DIR/last_skip"

log "=== Có commit mới: $(short "$deployed") → $(short "$remote") ($(git log -1 --format=%s "$remote" | cut -c1-80)) ==="

# ── Backup DB nếu có migration mới ──────────────────────────────────────────
need_backup=1
if [ "$deployed" != none ] && git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  git diff --quiet "$deployed" "$remote" -- server/migrations && need_backup=0
fi
if [ "$need_backup" = 1 ]; then
  log "Có migration mới (hoặc lần deploy đầu) → backup DB"
  if [ -f "$REPO_DIR/server/scripts/backup.sh" ]; then
    BACKUP_DIR="$BACKUP_DIR" COMPOSE_FILE="$COMPOSE_FILE" bash "$REPO_DIR/server/scripts/backup.sh" </dev/null >>"$LOG" 2>&1 || fail "backup DB lỗi — không deploy"
  else
    fail "không thấy server/scripts/backup.sh"
  fi
fi

# ── Deploy ────────────────────────────────────────────────────────────────────
previous_head="$(git rev-parse HEAD)"
git reset --hard --quiet "$remote"
chmod +x "$REPO_DIR/deploy/minipc/"*.sh 2>/dev/null || true
log "Đã checkout $(short "$remote"), đang build…"

if build_and_start && wait_healthy; then
  echo "$remote" > "$STATE_DIR/deployed_sha"
  rm -f "$STATE_DIR/failed_sha"
  docker image prune -f >>"$LOG" 2>&1 || true
  log "THÀNH CÔNG: đang chạy $(short "$remote")"
  exit 0
fi

# ── Lỗi → rollback ───────────────────────────────────────────────────────────
log "Build/healthcheck lỗi. 40 dòng log api:"
compose logs --tail=40 api 2>&1 | sed 's/^/    /' | tee -a "$LOG" >/dev/null || true

if [ "$deployed" != none ] && git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  log "ROLLBACK về $(short "$deployed")"
  git reset --hard --quiet "$deployed"
  if build_and_start && wait_healthy; then
    log "Rollback xong. Migration DB (nếu đã chạy) KHÔNG được hoàn tác."
  else
    log "CẢNH BÁO: rollback cũng không healthy — cần kiểm tra thủ công"
  fi
else
  git reset --hard --quiet "$previous_head" || true
  log "Không có bản tốt trước đó để rollback"
fi
fail "commit $(short "$remote") không healthy"
