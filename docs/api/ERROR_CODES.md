# API Error Codes

## Format lỗi

```json
{
  "error": "ERROR_CODE",
  "message": "Mô tả lỗi cho người dùng"
}
```

## HTTP Status codes

| Status | Ý nghĩa |
|--------|---------|
| 400 | Bad Request — input không hợp lệ |
| 401 | Unauthorized — chưa đăng nhập |
| 403 | Forbidden — không có quyền |
| 404 | Not Found — tài nguyên không tồn tại |
| 409 | Conflict — trùng lặp dữ liệu |
| 413 | Payload Too Large — file quá lớn |
| 429 | Too Many Requests — rate limit |
| 500 | Internal Server Error |

## Error codes thông dụng

| Code | HTTP | Mô tả |
|------|------|-------|
| `AUTH_REQUIRED` | 401 | Cần đăng nhập |
| `TOKEN_EXPIRED` | 401 | Token hết hạn |
| `FORBIDDEN` | 403 | Không có quyền truy cập |
| `NOT_FOUND` | 404 | Không tìm thấy |
| `OTP_INVALID` | 400 | OTP sai hoặc hết hạn |
| `OTP_TOO_MANY` | 429 | Gửi OTP quá nhiều lần |
| `QUOTA_EXCEEDED` | 403 | Vượt giới hạn gói dịch vụ |
| `FILE_TOO_LARGE` | 413 | File upload quá lớn |
| `INVALID_FILE_TYPE` | 400 | Định dạng file không hỗ trợ |
| `FAMILY_NOT_FOUND` | 404 | Không thuộc nhóm gia đình nào |
| `ELDER_PAYMENT_BLOCKED` | 403 | Elder không xem thanh toán |
