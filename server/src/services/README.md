# server/src/services

Business logic layer — tất cả logic nghiệp vụ nằm ở đây.

## Danh sách services

| File | Mô tả |
|------|-------|
| `emailService.ts` | Gửi email qua Brevo (OTP, thông báo) |
| `otpService.ts` | Tạo và verify OTP |
| `payosService.ts` | Tích hợp PayOS thanh toán |
| `ttsService.ts` | Text-to-speech qua Supertonic |
| `visionOcr.ts` | OCR ảnh qua AI (nhận dạng text) |
| `webPush.ts` | Gửi push notification |
| `weeklyDigest.ts` | Tạo digest tuần |
| `careAlerts.ts` | Cảnh báo chăm sóc ông bà |
| `eventReminders.ts` | Nhắc nhở sự kiện lịch |
| `medicationLogs.ts` | Log theo dõi thuốc |
| `subscriptionExpiry.ts` | Kiểm tra và downgrade gói hết hạn |
| `todaySummary.ts` | Tóm tắt "hôm nay" cho trang chủ |
| `pairing.ts` | Pairing ông bà ↔ con cháu |
| `adminAudit.ts` | Audit log cho admin actions |

## Thư mục con

| Thư mục | Mô tả |
|---------|-------|
| `ai/` | AI services (OpenRouter, digest AI, OCR) |
| `assistant/` | AI assistant (FAQ, gợi ý) |
| `familyTree/` | Logic cây gia phả (layout, relations) |
