# Build Guide - GoldenCare App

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
