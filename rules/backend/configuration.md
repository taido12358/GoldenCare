# Backend Configuration

- Không lưu token/secret trong code — luôn qua `.env` (`server/.env`, không commit; mẫu tại `server/.env.example`).
- Provider chọn qua biến env, dev dùng chế độ giả lập:
  - `STORAGE_PROVIDER=local|r2`
  - `SMS_PROVIDER=console|esms|twilio`
  - `EMAIL_PROVIDER=console|smtp`
  - `PAYMENT_PROVIDER=mock|momo`
- `GOOGLE_CLIENT_ID` cần cho đăng nhập Google — xem [`../../taido/app-google-signin.md`](../../taido/app-google-signin.md).
- Biến production: `server/.env.production.example` — điền thật khi deploy, xem [`../../taido/deploy/`](../../taido/deploy/).
