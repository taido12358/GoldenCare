# CLAUDE.md — Golden Memories (GoldenCare)

Tài liệu này được đọc tự động bởi Claude Code mỗi khi làm việc trong project.

---

## 1. TỔNG QUAN DỰ ÁN

**Golden Memories** là ứng dụng FamilyTech kết nối gia đình nhiều thế hệ tại Việt Nam.

**Hai vai người dùng chính:**
- **Con cháu** (`role: grandchild`): người thiết lập, upload nội dung, chi trả — giao diện đầy đủ.
- **Ông bà** (`role: elder`): người dùng cuối 55+ — giao diện tối giản, chữ to, 1 chạm, không menu nhiều tầng.

**Bốn tính năng cốt lõi (theo thứ tự ưu tiên):**
1. Widget màn hình chính — điểm chạm hàng ngày, sản phẩm quan trọng nhất
2. Dòng thời gian kỷ niệm — upload ảnh, gom theo sự kiện
3. Lịch Âm thông minh — ngày giỗ, lễ truyền thống, nhắc nhở
4. Hệ thống lời chúc & sức khỏe — gửi lời chúc, theo dõi bước chân, uống thuốc

---

## 2. LỆNH THƯỜNG DÙNG

```bash
# Khởi động Metro bundler
npm start

# Chạy Android (cần máy ảo hoặc thiết bị thật đang kết nối)
npm run android

# Chạy iOS (chỉ macOS)
npm run ios

# Chạy tests
npm test

# iOS — cài lại CocoaPods sau khi thêm thư viện native
cd ios && pod install && cd ..

# Xoá cache Metro khi gặp lỗi lạ
npm start -- --reset-cache

# Kiểm tra TypeScript
npx tsc --noEmit
```

### Backend (thư mục `../server`)
```bash
cd ../server
npm install
cp .env.example .env      # sửa DB_USER / DB_PASSWORD cho khớp MySQL
npm run migrate           # tạo DB golden_memories + bảng
npm run seed              # nạp plans + mẫu lời chúc
npm run dev               # API chạy ở http://localhost:3000/v1
```
> Ở chế độ dev (`SMS_PROVIDER=console`), mã OTP **in ra terminal của server** thay vì gửi SMS.

### Xử lý lỗi port thường gặp
- `EADDRINUSE :::8081` — Metro bundler (port 8081) đã có tiến trình khác giữ, thường là phiên Metro cũ chưa tắt. Đây là xung đột port, **không phải lỗi code**.
  - Tắt tiến trình cũ (Windows): `netstat -ano | findstr :8081` rồi `taskkill /PID <PID> /F`
  - Hoặc chạy port khác: `npm start -- --port 8088` (build kèm `npm run android -- --port 8088`)
