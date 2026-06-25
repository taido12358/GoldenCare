# 02 — Quy tắc code

## TypeScript (cả app & web)

- **Không dùng `any`.** Không biết kiểu → `unknown` rồi narrow.
- Props của component khai báo bằng `interface` (app); web có thể `interface` hoặc `type` mở rộng HTML attrs.
- Export **default** cho component chính của file; **named export** cho helper.
- Không để lỗi `tsc`. Trước khi xong: `npx tsc --noEmit` (web: `npm run build` chạy luôn `tsc`).
- Web `noUnusedLocals: false` nhưng **vẫn nên xoá import/biến thừa** để code sạch.

## React Native (app — `src/`)

- Chỉ **functional component** + hooks. Không class component.
- `StyleSheet.create({...})` đặt **ngoài** component (cuối file).
- **Không hardcode màu/`fontSize`** trong StyleSheet → lấy từ `theme/` (`Colors`, `Spacing`, `Radius`, `Elevation`, `getTypography`).
- Bo góc dùng `Radius` (`src/theme/spacing.ts`), bóng dùng preset `Elevation` — không tự viết `shadow*` rời rạc.
- Lưu trữ local qua `react-native-mmkv` (wrap trong `src/store/storage.ts`), **không** `AsyncStorage` trực tiếp.
- **Không thêm thư viện UI native mới** (gradient/icon/svg/reanimated) — buộc build native lại. Icon = emoji.
- Log qua `src/utils/logger.ts`, **không** `console.log` trong code chạy thật.

## Web (React + Tailwind — `web/src/`)

- Chỉ functional component + hooks.
- **Style bằng class Tailwind**, không CSS rời (trừ `@layer` trong `src/styles/index.css`).
- Màu/bóng/bo góc/animation lấy từ `tailwind.config.ts`. Class tiện ích chung: `.page-container`, `.section-title`, `.eyebrow`, `.glass-card`, `.hover-lift`, `.text-gradient-primary`, `.skeleton`.
- **Animation chỉ dùng key đã định nghĩa** trong config: `fade-in`, `slide-up`, `slide-right`, `scale-in`, `shake`, `float-slow`, `pulse-subtle` (+ Tailwind built-in `pulse`, `spin`). Cần animation mới → thêm vào `keyframes` + `animation` rồi mới dùng.
- Mọi page bọc trong `Layout` (trừ trang auth & `PaymentResult` đứng độc lập).

## State management (cả 2)

- **Zustand**, mỗi domain 1 store: `use[Domain]Store.ts`. Không Redux, không Context API cho state nghiệp vụ.
- Logic đặt trong **action của store**, không nhồi vào component.
- App: store cần bền vững persist qua MMKV (xem `useAuthStore`, `useFamilyStore`).

## Điều hướng

- **App:** React Navigation, khai báo đầy đủ type param list (`src/navigation/types.ts` / `AppNavigator.tsx`). Dùng hook `useNavigation`/`useRoute`, **không** inject navigation/route qua props (xung đột type). Không navigate bằng string hardcode rời.
- **Web:** React Router. Back/điều hướng dùng `useNavigate`. Trang con nên dùng `PageHeader backTo="/route"` thay vì tự viết nút back.

## Đặt tên

| Loại | Quy ước | Ví dụ |
|---|---|---|
| Component file | PascalCase | `LoginScreen.tsx`, `PageHeader.tsx` |
| Màn hình app | … + `Screen` | `TimelineScreen.tsx` |
| Trang web | … + `Page` | `TimelinePage.tsx` |
| Hook | camelCase + `use` | `useAuthStore.ts`, `useElderMode.ts` |
| Service | camelCase + `Service` | `authService.ts` |
| Util | camelCase | `lunarCalendar.ts` |
| Hằng số | SCREAMING_SNAKE_CASE | `MAX_PHOTO_SIZE_MB` |

## Git

- **Không commit thẳng `master`/`main`.** Tạo nhánh theo tính năng: `feat/timeline`, `fix/otp`…
- Không lưu token/secret trong code — qua `.env`.
