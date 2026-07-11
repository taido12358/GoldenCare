# Build Guide - Golden Memories

## Công nghệ sử dụng

### Core Framework
| Package | Phiên bản | Vai trò |
|---------|-----------|---------|
| **React Native** | 0.76.5 | Framework đa nền tảng chính |
| **React** | 18.3.1 | UI library |
| **TypeScript** | 5.0.4 | Type-safe JavaScript |

### Navigation
| Package | Vai trò |
|---------|---------|
| `@react-navigation/native` | Container điều hướng |
| `@react-navigation/native-stack` | Điều hướng dạng Stack (đẩy màn hình) |
| `@react-navigation/bottom-tabs` | Thanh tab dưới cùng |
| `react-native-screens` | Native screen container |
| `react-native-safe-area-context` | Xử lý notch/safe area |

### State Management
| Package | Vai trò |
|---------|---------|
| **Zustand** | Global state (auth, user data) — nhẹ hơn Redux |

### Build Tools (Android)
| Tool | Vai trò |
|------|---------|
| Gradle 8.10.2 | Build system Android |
| AGP 8.6.1 | Android Gradle Plugin |
| Kotlin 2.0.21 | Ngôn ngữ native Android |
| JDK 21 | Java runtime |
| Hermes | JS engine tối ưu cho mobile |

---

## Build iOS được không?

**Không thể build iOS trên Windows.** Đây là giới hạn cứng của Apple, không phải của React Native.

```
Windows → Android ✅
macOS   → Android ✅ + iOS ✅
Linux   → Android ✅
```

### Tại sao?

Xcode — công cụ build iOS — **chỉ chạy trên macOS**. Apple không cho phép cài Xcode trên Windows/Linux. Đây là chính sách của Apple, không có cách bypass hợp lệ.

---

## Nếu muốn build iOS, có 3 lựa chọn

### Lựa chọn 1: Dùng máy Mac *(tốt nhất)*

```bash
# Yêu cầu: macOS + Xcode 15+ + CocoaPods
cd ios && pod install && cd ..
npm run ios
```

### Lựa chọn 2: Thuê Mac trên Cloud *(chi phí thấp)*

Các dịch vụ hỗ trợ:
- **MacStadium** — thuê Mac mini/Pro theo giờ
- **AWS EC2 Mac** — instance Mac trên Amazon cloud
- **GitHub Actions** với `macos-latest` — miễn phí cho repo public

Quy trình:
1. Push code lên GitHub
2. Cấu hình CI/CD chạy trên `macos-latest`
3. Build IPA tự động, tải về và phân phối

### Lựa chọn 3: Expo EAS Build *(dễ nhất — không cần Mac)*

```bash
# Cài EAS CLI
npm install -g eas-cli

# Đăng nhập Expo
eas login

# Build iOS trên cloud
eas build --platform ios
```

> **Lưu ý:** Cần tài khoản **Apple Developer** ($99/năm) để submit lên App Store.

---

## Hướng dẫn Build Android (Windows)

### Yêu cầu môi trường

- Node.js >= 18
- JDK 17 hoặc 21
- Android Studio + Android SDK (API 35)
- NDK 27.1.12297006
- Gradle 8.10.2 (tự động tải qua wrapper)

### Các bước

```powershell
# 1. Cài dependencies
cd D:\GOLDENCARE\GoldenCareApp
npm install

# 2. Khởi Metro bundler (Terminal 1)
npm start

# 3. Build & chạy trên thiết bị/giả lập (Terminal 2)
npm run android
```

### Build APK thủ công

```powershell
cd android
.\gradlew.bat assembleDebug
```

APK output: `android\app\build\outputs\apk\debug\app-debug.apk`

### Build APK Release

```powershell
cd android
.\gradlew.bat assembleRelease
```

