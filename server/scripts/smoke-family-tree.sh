#!/usr/bin/env bash
# Smoke test cây dòng họ sau deploy (TASK-051). KHÔNG đụng dữ liệu thật: chỉ tạo 1 người thử rồi xoá mềm.
#
#   API=https://api.example.vn/v1 EXPECT=off bash server/scripts/smoke-family-tree.sh            # cờ tắt: mọi route 404
#   API=https://api.example.vn/v1 TOKEN=… GID=… EXPECT=on bash server/scripts/smoke-family-tree.sh  # bật: tạo → xem → xoá mềm
#
# TOKEN = access token của tài khoản THỬ NGHIỆM là quản trị dòng họ beta. Không ghi token vào git/nhật ký.
set -uo pipefail
API="${API:?đặt API=https://…/v1}"; EXPECT="${EXPECT:-on}"
fail=0
check() { # check <mô tả> <mong đợi> <thực tế>
  if [ "$2" = "$3" ]; then echo "  ok   $1 ($3)"; else echo "  FAIL $1: mong $2, được $3"; fail=1; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }

echo "[1] /auth/config"
cfg="$(curl -s --max-time 20 "$API/auth/config")"
if [ "$EXPECT" = "off" ]; then
  case "$cfg" in *'"family_tree":false'*) echo "  ok   family_tree:false";; *) echo "  FAIL family_tree phải là false"; fail=1;; esac
else
  case "$cfg" in *'"family_tree":true'*) echo "  ok   family_tree:true";; *) echo "  FAIL family_tree phải là true"; fail=1;; esac
fi

if [ "$EXPECT" = "off" ]; then
  # Cổng 404 nằm TRƯỚC đăng nhập, nên không cần token; dùng id giả
  fake="00000000-0000-0000-0000-000000000000"
  echo "[2] cờ tắt → 404"
  check "GET persons"  404 "$(code "$API/family-groups/$fake/persons")"
  check "GET tree"     404 "$(code "$API/family-groups/$fake/tree")"
  check "POST persons" 404 "$(code -X POST -H 'Content-Type: application/json' -d '{}' "$API/family-groups/$fake/persons")"
  check "GET memory persons" 404 "$(code "$API/families/$fake/memories/$fake/persons")"
  [ $fail -eq 0 ] && echo "SMOKE OK (cờ tắt)" || { echo "SMOKE FAIL"; exit 1; }
  exit 0
fi

: "${TOKEN:?đặt TOKEN}"; : "${GID:?đặt GID}"
H=(-H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json')
echo "[2] danh sách người"
check "GET persons" 200 "$(code "${H[@]}" "$API/family-groups/$GID/persons?limit=1")"
echo "[3] cây"
check "GET tree" 200 "$(code "${H[@]}" "$API/family-groups/$GID/tree?direction=descendants&depth=2")"
echo "[4] tạo → xem → xoá mềm một người thử"
created="$(curl -s --max-time 20 "${H[@]}" -X POST -d '{"display_name":"[smoke-test] người thử","gender":"unknown"}' -w '\n%{http_code}' "$API/family-groups/$GID/persons")"
status="$(printf '%s' "$created" | tail -n1)"; body="$(printf '%s' "$created" | head -n1)"
check "POST persons" 201 "$status"
pid="$(printf '%s' "$body" | sed -n 's/.*"id":"\([0-9a-f-]\{36\}\)".*/\1/p' | head -n1)"
if [ -n "$pid" ]; then
  check "GET person"    200 "$(code "${H[@]}" "$API/family-groups/$GID/persons/$pid")"
  check "DELETE person" 200 "$(code "${H[@]}" -X DELETE "$API/family-groups/$GID/persons/$pid")"
  check "GET person sau xoá mềm" 404 "$(code "${H[@]}" "$API/family-groups/$GID/persons/$pid")"
else echo "  FAIL không đọc được id người vừa tạo"; fail=1; fi
echo "[5] dòng họ lạ (id giả) không thấy được"
r="$(code "${H[@]}" "$API/family-groups/00000000-0000-0000-0000-000000000000/persons")"
# 403 (đã bật cho mọi dòng họ) hoặc 404 (chế độ beta: cổng chặn trước) — cả hai đều là "không thấy"; 200 mới là lỗi
case "$r" in 403|404) echo "  ok   GET persons dòng họ lạ ($r)";; *) echo "  FAIL GET persons dòng họ lạ: mong 403/404, được $r"; fail=1;; esac
[ $fail -eq 0 ] && echo "SMOKE OK" || { echo "SMOKE FAIL"; exit 1; }
