# deploy/

Scripts và cấu hình deploy tự động.

## Cấu trúc

```
deploy/
├── Dockerfile.web      Dockerfile cho web frontend
├── Dockerfile.server   Dockerfile cho backend API
├── docker-compose.yml  Compose cho production
└── nginx.conf          Nginx reverse proxy config
```

## Quy trình deploy

Deploy được trigger tự động khi merge vào `autodeploy` branch:

1. GitHub Actions chạy CI (`ci.yml`)
2. Nếu pass → tự động SSH vào VPS
3. Pull code mới
4. Build Docker images
5. Restart containers

**Không merge thẳng vào `autodeploy`** — phải qua `master` trước.

## Manual deploy

Khi cần deploy khẩn cấp:

```bash
ssh root@<VPS_IP>
cd /opt/goldencare
git pull origin master
docker-compose up -d --build
```

Xem chi tiết tại `server/` (local folder, ngoài repo) → `commands.md`.

## Môi trường

- Production: VPS Nhân Hòa + domain `goldenmemories.vn`
- Staging: chưa có, dùng local Docker