- `EADDRINUSE :::3000` — backend (`server/`) đã chạy sẵn ở một cửa sổ khác; tắt nó hoặc đổi `PORT` trong `server/.env`.
```

---

## 3. TECH STACK

### Hiện có (đã cài trong package.json)
| Thư viện | Phiên bản | Dùng cho |
|---|---|---|
| React Native | 0.76.5 | Framework đa nền tảng |
| React | 18.3.1 | UI |
| TypeScript | 5.0.4 | Type safety |
| React Navigation | 6.x | Điều hướng (Stack + Bottom Tabs) |
| Zustand | latest | State management |
| react-native-safe-area-context | latest | Xử lý notch/safe area |

### Cần cài thêm khi phát triển tính năng mới
| Thư viện | Dùng cho |
|---|---|
| `axios` | HTTP client gọi API |
| `react-native-image-picker` | Chọn ảnh từ thư viện / chụp mới |
| `react-native-image-resizer` | Nén ảnh client-side trước khi upload |
| `@notifee/react-native` | Push notification nâng cao |
| `react-native-health` (iOS) / `react-native-google-fit` (Android) | Đếm bước chân |
| `react-native-widget-extension` | Widget màn hình chính |
| `react-native-mmkv` | Lưu trữ local nhanh (thay AsyncStorage) |
| `dayjs` + plugin lunar | Tính toán Âm lịch |

### Backend (thư mục `../server` — ĐÃ DỰNG)
> Backend thật đã có tại `D:\GOLDENCARE\server` (Express + TypeScript + MySQL), khớp 1-1 với APISpec và các service phía app. Xem `server/README.md`.
- **Database:** MySQL (mysql2). Dev: local/Docker; production: AWS RDS ap-southeast-1.
- **Object Storage:** Cloudflare R2 (`STORAGE_PROVIDER=r2`) — dev dùng `local` (lưu `server/uploads`, serve `/static`).
- **SMS/OTP:** ESMS.vn / Twilio — dev dùng `console` (in OTP ra terminal).
- **Payment:** MoMo (`PAYMENT_PROVIDER=momo`) — dev dùng `mock` (tự xác nhận giao dịch).
- **Cron:** quét sự kiện sắp tới lúc 23:00, cập nhật `widget_state`.
- **Chưa nối:** Realtime (Supabase/Firebase), Cache (Redis), Push thật (FCM/APNs).

---

## 4. CẤU TRÚC THƯ MỤC

```
src/
├── screens/          # Mỗi file = 1 màn hình, đặt tên PascalCase + "Screen"
│   ├── auth/         # LoginScreen, OtpScreen, RoleSelectScreen
│   ├── family/       # FamilySetupScreen, InviteScreen, MemberScreen
│   ├── memory/       # TimelineScreen, MemoryDetailScreen, AddMemoryScreen
│   ├── calendar/     # CalendarScreen, AddEventScreen
│   ├── greeting/     # GreetingScreen, SendGreetingScreen, TemplatesScreen
│   ├── health/       # HealthScreen, MedicationScreen, StepsScreen
│   ├── widget/       # WidgetSetupScreen
│   └── profile/      # ProfileScreen, SettingsScreen, SubscriptionScreen
│
├── components/       # Component tái sử dụng, không chứa logic nghiệp vụ
│   ├── Button.tsx    # Đã có — 3 variants: primary / outline / ghost
│   ├── Card.tsx      # Đã có — wrapper có shadow
│   ├── ElderText.tsx # TODO: Text với font size tự động to hơn cho chế độ Ông bà
│   └── Avatar.tsx    # TODO: Ảnh đại diện thành viên
│
├── navigation/
│   └── AppNavigator.tsx  # RootStack → Auth/Main, MainTab (4 tabs)
│
├── store/            # Zustand stores — mỗi domain 1 file
│   ├── useAuthStore.ts   # Đã có: user, isAuthenticated, login, logout
│   ├── useFamilyStore.ts # TODO: family, members, inviteCode
│   ├── useMemoryStore.ts # TODO: memories, photos
│   └── useHealthStore.ts # TODO: steps, medications
│
├── services/         # Gọi API — mỗi domain 1 file
│   ├── api.ts        # TODO: axios instance với base URL + interceptor
│   ├── authService.ts
│   ├── familyService.ts
│   ├── memoryService.ts
│   └── healthService.ts
│
├── hooks/            # Custom hooks
│   └── useElderMode.ts  # TODO: trả về isElderMode, fontSize scale
│
├── utils/            # Hàm tiện ích thuần túy
│   └── lunarCalendar.ts # TODO: chuyển đổi Âm-Dương lịch
│
└── theme/
    ├── colors.ts     # Đã có — xem ComponentGuide.md để biết tên màu
    ├── typography.ts # TODO: fontSize scale (normal / large / x-large cho ông bà)
    └── spacing.ts    # TODO: padding/margin chuẩn