> **Lưu ý:** Release build cần cấu hình keystore riêng. Xem tài liệu [Signing Your App](https://reactnative.dev/docs/signed-apk-android).

---

## Những lỗi thường gặp và cách fix

| Lỗi | Nguyên nhân | Fix |
|-----|-------------|-----|
| `react-native-screens` peer conflict | v4.x yêu cầu RN >= 0.82 | Dùng `^3.35.0` |
| Gradle Kotlin incompatible | Gradle 9.x dùng Kotlin 2.2, RN plugin dùng 1.9 | Dùng Gradle 8.10.2 |
| `android.useAndroidX` not enabled | Thiếu `gradle.properties` | Thêm `android.useAndroidX=true` |
| `autolinkLibrariesFromCommand` failed | Thiếu CLI platform package | Cài `@react-native-community/cli-platform-android@15` |
| CMake build fail | New Architecture cần build C++ | Set `newArchEnabled=false` |
| Missing launcher icons | Thiếu file PNG trong `mipmap-*` | Tạo icon cho các density |
| Debug keystore not found | Thiếu `debug.keystore` | Trỏ đến `~/.android/debug.keystore` |
| `autolinkLibrariesWithApp()` thiếu | RNGP không add native deps | Thêm vào `react {}` block |

---

## Backend Server (Express + TypeScript + MySQL)

Thư mục `server/` — API dùng chung cho cả web lẫn app mobile.

### Tech stack server

| Package | Vai trò |
|---------|---------|
| Express 4 | HTTP framework |
| TypeScript 5.5 | Type safety |
| mysql2 | Kết nối MySQL (pool) |
| jsonwebtoken | JWT access + refresh token |
| node-cron | Cron 23:00 cập nhật widget state |
| uuid | Tạo ID dạng UUID v4 |
| ts-node-dev | Hot reload khi dev |

### Yêu cầu

- **Laragon đang chạy** với MySQL bật (icon khay hệ thống màu xanh)
- Node.js >= 18

### Lần đầu chạy (setup)

```bash
# 1. Vào thư mục server
cd server

# 2. Cài dependencies
npm install

# 3. Tạo file .env (đã có sẵn, không cần sửa khi dùng Laragon mặc định)
#    Mặc định Laragon: host=127.0.0.1, port=3306, user=root, password=(trống)

# 4. Tạo database + toàn bộ bảng
npm run migrate

# 5. Nạp dữ liệu mẫu (mẫu lời chúc, v.v.)
npm run seed

# 6. Khởi động server dev (hot reload)
npm run dev
# → API chạy tại http://localhost:3000/v1
# → OTP sẽ được IN RA TERMINAL thay vì gửi SMS
```

### Lần sau (chỉ cần bước 6)

```bash
cd server && npm run dev
```

### Cấu trúc thư mục server

```
server/
├── src/
│   ├── index.ts          ← Entry point, mount tất cả routes
│   ├── config/db.ts      ← MySQL pool + helper query()
│   ├── middleware/
│   │   ├── auth.ts       ← JWT verify (requireAuth)
│   │   └── errorHandler.ts
│   ├── routes/
│   │   ├── auth.ts       ← OTP, login, profile, token refresh
│   │   ├── family.ts     ← Tạo/tham gia nhóm, quản lý thành viên
│   │   ├── memory.ts     ← Kỷ niệm + ảnh + presigned URL
│   │   ├── calendar.ts   ← Sự kiện lịch Âm
│   │   ├── greeting.ts   ← Lời chúc + phản hồi + template
│   │   ├── health.ts     ← Bước chân, nước, thuốc, BMI
│   │   ├── subscription.ts ← Gói đăng ký + thanh toán (mock)
│   │   ├── widget.ts     ← Widget state
│   │   └── upload.ts     ← Nhận file upload (PUT raw body)
│   └── scripts/
│       ├── migrate.ts    ← Tạo DB + bảng
│       └── seed.ts       ← Nạp dữ liệu mẫu
├── migrations/
│   └── 001_init.sql      ← Schema toàn bộ bảng
├── seeds/
│   └── 001_data.sql      ← Mẫu lời chúc
├── uploads/              ← Ảnh upload (local dev) — gitignored
├── .env                  ← Config (Laragon mặc định, không cần sửa)
└── .env.example          ← Mẫu cấu hình có giải thích
```

### API endpoints chính

| Phương thức | Endpoint | Mô tả |
|-------------|----------|-------|
| POST | `/v1/auth/otp/request` | Gửi OTP (in ra terminal ở dev) |
| POST | `/v1/auth/otp/verify` | Xác thực OTP → trả token |
| POST | `/v1/auth/token/refresh` | Làm mới access token |
| GET  | `/v1/auth/me` | Thông tin user hiện tại |
| POST | `/v1/families` | Tạo nhóm gia đình |
| POST | `/v1/families/join` | Tham gia bằng mã mời |
| GET  | `/v1/families/:id/members` | Danh sách thành viên |
| GET/POST | `/v1/families/:fid/memories` | Kỷ niệm |
| POST | `/v1/upload/presigned` | Lấy URL upload ảnh |
| PUT  | `/v1/upload/:filename` | Upload file thật |
| GET  | `/static/:filename` | Xem ảnh đã upload |
| GET  | `/v1/families/:fid/events/upcoming` | Sự kiện sắp tới |
| GET  | `/v1/greetings/templates` | Mẫu lời chúc |
| GET  | `/v1/health/records/:date` | Dữ liệu sức khoẻ ngày |
| GET  | `/v1/subscriptions/plans` | Danh sách gói |
| POST | `/v1/subscriptions/checkout` | Thanh toán (mock dev) |

### Lỗi thường gặp server

| Lỗi | Nguyên nhân | Fix |
|-----|-------------|-----|
| `ECONNREFUSED 127.0.0.1:3306` | Laragon chưa bật MySQL | Mở Laragon → Start All (hoặc bật MySQL) |
| `Unknown database 'golden_memories'` | Chưa migrate | `npm run migrate` |
| `EADDRINUSE :::3000` | Server đang chạy cửa sổ khác | Tắt cửa sổ kia hoặc đổi PORT trong .env |
| OTP không thấy | SMS_PROVIDER chưa set console | Kiểm tra .env có `SMS_PROVIDER=console`, xem terminal server |

---

## Nền tảng Web (React + Vite)

Thư mục `web/` chứa web app dùng **chung backend** với app mobile.

### Tech stack web

| Package | Vai trò |
|---------|---------|
| React 18 + Vite 5 | UI + build tool (HMR nhanh) |
| TypeScript 5.2 | Type safety |
| TailwindCSS 3.4 | Styling — một file config thay đổi toàn bộ màu sắc |
| React Router 6 | Client-side routing + lazy loading |
| Zustand 4 | State management (persist qua localStorage) |
| Axios 1.7 | HTTP client — tự động refresh JWT token |

### Yêu cầu môi trường

- Node.js >= 18

### Chạy dev (local)

```bash
# 1. Vào thư mục web
cd web

# 2. Cài dependencies (lần đầu hoặc sau khi pull)
npm install

# 3. Tạo file env (trỏ vào backend)
#    Nội dung mặc định đã phù hợp cho dev local:
#    VITE_API_BASE_URL=http://localhost:3000/v1
# (file .env đã có sẵn trong repo)

# 4. Khởi động dev server
npm run dev
# → Truy cập http://localhost:5175
```

> Backend cần chạy trước (`cd server && npm run dev`). Xem `SETUP-DEV.md` để cài MySQL + backend.

### Build production

```bash
cd web
npm run build
# Output: web/dist/  (serve bằng bất kỳ static server)
```

### Preview bản build

```bash
cd web
npm run preview
# → http://localhost:4173
```

### Cấu trúc thay đổi màu / biến số

| File | Dùng để |
|------|---------|
| `web/tailwind.config.ts` | **Toàn bộ màu sắc** — sửa 1 chỗ, đổi màu cả app |
| `web/src/config/constants.ts` | **Biến số nghiệp vụ** — giá gói, giới hạn, mục tiêu sức khỏe, v.v. |

### Các route chính

| Route | Trang |
|-------|-------|
| `/login` | Đăng nhập (nhập SĐT) |
| `/otp` | Xác thực OTP |
| `/home` | Trang chủ con cháu |
| `/elder-home` | Trang chủ ông bà (UI tối giản) |
| `/memories` | Dòng thời gian kỷ niệm |
| `/calendar` | Lịch Âm + sự kiện |
| `/greetings` | Lời chúc |
| `/health` | Sức khỏe (bước chân, nước, thuốc, BMI) |
| `/settings` | Cài đặt + hồ sơ |
| `/subscription` | Gói đăng ký & thanh toán |

### Lỗi thường gặp web

| Lỗi | Fix |
|-----|-----|
| `Failed to fetch` khi gọi API | Kiểm tra backend đang chạy ở `:3000` và `.env` trỏ đúng |
| PostCSS ESM warning | `package.json` đã có `"type": "module"` — đúng rồi |
| Port 5175 bị chiếm | `npm run dev -- --port 5176` |
