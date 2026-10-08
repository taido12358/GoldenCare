# Current Blockers

Không có blocker kỹ thuật hiện tại chặn AI agent tại thời điểm khởi tạo hệ thống tài liệu này (2026-08-22).

## Việc chờ NGƯỜI DÙNG (cần hạ tầng/tài khoản thật, AI không tự làm được)

- Test build native cho step counter (`gradlew clean` + `npm run android`) — AI không build được máy thật từ môi trường này.
- Deploy app lên VPS Nhân Hòa (chưa làm): SSH hardening, đưa `goldenmemories.vn` vào Cloudflare (đổi nameserver tại ZoneDNS), tạo Tunnel + Public Hostname, dựng compose — theo dõi ở `server/STATUS.md`. Chưa coi hạ tầng là "đã go-live" cho tới khi xác minh thực tế.
- Cấp tài khoản/API key thật khi muốn bật integration production: Cloudflare R2, ESMS/Twilio, SMTP thật, MoMo thật, `GOOGLE_CLIENT_ID`.

Cập nhật file này ngay khi phát sinh blocker mới — không để thông tin cũ tồn đọng nếu đã hết chặn.