```

---

## 5. QUY ƯỚC CODE

### TypeScript
- Luôn khai báo kiểu cho props của component — dùng `interface`, không dùng `type` cho props.
- Không dùng `any`. Nếu không biết kiểu, dùng `unknown` rồi narrow down.
- Export default cho component chính của file, named export cho helpers.

### React Native
- Chỉ dùng **functional component** — không dùng class component.
- StyleSheet phải đặt ngoài component (`const styles = StyleSheet.create({...})`).
- Không hardcode màu sắc hay font size trong StyleSheet — luôn dùng từ `theme/colors.ts`.
- Không dùng `AsyncStorage` trực tiếp — wrap qua `react-native-mmkv` khi cần persist.

### Zustand
- Mỗi store một file, đặt tên `use[Domain]Store.ts`.
- Actions đặt trong store, không viết logic phức tạp trong component.
- Không dùng Redux hay Context API — project dùng Zustand nhất quán.

### Navigation
- Khai báo type đầy đủ cho param list (xem mẫu trong `AppNavigator.tsx`).
- Không navigate bằng string hardcode — dùng type-safe navigation.
- Truyền params tối thiểu qua navigation, data nặng lấy từ store.

### Naming
| Loại | Quy ước | Ví dụ |
|---|---|---|
| Component file | PascalCase | `LoginScreen.tsx`, `Button.tsx` |
| Hook | camelCase + `use` prefix | `useAuthStore.ts`, `useElderMode.ts` |
| Service | camelCase + `Service` suffix | `authService.ts` |
| Util | camelCase | `lunarCalendar.ts` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_PHOTO_SIZE_MB` |

---

## 6. NAVIGATION STRUCTURE (hiện tại)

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

**Khi mở rộng**, thêm screen vào đúng stack và khai báo type trong `RootStackParamList` / `MainTabParamList`.

---

## 7. LUẬT THIẾT KẾ UX CHO ÔNG BÀ

Đây là quy tắc **bắt buộc** — không được vi phạm khi code màn hình chế độ Ông bà:

1. **1 thao tác = 1 hành động** — không bao giờ cần 2 bước để hoàn thành việc quan trọng.
2. **Font size tối thiểu 18sp** trong chế độ Ông bà (normal mode: 14sp).
3. **Nút bấm tối thiểu 56×56dp** — đủ to cho ngón tay người già.
4. **Tương phản màu tối thiểu 4.5:1** theo WCAG AA.
5. **Không có menu nhiều tầng** — tối đa 2 cấp điều hướng.
6. **Luôn có nút Back rõ ràng** — không dựa vào gesture swipe.
7. **Thông báo dùng ngôn ngữ ấm áp** — không dùng từ kỹ thuật hay cảnh báo lạnh lùng.

---

## 8. BUSINESS RULES QUAN TRỌNG

### Âm lịch
- Lưu **cả hai**: `solar_date` (DATE) và `lunar_month` + `lunar_day` (TINYINT) + `is_leap_month` (BOOLEAN).
- Không chỉ lưu một loại — chuyển đổi Âm-Dương mỗi năm sẽ lệch nếu thiếu `is_leap_month`.
- Cron job chạy lúc **23:00 hàng đêm** để tính ngày Dương lịch tương ứng cho năm hiện tại và gửi nhắc.

### Nhóm gia đình
- 1 user có thể thuộc nhiều nhóm gia đình.
- `role` trong `family_members`: `admin` (con cháu khởi tạo), `member` (con cháu thường), `elder` (ông bà).
- Chỉ `admin` và `member` mới thấy giao diện đầy đủ. `elder` thấy giao diện tối giản.

### Lưu trữ ảnh
- Nén ảnh **trước khi upload**: thumbnail 200px (cho list/widget) + full 1080px (cho xem chi tiết).
- Giới hạn kích thước: Free = 1GB/gia đình, Premium = 10GB, Family+ = 50GB.
- Khi downgrade: ảnh cũ **không bị xóa**, chỉ khóa upload mới khi đầy.

### Widget
- Widget chỉ cập nhật khi nhận push notification từ server — không poll định kỳ (tốn pin).
- Sử dụng WorkManager (Android) / BGTaskScheduler (iOS) cho background refresh.

