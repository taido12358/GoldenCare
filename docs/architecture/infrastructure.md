# Infrastructure Architecture

**Hướng deploy đã chọn:** VPS Nhân Hòa (Linux) + **Cloudflare Tunnel** + tên miền `goldenmemories.vn`. Mini PC tại nhà dùng làm **server phụ** (`taido.fun`) qua Tailscale. Lý do & lịch sử: [ADR-0006](../decisions/ADR-0006-deploy-vps-nhanhoa.md) và [ADR-0003](../decisions/ADR-0003-deploy-minipc-cloudflare-tunnel.md).

```
Internet ──► Cloudflare (DNS + HTTPS) ──► Tunnel ──► VPS Nhân Hòa (Docker Compose)
                                                       ├── cloudflared (kết nối ra Cloudflare)
                                                       ├── api   (server/, port 3000 nội bộ)
                                                       ├── web   (web/, nginx)
                                                       ├── tts   (supertonic/, tuỳ chọn)
                                                       └── mysql (nội bộ)
```

Compose: `server/docker-compose.cloudflared.yml`. Public Hostname trong Cloudflare: `goldenmemories.vn` → `http://web:80`, `api.goldenmemories.vn` → `http://api:3000`. VPS chỉ cần mở SSH (không mở 80/443). Chi tiết & lựa chọn đã loại: [ADR-0006](../decisions/ADR-0006-deploy-vps-nhanhoa.md).

Domain production: `goldenmemories.vn` (web), `api.goldenmemories.vn` (API), `adminexe.goldenmemories.vn` (admin). Domain phụ `taido.fun` là server phụ mini PC (Tailscale), không phải production chính.

## Thông tin server nằm ngoài repo

IP, tài khoản, mật khẩu, nhật ký thao tác và hiện trạng VPS **không** lưu trong repo. Chúng nằm ở thư mục cục bộ `server/` (ngoài repo, cạnh `GoldenCare/`) — đọc `server/CLAUDE.md` → `server/STATUS.md` để biết server đang ở trạng thái nào. Không suy đoán trạng thái deploy từ tài liệu trong repo; không chép IP/mật khẩu vào repo.

## Tài liệu vận hành (viết cho mini PC — áp dụng được với VPS sau khi đổi domain)

Các file dưới đây viết cho mini PC/LAN + domain `taido.fun`. Phần Docker/PM2/`.env` và các bước Cloudflare Tunnel vẫn dùng được cho VPS; phải thay domain `taido.fun` → `goldenmemories.vn` và bỏ các bước về LAN/IP nội bộ:
- [`../../taido/deploy/huongdandeploy.md`](../../taido/deploy/huongdandeploy.md) — bản Docker
- [`../../taido/deploy/huongdandeploy-khong-docker.md`](../../taido/deploy/huongdandeploy-khong-docker.md) — bản PM2
- [`../../taido/deploy/tunnel.md`](../../taido/deploy/tunnel.md) — cấu hình Cloudflare Tunnel cũ
- [`../../taido/deploy/pm2_reboot.md`](../../taido/deploy/pm2_reboot.md) — khôi phục PM2 sau reboot

Xem thêm [current-state.md](../../tasks/state/current-state.md).
