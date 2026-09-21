# ADR-0006: Deploy — VPS Nhân Hòa (thay mini PC)

Date: 2026-09-21
Status: Accepted (thay thế [ADR-0003](ADR-0003-deploy-minipc-cloudflare-tunnel.md))

## Context

ADR-0003 chọn mini PC tại nhà + Cloudflare Tunnel; trạng thái deploy thật trên mini PC chưa từng được xác minh (xem [current-state.md](../../tasks/state/current-state.md)). Ngày 2026-09-21 người dùng được cấp một **VPS của Nhân Hòa** (IP public, truy cập SSH root) và tên miền **`goldenmemories.vn`** (quản lý DNS tại ZoneDNS), và quyết định **bỏ mini PC**.

## Decision

**VPS Nhân Hòa là hạ tầng production duy nhất.** Mini PC không còn là mục tiêu deploy.

- Domain production: `goldenmemories.vn` (web) và `api.goldenmemories.vn` (API) — dự kiến, DNS chưa cấu hình tại thời điểm viết ADR.
- Chạy stack Docker Compose `server/docker-compose.cloudflared.yml` (`mysql` + `api` + `web` + `cloudflared`, tuỳ chọn `tts`) trên VPS.
- **Đưa traffic vào VPS bằng Cloudflare Tunnel** (chốt 2026-09-21) — xem mục dưới.
- **Thông tin server (IP, tài khoản, mật khẩu, nhật ký thao tác) KHÔNG nằm trong repo.** Chúng được quản lý ở thư mục cục bộ `server/` nằm ngoài repo (cạnh thư mục `GoldenCare/`, không có `.git`), bắt đầu từ `server/CLAUDE.md` → `STATUS.md`. Không ghi IP/mật khẩu VPS vào tài liệu của repo.

### Cách đưa traffic vào VPS — Cloudflare Tunnel (đã chốt)

- Chạy `cloudflared` (container trong compose, dùng `TUNNEL_TOKEN`) trên VPS; tunnel **chủ động kết nối ra** Cloudflare nên VPS **không cần mở cổng 80/443** — chỉ cần SSH.
- DNS `goldenmemories.vn` phải do **Cloudflare** quản lý (đổi nameserver tại ZoneDNS về Cloudflare). Bản ghi CNAME trỏ vào tunnel do Cloudflare tự tạo khi thêm Public Hostname.
- Public Hostname: `goldenmemories.vn` → `http://web:80`; `api.goldenmemories.vn` → `http://api:3000`.
- HTTPS do Cloudflare cấp và gia hạn; giấu IP gốc của VPS sau Cloudflare.
- Tận dụng nguyên `docker-compose.cloudflared.yml` và các bước Cloudflare trong `taido/deploy/huongdandeploy.md` (mục 2), chỉ thay domain.

## Alternatives Considered

- **Mini PC tại nhà + Cloudflare Tunnel** (ADR-0003) — bỏ mini PC theo quyết định người dùng (phụ thuộc điện/mạng nhà, chưa từng xác minh đã chạy); **giữ lại Cloudflare Tunnel** làm cách đưa traffic vào.
- **Caddy/nginx + Let's Encrypt trực tiếp trên VPS** (DNS bản ghi A → IP VPS) — cân nhắc, không chọn; lộ IP VPS và phải tự mở/quản lý cổng 80/443. Có thể chuyển sang sau này nếu cần (khi đó thêm ADR mới).
- Ghi chú: ADR-0003 nhắc "VPS + Caddy (`docker-compose.yml`)" làm dự phòng, nhưng file `server/docker-compose.yml` **không tồn tại** trong repo hiện tại.

## Consequences

- Có chi phí VPS định kỳ, đổi lại IP public cố định, uptime tốt hơn và dễ rollback/scale hơn mini PC.
- Các tài liệu cũ nhắc mini PC/LAN/`taido.fun` (đặc biệt `taido/deploy/`, SRS và sơ đồ PlantUML) **lỗi thời**; `taido/deploy/*` đã gắn banner cảnh báo, SRS/sơ đồ chưa cập nhật.
- Cần bảo mật VPS trước khi go-live (đổi mật khẩu root, SSH key, firewall — chỉ cần mở SSH nhờ Tunnel) — theo dõi trong thư mục `server/`, không ở repo.
- Phụ thuộc Cloudflare (tài khoản + nameserver của `goldenmemories.vn`); nếu Cloudflare/tunnel lỗi thì site không vào được dù VPS còn sống.
- Domain cũ `goldenmemory.taido.fun` / `api.taido.fun` không còn là chuẩn; cấu hình app (`API_URL`, CORS, `.env.production`) cần trỏ sang domain mới khi deploy.
