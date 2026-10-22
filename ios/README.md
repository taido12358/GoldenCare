# ios/

React Native iOS native project.

## Yêu cầu

- macOS (bắt buộc để build iOS)
- Xcode 15+
- CocoaPods
- iOS 15+ deployment target

## Setup

```bash
cd ios
pod install
```

## Chạy trên iOS

```bash
# Từ thư mục gốc
cd src
npm run ios

# Specify simulator
npx react-native run-ios --simulator="iPhone 15 Pro"
```

## Build cho App Store

1. Mở `ios/GoldenMemories.xcworkspace` trong Xcode
2. Chọn scheme `GoldenMemories`
3. Product → Archive
4. Distribute App

## Certificates & Provisioning

Certificates không được commit vào repo.
Quản lý qua Apple Developer Portal và Xcode automatically sign.

## Troubleshooting

- `pod install --repo-update` nếu pod lỗi
- Clean build folder: Cmd+Shift+K trong Xcode
- Reset simulator: Device → Erase All Content
