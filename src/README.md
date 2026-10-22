# src/ — React Native Mobile App

Ứng dụng di động Golden Memories cho iOS và Android.

## Tech stack

- React Native 0.76
- TypeScript
- React Navigation 6
- Zustand (state management)
- React Query (server state)
- NativeWind (Tailwind cho RN)

## Cấu trúc

```
src/
├── components/   Shared components
├── screens/      Màn hình (tương đương pages trong web)
├── navigation/   Stack, Tab navigators
├── services/     API calls (dùng chung endpoint với web)
├── store/        Zustand stores
├── hooks/        Custom hooks
├── utils/        Utility functions
└── assets/       Ảnh, fonts, icons
```

## Chạy dev

```bash
cd src
npm install
npm start          # Metro bundler
npm run android    # Android emulator
npm run ios        # iOS simulator (macOS only)
```

## Phân biệt với web/

- `src/` = React Native (mobile, .tsx với RN components)
- `web/` = React Web (browser, HTML/CSS)
- Hai codebase riêng biệt, **không share component**
- Share logic qua `server/` API chung