### Thanh toán
- Chỉ **Con cháu** mới thấy màn hình thanh toán — Ông bà không bao giờ thấy thông báo dung lượng hay gói cước.
- Khi hết hạn: downgrade về Free ngay, không có grace period.

---

## 9. TRẠNG THÁI HIỆN TẠI CỦA PROJECT

> Cập nhật: 2026-06-05 — Hoàn tất GĐ0 (đấu nối local) + GĐ1 (upload ảnh thật) + sửa nhiều lỗi UI/điều hướng + sửa luồng end-to-end + chuẩn bị xong hạ tầng GĐ2. **Hướng deploy đã chốt: mini PC tại nhà (Ubuntu Server) + Cloudflare Tunnel.** Code đã sẵn; chỉ còn việc cần hạ tầng/tài khoản của người dùng (MySQL dev để test local, và chạy deploy trên mini PC).

### Đã có
- [x] Cấu trúc project React Native 0.76 + TypeScript
- [x] **App đã wiring**: `App.tsx` render `GestureHandlerRootView` + `SafeAreaProvider` + `NavigationContainer` + `AppNavigator` (trước đây là màn hình placeholder rỗng)
- [x] **Navigation đầy đủ**: RootStack → Auth/Main + các stack lồng (Home, Timeline, Calendar, Health, Settings), type-safe — types dùng chung tại `src/navigation/types.ts`
- [x] **Auth store có persist** qua MMKV (`src/store/storage.ts`) + cờ `hasHydrated` — không mất phiên khi mở lại app
- [x] Zustand stores: `useAuthStore`, `useFamilyStore`, `useHealthStore`, `useWidgetStore`
- [x] **API service layer**: `apiClient` (axios + interceptor refresh token), đọc `BASE_URL`/timeout từ `src/config/env.ts` (react-native-config). Các service: auth, family, memory, calendar, greeting, health, subscription, widget, permission
- [x] **Đăng ký / OTP flow** (màn PhoneInput → OTPVerify → CompleteProfile → CreateFamily/JoinFamily)
- [x] Components dùng lại: Button, Card, Avatar, ElderText, EmptyState, ErrorState, GreetingCard, HealthStat, LoadingScreen, PermissionExplainer, ProgressBar
- [x] Theme tokens: `colors.ts` (có tint palette), `spacing.ts`, `typography.ts`
- [x] **Util Lịch Âm** `lunarCalendar.ts` (solar↔lunar, 1900–2100) + test trong `__tests__/`
- [x] **Logger wrapper** `src/utils/logger.ts` (no-op ở production) thay cho `console.log`
- [x] **ESLint + Prettier** config (`.eslintrc.js`, `.prettierrc.js`)
- [x] UI các tính năng: Timeline, Calendar, Greetings, Health (Steps/BMI/Water/Medication), Subscription, Settings, Chế độ Ông bà (Elder screens)
- [x] **Backend thật** tại `../server` (Express + TS + MySQL) — khớp toàn bộ APISpec; chạy ở `:3000/v1`. Đã tạo `GoldenCareApp/.env` trỏ `http://10.0.2.2:3000/v1` (Android emulator).
- [x] **Link native `react-native-config`** (dotenv.gradle trong `android/app/build.gradle`) — app đọc được `.env` khi build
- [x] **`server/.env` đã tạo** với `PUBLIC_BASE_URL=http://10.0.2.2:3000` (emulator tải/xem được ảnh local)
- [x] **Upload ảnh thật**: `src/services/photoService.ts` (image-picker + image-resizer, nén thumbnail 200px + full 1080px, upload 2 file qua presigned, lưu metadata). Dùng ở `CreateMemoryScreen` + `UploadPhotosScreen`
- [x] **Sửa lỗi UI + điều hướng (đầu session)**: (a) `GrandchildHomeScreen` đang gọi `fetch()` thẳng tới URL production chết → đổi sang `calendarService`/`subscriptionService` (qua apiClient có token); 4 nút Quick Action nay điều hướng đúng. (b) Đăng ký `TemplateBrowser` + `ComposeGreeting` vào HomeStack (trước import nhưng chưa khai báo). (c) Trang Kỷ niệm: dropdown chọn tháng thêm `ScrollView` (trước tràn, không cuộn được); nút **+ (FAB)** → `CreateMemory`; item → `MemoryDetail`; nút Huỷ/Back của Create/Upload đã nối `goBack`. (d) `Card.style` đổi `ViewStyle`→`StyleProp<ViewStyle>` (sửa hàng loạt lỗi type style array). (e) Nhiều screen chuyển từ inject props sang `useRoute`/`useNavigation` hooks.
- [x] **Hướng dẫn chạy dev** tại `D:\GOLDENCARE\SETUP-DEV.md` (MySQL → backend → app, kèm bảng lỗi thường gặp)
- [x] **Thư viện ảnh đã cài** trong `package.json`: `react-native-image-picker` + `@bam.tech/react-native-image-resizer`. Quyền Android (CAMERA, READ_MEDIA_IMAGES) đã thêm vào manifest; iOS plist đã có sẵn. **Cần build native lại** (`gradlew clean` + `npm run android`) sau khi pull.
- [x] **Sửa luồng end-to-end (quan trọng)**: (1) **Gỡ DEV BYPASS** ở `SplashScreen` — trước đây tự login user giả token giả, không có gia đình → mọi thao tác cần `familyId` im lặng thất bại. Nay chạy luồng đăng nhập thật. (2) `useFamilyStore` **đã persist MMKV** → `familyId` sống sót qua restart. (3) Thêm backend `GET /families` + helper `src/store/loadFamily.ts` (`loadMyFamily()`), gọi ở Splash + OTPVerify để khôi phục gia đình khi cài lại app/đổi máy. (4) `TimelineScreen` refetch khi focus (`useFocusEffect`) → kỷ niệm mới hiện ngay sau khi tạo. (5) `SettingsScreen` logout nay clear family store + reset về Auth.
- [x] **GĐ2 — Hạ tầng deploy**: `server/Dockerfile`, `docker-entrypoint.sh` (tự migrate), `.env.production.example`; server npm scripts `build`/`migrate:prod`/`seed:prod`; app release signingConfig (đọc `GOLDENCARE_RELEASE_*` từ gradle.properties) + `.env.production` + `envConfigFiles release=.env.production`. **Hai phương án deploy:**
  - **VPS có IP công khai** → `docker-compose.yml` (mysql+api+**caddy** HTTPS tự động) — hướng dẫn `D:\GOLDENCARE\DEPLOY.md`
  - **Mini PC tại nhà (ĐÃ CHỌN)** → `docker-compose.cloudflared.yml` (mysql+api+**cloudflared**, không mở cổng router, chạy cả khi CGNAT, HTTPS qua Cloudflare) — hướng dẫn `D:\GOLDENCARE\DEPLOY-MINIPC.md`. Người dùng có sẵn Dell mini PC (Ubuntu Server) + domain + tài khoản Cloudflare Tunnel.
  - Backend `GET /families` (list nhóm của tôi) — cần cho đa thiết bị.

