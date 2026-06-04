# GoldenCare App

App chăm sóc sức khỏe xây dựng bằng React Native 0.76 + TypeScript.

## Cấu trúc dự án

```
GoldenCareApp/
├── android/                  # Android native code
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── AndroidManifest.xml
│   │   │   ├── java/com/goldencareapp/
│   │   │   │   ├── MainActivity.kt
│   │   │   │   └── MainApplication.kt
│   │   │   └── res/values/
│   │   └── build.gradle
│   ├── build.gradle
│   └── settings.gradle
├── ios/                      # iOS native code
│   ├── GoldenCareApp/
│   │   └── Info.plist
│   └── Podfile
├── src/
│   ├── screens/              # Màn hình chính
│   │   ├── LoginScreen.tsx
│   │   ├── HomeScreen.tsx
│   │   ├── AppointmentScreen.tsx
│   │   ├── MedicationScreen.tsx
│   │   └── ProfileScreen.tsx
│   ├── components/           # Component tái sử dụng
│   │   ├── Button.tsx
│   │   └── Card.tsx
│   ├── navigation/           # Điều hướng
│   │   └── AppNavigator.tsx
│   ├── store/                # State management (Zustand)
│   │   └── useAuthStore.ts
│   └── theme/                # Màu sắc, font
│       └── colors.ts
├── App.tsx                   # Root component
├── index.js                  # Entry point
├── package.json
├── tsconfig.json
└── babel.config.js
```

## Yêu cầu môi trường

- Node.js >= 18
- JDK 17 (Android)
- Android Studio + Android SDK (Android)
- Xcode 15+ (iOS - chỉ trên macOS)
- Ruby + CocoaPods (iOS)

## Cài đặt

```bash
# 1. Cài dependencies
npm install

# 2. iOS - cài CocoaPods (chỉ macOS)
cd ios && pod install && cd ..
```

## Chạy ứng dụng

```bash
# Khởi động Metro bundler
npm start

# Android
npm run android

# iOS (macOS only)
npm run ios
```

## Tính năng đã có

| Màn hình | Chức năng |
|----------|-----------|
| Login | Đăng nhập bằng SĐT + mật khẩu |
| Home | Tổng quan sức khỏe, lịch hẹn sắp tới, chỉ số sức khỏe |
| Appointment | Quản lý lịch hẹn khám bệnh |
| Medication | Danh sách thuốc + nhắc uống thuốc |
| Profile | Thông tin cá nhân + hồ sơ sức khỏe |

## Stack công nghệ

### Mobile App
- **React Native 0.76** - Framework đa nền tảng (Android + iOS)
- **TypeScript** - Type safety
- **React Navigation 6** - Điều hướng (Stack + Bottom Tabs)
- **Zustand** - State management nhẹ
- **react-native-safe-area-context** - Xử lý notch/safe area

### Backend & Database
- **MySQL** - Cơ sở dữ liệu quan hệ chính
  - Lưu trữ: users, family groups, calendar events, health records, greeting templates
  - Hosting MVP: **PlanetScale** (serverless MySQL, free tier) hoặc **Railway**
  - Hosting production: **AWS RDS MySQL** (ap-southeast-1 — Singapore, gần VN)
- **Node.js + Express** hoặc **NestJS** - REST API server

### Lưu trữ ảnh & Media
- **Cloudflare R2** - Object storage cho ảnh gia đình (không phí egress)
  - Backup/thay thế: **AWS S3** + **CloudFront CDN** (region Singapore)
  - Tuỳ chọn tuân thủ NĐ 13/2023: **Viettel IDC** / **FPT Cloud** (data trong lãnh thổ VN)
- **Sharp** (server-side) - Nén & resize ảnh thông minh trước khi lưu
  - Lưu 2 bản: thumbnail (hiển thị nhanh) + full quality (xem chi tiết)
- **Lifecycle policy** - Tự động chuyển ảnh > 1 năm sang cold storage (giảm 80% chi phí)

### Gói lưu trữ "Family Cloud"
| Gói | Dung lượng | Mục tiêu |
|-----|-----------|---------|
| Free | 1 GB / gia đình | Thu hút người dùng mới |
| Premium | 10–50 GB / gia đình | Doanh thu chính |
| Lưu trữ lâu dài | Ảnh cũ → Cold storage | Tối ưu chi phí vận hành |

### Real-time & Cache
- **Supabase Realtime** hoặc **Firebase Realtime Database** - Đồng bộ widget tức thì khi con cháu gửi ảnh/lời chúc mới
- **Redis (Upstash)** - Cache nội dung widget, tránh query DB liên tục, tiết kiệm pin

### Bảo mật & Tuân thủ
- **AES-256** - Mã hóa at-rest cho ảnh gia đình và chỉ số sức khỏe
- **TLS 1.3** - Mã hóa in-transit
- **Mã hóa tầng application** - Áp dụng thêm cho dữ liệu sức khỏe trước khi lưu DB
- **AWS KMS** hoặc **Cloudflare KV** - Quản lý khóa mã hóa
- Tuân thủ **Nghị định 13/2023/NĐ-CP** về bảo vệ dữ liệu cá nhân

### Kiến trúc lưu trữ tổng thể

```
Mobile App (React Native)
    │
    ├── Auth + DB ──────────→  MySQL (PlanetScale → AWS RDS)
    ├── Ảnh / Media ────────→  Cloudflare R2 + CDN
    ├── Widget real-time ───→  Supabase Realtime / Firebase
    └── Cache ──────────────→  Redis (Upstash)
```

### Lộ trình công nghệ theo giai đoạn
| Giai đoạn | Stack | Lý do |
|-----------|-------|-------|
| **MVP / Beta** (tháng 1–6) | PlanetScale + Cloudflare R2 + Supabase | Nhanh, rẻ, ít vận hành |
| **Post-launch** (sau tháng 6) | AWS RDS MySQL + S3 + ElastiCache Redis | Scale tốt, tuân thủ data residency |
