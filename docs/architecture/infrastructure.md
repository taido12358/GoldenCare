# Infrastructure Architecture

**Hướng deploy đã chọn:** mini PC tại nhà (Ubuntu Server) + Cloudflare Tunnel — không mở cổng router, chạy được cả khi CGNAT, HTTPS qua Cloudflare. Lý do & phương án dự phòng (VPS + Caddy): [ADR-0003](../decisions/ADR-0003-deploy-minipc-cloudflare-tunnel.md).

```
Internet ──► Cloudflare Tunnel ──► mini PC (Docker/PM2)
                                     ├── gc-api  (server/, port 3000)
                                     ├── gc-web  (web/, static/nginx)
                                     ├── gc-tts  (supertonic/)
                                     └── MySQL
```

Domain đã dùng thực tế trong tài liệu vận hành: `goldenmemory.taido.fun` (kiểm tra thực tế trước khi coi đây là domain hiện hành — có thể đã đổi).

Hướng dẫn vận hành chi tiết (nguồn thật, không chép lại ở đây):
- [`../../taido/deploy/huongdandeploy.md`](../../taido/deploy/huongdandeploy.md) — bản Docker
- [`../../taido/deploy/huongdandeploy-khong-docker.md`](../../taido/deploy/huongdandeploy-khong-docker.md) — bản PM2
- [`../../taido/deploy/tunnel.md`](../../taido/deploy/tunnel.md) — cấu hình Cloudflare Tunnel
- [`../../taido/deploy/pm2_reboot.md`](../../taido/deploy/pm2_reboot.md) — khôi phục PM2 sau reboot

Trạng thái deploy thật (đã từng chạy hay chưa) — xác minh trực tiếp trên mini PC, đừng suy đoán từ tài liệu; xem thêm [current-state.md](../../tasks/state/current-state.md).
