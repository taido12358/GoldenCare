# Docker Rules

Không có `infrastructure/docker/` skeleton riêng trong repo này — file Docker thật đã nằm ngay trong từng module, đây chỉ là con trỏ tới chúng (tránh tạo cấu hình giả trùng lặp):

| File thật | Dùng cho |
|---|---|
| `server/Dockerfile` + `server/docker-entrypoint.sh` | Build & migrate tự động backend API |
| `server/docker-compose.cloudflared.yml` | Deploy mini PC (mysql + api + cloudflared) — phương án **đã chọn** |
| `web/Dockerfile` + `web/nginx.conf` | Build & serve web app |
| `db/docker-compose.yml` | MySQL dev nhanh (schema + seed tự chạy) |

Hướng dẫn vận hành đầy đủ: [`../../taido/deploy/`](../../taido/deploy/). Quyết định chọn mini PC + Cloudflare Tunnel thay vì VPS: [ADR-0003](../../docs/decisions/ADR-0003-deploy-minipc-cloudflare-tunnel.md).

**Không tạo file compose/Dockerfile mới song song** nếu module đã có sẵn — sửa file thật, không nhân bản.
