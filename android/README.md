# android/

React Native Android native project.

## Yêu cầu

- Android Studio Ladybug (2024.2.1+)
- JDK 17
- Android SDK 34
- NDK (nếu cần build native modules)

## Chạy trên Android

```bash
# Từ thư mục gốc
cd src
npm run android

# Hoặc debug mode
npx react-native run-android
```

## Build APK / AAB

```bash
cd android
./gradlew assembleRelease    # APK
./gradlew bundleRelease      # AAB (cho Play Store)
```

## Keystore

Keystore file không được commit vào repo. Đặt tại:
`android/app/golden-memories.keystore` (local only)

Thông tin keystore → xem `server/` local folder.

## Troubleshooting

- `./gradlew clean` nếu build cũ gây lỗi
- Clear Metro cache: `npx react-native start --reset-cache`
- Xem log: `adb logcat *:S ReactNative:V ReactNativeJS:V`
