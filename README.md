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

- **React Native 0.76** - Framework đa nền tảng
- **TypeScript** - Type safety
- **React Navigation 6** - Điều hướng (Stack + Bottom Tabs)
- **Zustand** - State management nhẹ
- **react-native-safe-area-context** - Xử lý notch/safe area