### Chưa có / chưa hoàn chỉnh — cần xây dựng
- [x] **Schema + Seed DB**: file SQL và docker-compose đã có tại `db/` — xem `db/README.md`. Chạy `cd db && docker compose up -d` là xong.
- [ ] **Chạy deploy thật (GĐ2)**: trên mini PC tại nhà qua Cloudflare Tunnel — làm theo `DEPLOY-MINIPC.md` (cấu hình code đã xong; cần token tunnel + domain của người dùng)
- [ ] **Storage R2**: hiện mặc định local + volume bền (mini PC/VPS); chuyển R2 khi cần CDN/độ bền cao (chỉ đổi `.env`, không sửa code)
- [ ] Bật integration thật trên backend: R2 (`STORAGE_PROVIDER=r2`), SMS (esms/twilio), Payment (momo) — hiện ở chế độ dev (local/console/mock)
- [ ] Lịch Âm: cron nhắc nhở phía server (23:00) — **đã có ở `server/`**; còn thiếu gửi push thật, hiện mới cập nhật `widget_state`
- [ ] Widget màn hình chính (native module iOS/Android) — backend đã có endpoint widget, còn thiếu native module
- [ ] Theo dõi sức khỏe thật từ sensor (google-fit / HealthKit) — hiện là dữ liệu nhập tay
- [ ] Push notification (FCM/APNs + notifee) — backend đã lưu push token, chưa gửi push
- [ ] Thanh toán thật — backend có MoMo + webhook (đang ở `mock`); chưa nối ZaloPay/VNPay
- [ ] Test coverage rộng hơn (mới chỉ có `lunarCalendar`)

