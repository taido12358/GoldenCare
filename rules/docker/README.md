# Docker Rules

Không có `infrastructure/docker/` skeleton riêng trong repo này — file Docker thật đã nằm ngay trong từng module, đây chỉ là con trỏ tới chúng (tránh tạo cấu hình giả trùng lặp):

| File thật | Dùng cho |
|---|---|
| `server/Dockerfile` + `server/docker-entrypoint.sh` | Build & migrate tự động backend API |
| `server/docker-compose.cloudflared.yml` | Deploy lên VPS Nhân Hòa qua Cloudflare Tunnel (mysql + api + cloudflared + web, tuỳ chọn tts) — phương án **đã chọn** (ADR-0006) |
| `server/.env.production.example` | Template `.env` cho deploy production (copy thành `server/.env` rồi điền secret thật) |
| `web/Dockerfile` + `web/nginx.conf` | Build & serve web app |
| `db/docker-compose.yml` | MySQL dev nhanh (schema + seed tự chạy) |

Hướng dẫn vận hành cũ (viết cho mini PC, lỗi thời một phần): [`../../taido/deploy/`](../../taido/deploy/). Hạ tầng hiện tại là VPS Nhân Hòa: [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) (thay [ADR-0003](../../docs/decisions/ADR-0003-deploy-minipc-cloudflare-tunnel.md)).

**Không tạo file compose/Dockerfile mới song song** nếu module đã có sẵn — sửa file thật, không nhân bản.

## Lệnh chạy (`cd server/` trước khi chạy)

Service `tts` (nhắc bằng giọng nói, Supertonic) nằm sau Docker Compose profile `tts` nên **không tự chạy** trừ khi truyền `--profile tts`.

```bash
# 1. Chạy toàn bộ project (mysql + api + cloudflared + web + tts)
docker compose -f docker-compose.cloudflared.yml --profile tts --env-file .env up -d --build

# 2. Chạy toàn bộ trừ service tts (mysql + api + cloudflared + web) — mặc định
docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build

# 3. Chạy riêng service tts
docker compose -f docker-compose.cloudflared.yml --profile tts --env-file .env up -d --build tts
```

> Lệnh 3 chỉ dựng container `tts`; nó cần `api` đang chạy để có tác dụng thực (API gọi `TTS_HTTP_URL` tới `tts`), và cần repo Supertonic gốc đã `npm install` sẵn trên Linux tại `SUPERTONIC_ENGINE_DIR` (mặc định `../../supertonic`).
