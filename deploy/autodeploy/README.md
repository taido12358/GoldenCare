# Autodeploy — nhánh `autodeploy` tự lên VPS

Đẩy commit vào nhánh **`autodeploy`** → trong ≤ 2 phút VPS tự `git pull` + `docker compose up -d --build`.
Nhánh khác (`master`, `feat/*`) **không** tự deploy.

> **Quy trình nhánh:** `master` là nhánh chính, mọi thay đổi merge vào `master` trước. **Chỉ khi chắc chắn không có lỗi** mới `git checkout autodeploy && git merge --ff-only master && git push origin autodeploy`.
> Không commit thẳng vào `autodeploy`. Điều kiện "chắc chắn không lỗi": [`rules/devops/README.md`](../../rules/devops/README.md).

```
GitHub (origin/autodeploy) ◄── fetch mỗi 2 phút ── systemd timer (user deploy, trên host VPS)
                                                        └─ autodeploy.sh → docker compose up -d --build → chờ healthcheck
```

Chọn systemd timer trên host, **không** dùng container "watcher": container muốn build/restart container khác phải
mount `docker.sock` = quyền root trên VPS cho một container có internet. Timer trên host thì không cần vậy.

## Mỗi lần chạy `autodeploy.sh`
1. `git fetch origin autodeploy`; không có commit mới (hoặc commit đó đã hỏng) → thoát im lặng.
2. Điều kiện **môi trường** (ổ đĩa ≥ 3 GB, `server/.env` có `ADMIN_LOGIN_EMAIL`/`ADMIN_PASSWORD_HASH`/`ADMIN_JWT_SECRET`)
   chưa đủ → **tạm hoãn**, log một lần, tự thử lại sau 2 phút (sửa `.env` xong là tự deploy). Không đụng site đang chạy.
3. Có migration mới (hoặc lần đầu) → chạy `server/scripts/backup.sh` trước; backup lỗi → không deploy.
4. `git reset --hard <commit>` → `docker compose up -d --build` → chờ `mysql api web web-admin` healthy (≤ 300 s).
5. Lỗi → **rollback** về commit đang chạy tốt, ghi `failed_sha` (không thử lại tới khi có commit mới).
   Migration DB đã chạy **không** được hoàn tác — migration phải tương thích ngược.
6. Thành công → `docker image prune -f`, ghi `deployed_sha`.

Không đụng: `server/.env` (gitignore), volume `mysql_data` / `uploads_data`.

## Cài đặt (một lần, trên VPS, user `deploy`)
```bash
# Cần: (1) server/.env đã có ADMIN_* — chưa có thì autodeploy chỉ "tạm hoãn";
#       (2) deploy key CHỈ-ĐỌC: ssh-keygen -t ed25519 -N "" -f ~/.ssh/goldencare_github_deploy, rồi dán .pub vào
#           GitHub → repo → Settings → Deploy keys (KHÔNG tick "Allow write access"). Repo là PRIVATE.
GIT_SSH_COMMAND="ssh -i ~/.ssh/goldencare_github_deploy -o IdentitiesOnly=yes" \n  git clone --branch autodeploy --single-branch git@github.com:taido12358/GoldenCare.git /tmp/gc-install
bash /tmp/gc-install/deploy/autodeploy/install.sh && rm -rf /tmp/gc-install
```
`install.sh` đổi tên `/home/deploy/GoldenCare` thành `GoldenCare.pre-autodeploy-<giờ>` (giữ để đối chiếu/xoá sau),
clone nhánh vào đúng đường dẫn cũ, chép `server/.env`, cài và bật `goldencare-autodeploy.timer`.

## Vận hành
```bash
tail -f /home/deploy/autodeploy/autodeploy.log        # nhật ký
systemctl list-timers goldencare-autodeploy.timer     # lần chạy kế tiếp
sudo systemctl stop goldencare-autodeploy.timer       # TẠM DỪNG tự deploy (vd. đang xử lý sự cố)
sudo systemctl start goldencare-autodeploy.service    # chạy ngay, không chờ timer
cat /home/deploy/autodeploy/{deployed_sha,failed_sha} # commit đang chạy / commit bị đánh dấu hỏng
rm /home/deploy/autodeploy/failed_sha                 # cho phép thử lại đúng commit đã hỏng (sau khi sửa .env/hạ tầng)
```

## Bảo mật — đọc kỹ
Ai **push được vào nhánh `autodeploy`** thì chạy được code tuỳ ý trên VPS production (qua Dockerfile/entrypoint).
- Bật **branch protection** cho `autodeploy` trên GitHub (yêu cầu PR/review, cấm force-push) và giới hạn người có quyền ghi repo.
- Repo **private**; VPS chỉ giữ deploy key chỉ-đọc (`~/.ssh/goldencare_github_deploy`) — lộ khoá thì chỉ đọc được code, không sửa được. Không dùng PAT cá nhân; không đặt secret vào repo.
- Chỉ merge vào `autodeploy` những commit đã qua `npm test` + `tsc` + `npm run build` (đúng như merge vào `master`).