### TIẾP TỤC TỪ ĐÂU (cho session sau)

**Tài liệu nguồn:** `D:\GOLDENCARE\SETUP-DEV.md` (chạy dev), `D:\GOLDENCARE\DEPLOY-MINIPC.md` (deploy mini PC + Cloudflare Tunnel — hướng ĐÃ CHỌN), `D:\GOLDENCARE\DEPLOY.md` (deploy VPS + Caddy — dự phòng).

**Việc đang chờ NGƯỜI DÙNG (cần hạ tầng/tài khoản, không tự động được):**
1. **Test luồng local**: cài+chạy MySQL 8 (Docker hoặc Installer) theo SETUP-DEV.md mục 1 → `cd server && npm run migrate && npm run seed && npm run dev` → `cd GoldenCareApp/android && gradlew clean && cd .. && npm run android`. Kiểm chứng luồng mục 4 SETUP-DEV.md (OTP in ở terminal server).
2. **Deploy thật (GĐ2) — đã chốt: mini PC tại nhà + Cloudflare Tunnel**. Làm theo `DEPLOY-MINIPC.md`: tạo tunnel trên Cloudflare Zero Trust (public hostname → `http://api:3000`), điền `server/.env` (token + DB_PASSWORD + JWT_SECRET + PUBLIC_BASE_URL=https://<domain>), `docker compose -f docker-compose.cloudflared.yml --env-file .env up -d --build`, seed 1 lần, rồi build APK với `GoldenCareApp/.env.production` (`API_BASE_URL=https://<domain>/v1`). (Phương án VPS+Caddy ở `DEPLOY.md` để dự phòng.)

**Đầu việc kỹ thuật còn lại (ưu tiên giảm dần):** R2 storage (chỉ đổi `.env`), push notification thật (FCM/APNs + notifee — backend đã lưu token), widget native module, sức khỏe từ sensor, thanh toán thật, mở rộng test.

**Lưu ý khi tiếp tục:**
- Sau khi pull: `npm install` cả `server/` và `GoldenCareApp/`; app cần **build native lại** vì có thêm `react-native-config` + thư viện ảnh.
- Kiểm tra nhanh không vỡ: `cd GoldenCareApp && npx tsc --noEmit` và `cd server && npx tsc --noEmit` (cả hai hiện **0 lỗi**).
- Quy ước nối màn hình: dùng `useNavigation`/`useRoute` hooks, KHÔNG inject navigation/route qua props (xung đột type với React Navigation).

---

## 10. KHÔNG ĐƯỢC LÀM

- **Không dùng class component** — chỉ functional component.
- **Không hardcode màu** trong StyleSheet — luôn từ `theme/colors.ts`.
- **Không dùng `any`** trong TypeScript.
- **Không commit thẳng vào `main`** — tạo branch theo tính năng: `feat/timeline`, `feat/widget`...
- **Không xóa ảnh người dùng khi downgrade gói** — chỉ khóa upload mới.
- **Không hiển thị thông báo thanh toán/dung lượng cho Ông bà** — chỉ cho Con cháu.
- **Không dùng `console.log` trong production** — dùng logger wrapper.
- **Không lưu token/secret trong code** — luôn qua `.env`.
