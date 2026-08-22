# Module: Backend API (`server/`)

**Responsibility:** REST API `/v1` cho cả 2 frontend — auth, gia đình, kỷ niệm, lịch, lời chúc, sức khỏe, subscription, widget, admin.

**Owned Data:** MySQL (`golden_memories`) — nguồn sự thật duy nhất cho toàn hệ thống. Schema: [`../../db/README.md`](../../db/README.md), migration: [`../../server/migrations/`](../../server/migrations/).

**API:** xem route thật tại `server/src/routes/` (`auth.ts`, `family.ts`, `memory.ts`, `calendar.ts`, `health.ts`, `greeting.ts`, `subscription.ts`, `widget.ts`, `admin.ts`, `prescription.ts`, `track.ts`, `upload.ts`, `voiceReminder.ts`, `eventExtras.ts`). Chưa có OpenAPI spec chính thức.

**Events Produced/Consumed:** không có event bus — chỉ có 2 cron job nội bộ (23:00 quét sự kiện/widget, 08:00 soạn nhắc giọng nói).

**Dependencies:** MySQL, storage (local/R2), SMS/Email provider, MoMo, `supertonic/` (TTS, gọi nội bộ).

**Scaling:** chạy đơn tiến trình (PM2/Docker) trên mini PC — chưa có load balancer/horizontal scaling.

**Failure Modes:** trạng thái error handling convention: PLANNED, xem [`../../rules/backend/error-handling.md`](../../rules/backend/error-handling.md).

**Security:** JWT + refresh token, secret qua `.env`, không commit `.env` thật. Chi tiết: [`../../rules/security/README.md`](../../rules/security/README.md).

**Observability:** chưa nối cache/realtime; log wrapper — trạng thái xác nhận: kiểm tra `server/src/utils/` trước khi khẳng định có/không.
