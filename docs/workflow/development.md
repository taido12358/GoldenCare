# Development Workflow

## App di động (`src/`)

```bash
npm install
npm start                 # Metro bundler
npm run android           # chạy Android (cần emulator/thiết bị)
npm run ios               # chạy iOS (macOS)
npx tsc --noEmit          # kiểm tra type
npm test                  # Jest
```

CocoaPods sau khi thêm thư viện native: `cd ios && pod install && cd ..`
Xoá cache Metro khi gặp lỗi lạ: `npm start -- --reset-cache`

## Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env      # sửa DB_USER / DB_PASSWORD cho khớp MySQL
npm run migrate           # tạo DB golden_memories + bảng (idempotent)
npm run seed               # nạp plans + mẫu lời chúc
npm run dev                # API chạy ở http://localhost:3000/v1
```

Ở chế độ dev (`EMAIL_PROVIDER=console`), mã OTP **in ra terminal của server** thay vì gửi email. Đăng nhập Google cần `GOOGLE_CLIENT_ID` trong `.env` — xem [`../../taido/app-google-signin.md`](../../taido/app-google-signin.md).

## Web app (`web/`)

```bash
cd web
npm install
cp .env.example .env       # điền VITE_GOOGLE_CLIENT_ID nếu dùng đăng nhập Google
npm run dev                 # http://localhost:5173 (hoặc 5175+ nếu port bận)
npx tsc --noEmit && npm run build   # kiểm tra trước khi coi là xong
```

## Xử lý lỗi port thường gặp

- `EADDRINUSE :::8081` — Metro bundler đã có tiến trình khác giữ, thường là phiên Metro cũ chưa tắt. Đây là xung đột port, **không phải lỗi code**.
  - Tắt tiến trình cũ (Windows): `netstat -ano | findstr :8081` rồi `taskkill /PID <PID> /F`
  - Hoặc chạy port khác: `npm start -- --port 8088` (build kèm `npm run android -- --port 8088`)
- `EADDRINUSE :::3000` — backend (`server/`) đã chạy sẵn ở cửa sổ khác; tắt nó hoặc đổi `PORT` trong `server/.env`.

## MySQL dev nhanh

```bash
cd db
docker compose up -d      # tự chạy 001_schema.sql + 002_seed.sql
```

Chi tiết: [`../../db/README.md`](../../db/README.md).
