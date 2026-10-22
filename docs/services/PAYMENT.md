# Payment Integration

## PayOS

Golden Memories dùng [PayOS](https://payos.vn) — cổng thanh toán nội địa Việt Nam.

Xem [ADR](../decisions/) về quyết định tích hợp PayOS.

## Luồng thanh toán

```
1. User chọn gói → POST /api/subscription/checkout
2. Server tạo payment link qua PayOS API
3. User được redirect đến trang thanh toán PayOS
4. PayOS webhook → POST /api/subscription/webhook
5. Server verify webhook signature
6. Server update subscription status
7. User được redirect về app
```

## Gói dịch vụ

| Gói | Giá | Giới hạn |
|-----|-----|---------|
| Free | 0₫ | 50 ảnh, tính năng cơ bản |
| Basic | TBD | 500 ảnh, không digest AI |
| Premium | TBD | Không giới hạn, AI digest |

## Bảo mật

- Webhook được verify bằng signature từ PayOS
- Chỉ user `grandchild` mới thấy trang thanh toán
- Elder (`role: elder`) bị block hoàn toàn khỏi mọi thông tin thanh toán
- Không lưu card number hay payment method

## Files liên quan

- `server/src/services/payosService.ts` — PayOS API client
- `server/src/routes/subscription.ts` — Route handlers
