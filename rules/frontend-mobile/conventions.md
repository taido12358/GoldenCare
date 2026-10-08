# Frontend Mobile Conventions

### TypeScript
- Khai báo kiểu cho props bằng `interface`, không dùng `type` cho props.
- Không dùng `any` — dùng `unknown` rồi narrow.
- Export default cho component chính của file, named export cho helper.

### React Native
- Chỉ **functional component** — không class component.
- `StyleSheet.create({...})` đặt **ngoài** component.
- Không hardcode màu/font size trong StyleSheet — luôn lấy từ `src/theme/colors.ts` (xem [design-tokens.md](design-tokens.md)).
- Không dùng `AsyncStorage` trực tiếp — wrap qua `react-native-mmkv` (`src/store/storage.ts`) khi cần persist.
- Không dùng `console.log` trực tiếp — dùng `src/utils/logger.ts` (no-op ở production).

### Naming

| Loại | Quy ước | Ví dụ |
|---|---|---|
| Component file | PascalCase | `LoginScreen.tsx`, `Button.tsx` |
| Hook/store | camelCase + `use` prefix | `useAuthStore.ts`, `useElderMode.ts` |
| Service | camelCase + `Service` suffix | `authService.ts` |
| Util | camelCase | `lunarCalendar.ts` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_PHOTO_SIZE_MB` |

### Thư viện native — cẩn trọng

Không thêm thư viện UI native mới (linear-gradient, vector-icons, reanimated, svg…) trừ khi thật cần — mỗi thư viện native buộc `gradlew clean` + build lại app. Icon dùng emoji theo quy ước hiện có. Sau khi thêm thư viện native thật (ví dụ native module cảm biến), phải build lại: `cd android && gradlew clean && cd .. && npm run android`.
