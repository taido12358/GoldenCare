# Architecture Overview

Golden Memories là **monorepo, 4 module**, kiến trúc **monolith** (không phải microservices) — 2 frontend độc lập nói chuyện với 1 backend API qua HTTP/REST.

```
Client (App di động)  ─┐
                        ├─► server/ (Express REST API /v1) ──► MySQL
Client (Web app)      ─┘                                  └─► Storage (local / Cloudflare R2)
                                          │
                                          └─► supertonic/ (TTS, gọi nội bộ theo cron)
```

## Module & tech stack

| Module | Thư mục | Stack |
|---|---|---|
| App di động | `src/` | React Native 0.76.5 + React 18.3.1 + TypeScript 5 + React Navigation 6 + Zustand + MMKV |
| Web app | `web/` | React 18 + Vite + Tailwind + React Router + Zustand |
| Backend API | `server/` | Express + TypeScript + MySQL (mysql2) |
| TTS server | `supertonic/` | Node + Supertonic (ONNX Runtime) — soạn nhắc giọng nói |

Chi tiết từng module: [`../services/README.md`](../services/README.md).

## Thư viện app di động đã cài

`axios` · `react-native-image-picker` · `@bam.tech/react-native-image-resizer` · `react-native-mmkv` · `react-native-safe-area-context` · util Âm lịch tự viết (không dùng thư viện ngoài) · `@react-native-ml-kit/text-recognition` (OCR đơn thuốc, chạy trên máy).

**Chưa cài** (TODO thật sự): `@notifee/react-native` (push nâng cao), `react-native-health`/`react-native-google-fit` (bước chân — hiện đang chuyển sang native module tự viết, xem [current-task.md](../../tasks/active/current-task.md)), `react-native-widget-extension` (widget native).

## Backend — provider theo môi trường

| Provider | Dev | Production |
|---|---|---|
| Storage | `local` (`server/uploads`, serve `/static`) | Cloudflare R2 (`STORAGE_PROVIDER=r2`) |
| SMS/OTP | `console` (in ra terminal) | Chưa có client SMS — email OTP là chính |
| Email OTP | `console` | Brevo (`EMAIL_PROVIDER=brevo`) |
| Payment | `mock` (tự xác nhận) | PayOS (`@payos/node`) |

Đăng nhập Google (Google Identity Services) và OTP qua email chạy **song song** với SĐT+OTP, không thay thế. Cron: 23:00 quét sự kiện sắp tới cập nhật `widget_state`; 08:00 soạn nhắc giọng nói.

**Đã nối:** Web Push (VAPID + `web-push` package, xem [`NOTIFICATIONS.md`](../services/NOTIFICATIONS.md)).
**Chưa nối:** Realtime (Supabase/Firebase), Cache (Redis), Push native app (FCM/APNs).

## Điều gì KHÔNG có ở đây

Không có message broker (Kafka/RabbitMQ), không gRPC, không Kubernetes — deploy bằng Docker Compose / PM2 trực tiếp. Nếu kiến trúc thay đổi hướng microservices/event-driven trong tương lai, phải ghi ADR mới trước khi thêm `rules/microservices/`, `rules/events/`.
