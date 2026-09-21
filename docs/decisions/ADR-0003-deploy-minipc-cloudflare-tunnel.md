# ADR-0003: Deploy — mini PC tại nhà + Cloudflare Tunnel

Date: giai đoạn GĐ2 hạ tầng deploy
Status: Superseded by [ADR-0006](ADR-0006-deploy-vps-nhanhoa.md) (2026-09-21 — bỏ mini PC, chuyển sang VPS Nhân Hòa)

## Context

Cần chọn hạ tầng production cho `server/` + `web/` + `supertonic/`. Người dùng có sẵn một Dell mini PC (Ubuntu Server) tại nhà, một domain, và tài khoản Cloudflare.

## Decision

Chọn **mini PC tại nhà + Cloudflare Tunnel** (`cloudflared`) thay vì thuê VPS. Không mở cổng router, không cần IP tĩnh, hoạt động được cả sau CGNAT, HTTPS tự động qua Cloudflare.

Cấu hình: `server/docker-compose.cloudflared.yml` (mysql + api + cloudflared) hoặc bản PM2 không Docker. Hướng dẫn đầy đủ: [`../../taido/deploy/`](../../taido/deploy/).

## Alternatives Considered

- **VPS công khai + Caddy** (`docker-compose.yml` + Caddy tự HTTPS) — vẫn giữ làm phương án dự phòng, hướng dẫn còn lưu tại `taido/deploy/` lịch sử/README gốc, nhưng không phải hướng chính.

## Consequences

- Không tốn chi phí VPS hàng tháng, nhưng phụ thuộc uptime/điện/mạng nhà người dùng.
- Rollback/scale ngang khó hơn VPS đám mây — chấp nhận được ở quy mô hiện tại (dự án cá nhân/gia đình, chưa cần scale).
- Domain thực tế từng dùng: `goldenmemory.taido.fun` — xác minh lại tình trạng deploy thật trước khi coi là đang chạy, xem [current-state.md](../../tasks/state/current-state.md).
