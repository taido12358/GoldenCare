# Navigation Rules (React Navigation, App di động)

- Khai báo type đầy đủ cho param list — xem mẫu trong `src/navigation/AppNavigator.tsx` (types dùng chung tại `src/navigation/types.ts`).
- Không navigate bằng string hardcode — dùng type-safe navigation.
- Truyền params tối thiểu qua navigation, data nặng lấy từ store, không nhét cả object lớn vào params.
- Dùng `useNavigation`/`useRoute` hooks trong screen — **không** inject `navigation`/`route` qua props (xung đột type với React Navigation).

## Cấu trúc hiện tại (cập nhật khi thêm stack mới)

```
RootStack
├── Auth (khi chưa đăng nhập)
│   └── Login
└── Main (khi đã đăng nhập)
    └── MainTab (Bottom Tabs)
        ├── Home
        ├── Appointment
        ├── Medication
        └── Profile
```

Cấu trúc chi tiết hơn (Timeline/Calendar/Health/Settings stack lồng) đã mở rộng so với sơ đồ tối giản trên — xem trực tiếp `src/navigation/AppNavigator.tsx` làm nguồn thật (sơ đồ ở đây chỉ minh hoạ khung gốc, tránh phải đồng bộ tay mỗi lần thêm màn hình).
