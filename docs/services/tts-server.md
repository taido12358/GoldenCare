# Module: TTS server (`supertonic/`)

**Responsibility:** tổng hợp giọng nói cho nhắc nhở (lịch Âm, uống thuốc) — gọi bởi cron 08:00 phía `server/`.

**Owned Data:** không sở hữu DB — nhận text, trả audio.

**API:** nội bộ, gọi từ `server/` — không expose ra ngoài trực tiếp.

**Dependencies:** Supertonic (ONNX Runtime), độc lập với MySQL.

**Scaling / Failure Modes / Security / Observability:** chưa có ghi nhận chính thức — module còn nhỏ, xác minh trực tiếp trong `supertonic/` trước khi mở rộng doc này.

Vận hành production: PM2 process `gc-tts` — xem [`../../taido/deploy/pm2_reboot.md`](../../taido/deploy/pm2_reboot.md).
