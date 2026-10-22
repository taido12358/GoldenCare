# Notifications

## Kênh thông báo

Golden Memories dùng 3 kênh thông báo:

### 1. Web Push (Browser)

- Dùng Web Push API + VAPID keys
- Hoạt động trên Chrome, Safari 16+, Firefox
- Client: `web/src/utils/webPushClient.ts`
- Server: `server/src/services/webPush.ts`

### 2. Email

- Provider: Brevo (Sendinblue)
- Dùng cho: OTP, weekly digest, lời chúc quan trọng
- File: `server/src/services/emailService.ts`

### 3. In-app (Notification Bell)

- Realtime polling mỗi 30 giây
- Hiển thị badge số trên bell icon
- File: `web/src/components/NotificationBell.tsx`

## Loại thông báo

| Loại | Kênh | Trigger |
|------|------|---------|
| Lời chúc mới | Push + In-app | Ai đó gửi lời chúc |
| Kỷ niệm mới | In-app | Thành viên đăng kỷ niệm |
| Nhắc nhở sự kiện | Push + Email | 1 ngày trước sự kiện |
| Nhắc nhở thuốc | Push | Theo giờ đã cài |
| Weekly digest | Email | Thứ Hai 8:00 sáng |
| Care alert | Push | Ông bà không vào app 3 ngày |

## Quyền push notification

User phải tự chấp thuận push permission. Không tự động request khi vào app lần đầu — đợi đến khi user hiểu app.
