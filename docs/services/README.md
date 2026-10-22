# Service / Module Registry

Golden Memories không dùng microservices — "service" ở đây nghĩa là **module** trong monorepo. Xem ranh giới & dependency: [`../../rules/architecture/README.md`](../../rules/architecture/README.md).

| Module | Doc |
|---|---|
| App di động | [mobile-app.md](mobile-app.md) |
| Web app | [web-app.md](web-app.md) |
| Backend API | [backend-api.md](backend-api.md) |
| TTS server | [tts-server.md](tts-server.md) |

## Tích hợp dịch vụ bên ngoài

| Dịch vụ | Mục đích | Doc |
|---------|----------|-----|
| Brevo | Email OTP, thông báo | [AI_SERVICES.md](AI_SERVICES.md) |
| PayOS | Thanh toán nội địa VN | [PAYMENT.md](PAYMENT.md) |
| Cloudflare R2 | Object storage ảnh/media | [../architecture/infrastructure.md](../architecture/infrastructure.md) |
| OpenRouter | AI (digest, gợi ý, OCR) | [AI_SERVICES.md](AI_SERVICES.md) |
| Web Push (VAPID) | Push notification browser | [NOTIFICATIONS.md](NOTIFICATIONS.md) |
| Google OAuth | Đăng nhập Google | [../api/AUTHENTICATION.md](../api/AUTHENTICATION.md) |
