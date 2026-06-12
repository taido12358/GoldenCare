# errfix.md — Báo cáo rà soát Golden Memories (GoldenCare App)

> Ngày rà soát: 2026-06-12
> Phạm vi: toàn bộ `src/` (frontend React Native). Backend `../server` không nằm trong repo này nên chỉ suy luận qua hợp đồng API.
> Trạng thái build: `npx tsc --noEmit` → **0 lỗi**. `npx jest` → **3/8 test FAIL** (xem mục A1).

---

## TÓM TẮT NHANH (theo mức độ)

| # | Vấn đề | Mức độ | File chính |
|---|--------|--------|-----------|
| A1 | Tính Âm lịch SAI (test fail, `lunarToSolar` trả năm 1627) | 🔴 Nghiêm trọng | `utils/lunarCalendar.ts` |
| A2 | Rất nhiều màn hình ĐÃ XÂY nhưng KHÔNG THỂ điều hướng tới | 🔴 Nghiêm trọng | nhiều |
| A3 | Menu màn hình "Cài đặt" hoàn toàn vô tác dụng | 🔴 Nghiêm trọng | `settings/SettingsScreen.tsx` |
| A4 | Luồng thanh toán đứt hoàn toàn (không thể mua gói) | 🔴 Nghiêm trọng | `subscription/*` |
| A5 | Sức khoẻ ông bà hiển thị SAI dữ liệu (lấy nhầm của con cháu) | 🔴 Nghiêm trọng | `healthService.ts`, Home/Health |
| B1 | Không có file `.env` / `.env.example` → app gọi URL production chết | 🟠 Cao | `config/env.ts` |
| B2 | `MemoryDetail`: xem ảnh full, thêm ảnh, nút Back đều chết | 🟠 Cao | `timeline/MemoryDetailScreen.tsx` |
| B3 | `CreateMemory`: không chọn được ngày sự kiện (luôn = hôm nay) | 🟠 Cao | `timeline/CreateMemoryScreen.tsx` |
| B4 | `Profile`: lưu tên không gọi API; đổi avatar rỗng | 🟠 Cao | `settings/ProfileScreen.tsx` |
| B5 | `SendHeart`: sai tên param (`goal` vs `stepGoal`) | 🟠 Cao | `greetings/SendHeartScreen.tsx` |
| C1 | Vi phạm quy ước: dùng prop `navigation`/`route` thay vì hook | 🟡 Trung bình | `AddEventScreen`, `SendHeartScreen` |
| C2 | Trạng thái uống thuốc luôn "pending", nút thuốc chết | 🟡 Trung bình | `health/*` |
| C3 | `useFocusEffect` reset `page` nhưng còn rủi ro phân trang | 🟡 Trung bình | `timeline/TimelineScreen.tsx` |
| C4 | Cài đặt cỡ chữ / bật thông báo của ông bà không lưu | 🟡 Trung bình | `settings/SettingsScreen.tsx` |
| C5 | Nhiều nút bấm trang trí không có hành động | 🟡 Trung bình | nhiều |
| D* | Cải thiện chất lượng / kỹ thuật | 🟢 Thấp | nhiều |

---

## 🔴 A — LỖI NGHIÊM TRỌNG

### A1. Tính Âm lịch SAI — test thực sự đang FAIL
**File:** `src/utils/lunarCalendar.ts`, `__tests__/lunarCalendar.test.ts`

CLAUDE.md ghi "Util Lịch Âm + test" như đã xong, nhưng chạy thật:
```
solarToLunar(2024,2,10) → tháng 12  (đúng phải là tháng 1 — Tết Giáp Thìn)
solarToLunar(2023,1,22) → tháng 10  (đúng phải là tháng 1 — Tết Quý Mão)
lunarToSolar(2024,1,1)  → year 1627 (!!)  (đúng phải ~10/02/2024)
```
→ 3/8 test fail. Đây là **tính năng cốt lõi #3 (Lịch Âm thông minh)**.

**Nguyên nhân:** Trộn hai hệ quy chiếu Julian Day không nhất quán:
- `solarToInt()` trả về số ngày *tương đối* (trừ đi `Date.UTC(2000,0,1)`), nhưng
- `getNewMoonDay()`, `getLunarMonth11()`, `getSunLongitude()`, `getSolarTerm()` lại dùng **JDN tuyệt đối** (mốc 2415020/2451545).
- `intToSolar()` cộng lại `+2451544` để bù — nhưng công thức nghịch đảo không khớp với `solarToInt`, dẫn tới năm 1627.

**Đề xuất (chọn 1):**
1. **Tốt nhất:** thay bằng thuật toán Hồ Ngọc Đức chuẩn (`jdFromDate`/`jdToDate` dùng JDN tuyệt đối nhất quán) — bản phổ biến, đã kiểm chứng. Giữ nguyên API export (`solarToLunar`, `lunarToSolar`, `formatLunarDate`...).
2. Hoặc chuẩn hoá toàn bộ về JDN tuyệt đối: `solarToInt` trả về JDN đầy đủ, sửa `intToSolar` cho khớp, các hàm new-moon dùng cùng mốc.
3. **Nhất quán với business rule:** vì BE đã lưu cả `solar_date` lẫn `lunar_*`, nên để **server là nguồn chân lý** chuyển đổi; client chỉ hiển thị. Nhưng vẫn phải sửa util này vì `AddEventScreen` và hiển thị lịch phụ thuộc nó.

> Lưu ý đi kèm: bổ sung test cho nhiều mốc Tết (2020–2030) và vài tháng nhuận (vd nhuận tháng 2 năm 2023 ÂL) để tránh tái phát.

---

### A2. Rất nhiều màn hình đã xây nhưng KHÔNG có đường điều hướng tới
Các màn này được khai báo trong navigator (tốn công build UI đầy đủ) nhưng **không nơi nào `navigate()` tới chúng** → người dùng không bao giờ thấy được:

| Màn hình | Đăng ký tại | Cách lẽ ra phải vào | Hiện trạng |
|---|---|---|---|
| `SendHeart` | HomeStack (cả elder & grandchild) | Từ Home khi ông bà đạt mục tiêu bước | **Không ai gọi** → tính năng "thả tim" chết |
| `UploadPhotos` | TimelineStack | Nút "+ Thêm ảnh" ở `MemoryDetail` | Handler rỗng (B2) |
| `PaymentMethod` | SettingsStack | Nút NÂNG CẤP ở `Plans` | `() => {}` (A4) |
| `PaymentResult` | SettingsStack | Sau khi thanh toán | Không ai gọi |
| `TransactionHistory` | SettingsStack | Menu Cài đặt | Menu chết (A3) |
| `Plans` | SettingsStack | Menu "Gói Family Cloud" | Menu chết (A3) |
| `MemberManagement` | SettingsStack | Menu "Quản lý thành viên" | Menu chết (A3) |
| `ElderSetup` / `MemberSetupList` | SettingsStack | Menu "Thiết lập cho Ông/Bà" | Menu chết (A3) + thiếu param `elderId/elderName` |
| `Profile` | SettingsStack | Menu "Hồ sơ cá nhân" | Menu chết (A3) |
| `PrivacyPolicy` | SettingsStack | Menu "Chính sách bảo mật" | Menu chết (A3) |
| `StepCounter`, `BMITDEE`, `WaterTracker`, `MedicationManager`, `MedicationLog` | HealthStack | Bấm vào thẻ ở `HealthDashboard` | Các thẻ có `onPress={() => {}}` (C2/C5) |
| `PhotoViewer` | RootStack | Bấm ảnh trong `MemoryDetail` | Handler rỗng (B2) |

**Đề xuất:** Đây là việc cần xử lý theo cụm (A3, A4, B2, C2 bên dưới giải quyết phần lớn). Nên lập checklist "mọi route đã đăng ký phải có ≥1 entry point" và kiểm tra lại trước khi đóng tính năng.

---

### A3. Menu "Cài đặt" hoàn toàn vô tác dụng
**File:** `src/screens/settings/SettingsScreen.tsx:73-75`
```ts
const handleNavigation = useCallback((screen: string) => {
  void screen;   // ❗ không làm gì cả
}, []);
```
Mọi mục menu (Hồ sơ, Quản lý thành viên, Thiết lập Ông/Bà, Gói Family Cloud, Thông báo, Bảo mật, Trợ giúp, Về app) đều gọi `handleNavigation` → **không mở được gì**.

Thêm nữa, một số `screen` trong menu **chưa đăng ký** route: `'Notifications'`, `'Help'`, `'About'` → kể cả khi nối hook cũng sẽ crash nếu navigate.

`ElderSetup` cần param `{elderId, elderName}` (xem `SettingsStackParamList`) nhưng menu không truyền → phải đi qua `MemberSetupList` trước.

**Đề xuất:**
```ts
const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
const handleNavigation = useCallback((screen: keyof SettingsStackParamList) => {
  navigation.navigate(screen as never);
}, [navigation]);
```
- Bỏ các mục chưa có màn (`Notifications/Help/About`) **hoặc** tạo màn placeholder + đăng ký route.
- Đổi mục "Thiết lập cho Ông/Bà" để trỏ tới `MemberSetupList` (danh sách) thay vì `ElderSetup` (cần param).
- Định kiểu `MenuItem.screen` là `keyof SettingsStackParamList` để compiler bắt lỗi tên route sai.

---

### A4. Luồng thanh toán đứt hoàn toàn
**Files:** `subscription/PlansScreen.tsx`, `subscription/PaymentMethodScreen.tsx`

1. `PlansScreen.tsx:60-79` — `handleUpgrade`/`handleDowngrade` chỉ hiện Alert rồi `onPress: () => {}` → **không bao giờ sang `PaymentMethod`**.
2. `PaymentMethodScreen.tsx:50-51` — `plan`/`price` **hardcode 'Premium' / 29000**, bỏ qua `route.params.plan` (kiểu đã khai báo `PaymentMethod: {plan: string}`). → Chọn gói nào cũng ra Premium.
3. `PaymentMethodScreen.tsx:64-74` — sau `checkout()` (trả về `payment_url`, `transaction_id`) chỉ hiện Alert "Đang chuyển..." rồi **không mở URL, không sang `PaymentResult`**. Cụt.

**Đề xuất:**
- `Plans`: `navigation.navigate('PaymentMethod', {plan: plan.id})` (chỉ với gói trả phí; gói free → `handleDowngrade` gọi API hạ cấp thật).
- `PaymentMethod`: đọc `route.params.plan`, tra giá/tên từ `subscriptionService.getPlans()` thay vì hardcode.
- Sau `checkout`: mở `payment_url` bằng `Linking.openURL` (MoMo/VNPay) rồi điều hướng `PaymentResult`; với provider `mock` (dev) thì coi như thành công và sang `PaymentResult` luôn.
- Tuân thủ business rule CLAUDE.md mục 8: chỉ Con cháu thấy thanh toán (đang OK vì SettingsStack không cho elder), không grace period khi hết hạn.

---

### A5. Sức khoẻ Ông Bà hiển thị SAI dữ liệu (lấy nhầm bản ghi của người đang đăng nhập)
**Files:** `services/healthService.ts:45`, `home/GrandchildHomeScreen.tsx:112-137`, `health/HealthDashboardScreen.tsx:64-67`

```ts
// healthService
getRecord: (date: string) => apiClient.get(`/health/records/${date}`)  // ❗ không có userId
```
- `GrandchildHomeScreen.fetchElderHealth()` lặp qua từng ông bà nhưng đều gọi `getRecord(today)` **không truyền userId** → mọi ông bà hiển thị **cùng một dữ liệu = bản ghi của chính con cháu** (hoặc rỗng).
- `HealthDashboardScreen.fetchData()` khi là con cháu lấy `targetId = selectedElderId` để gọi **thuốc**, nhưng `getRecord(today)` vẫn lấy bước chân/nước của **con cháu**, không phải của ông bà đang chọn → trộn dữ liệu hai người trên cùng màn.

**Đề xuất:**
- Thêm tham số userId: `getRecord: (date, userId?) => apiClient.get(\`/health/records/${date}\`, {params: {user_id: userId}})`. Cần backend hỗ trợ đọc bản ghi của thành viên khác trong cùng family (kiểm tra quyền: chỉ admin/member đọc của elder).
- Sửa cả hai màn truyền đúng `user_id` của ông bà.
- Nếu backend chưa hỗ trợ đọc chéo, đây là **đầu việc backend** cần ưu tiên — hiện tính năng "theo dõi sức khoẻ ông bà" (cốt lõi #4) đang sai về bản chất.

---

## 🟠 B — LỖI MỨC CAO

### B1. Thiếu `.env` và `.env.example` → app gọi URL production đã chết
**File:** `src/config/env.ts:14`
```ts
API_BASE_URL: Config.API_BASE_URL ?? 'https://api.goldenmemories.vn/v1',
```
- Repo **không có** `.env` lẫn `.env.example` (đã kiểm tra; `.gitignore` chặn `.env*`). Người mới clone build ra app trỏ thẳng `https://api.goldenmemories.vn/v1` (domain ví dụ, gần như không sống) → mọi request fail im lặng.
- CLAUDE.md nói `.env` phải trỏ `http://10.0.2.2:3000/v1` cho emulator.

**Đề xuất:** commit `.env.example` (an toàn, không secret) với:
```
APP_ENV=development
API_BASE_URL=http://10.0.2.2:3000/v1
API_TIMEOUT_MS=15000
```
và ghi rõ trong README/SETUP-DEV.md bước `cp .env.example .env`.

---

### B2. `MemoryDetailScreen` — 3 hành động chính đều chết
**File:** `src/screens/timeline/MemoryDetailScreen.tsx`
- `:88-90` `handlePhotoTap` — thân rỗng (chỉ comment) → **bấm ảnh không mở** `PhotoViewer`. Ảnh không xem full được.
- `:92-94` `handleAddPhotos` — thân rỗng → nút "+ Thêm ảnh" chết, `UploadPhotos` không vào được.
- `:123-128` nút Back **không có `onPress`** (thiếu `goBack`). Vi phạm UX rule "Luôn có nút Back rõ ràng" (CLAUDE.md mục 7).

**Đề xuất:**
```ts
const navigation = useNavigation<NativeStackNavigationProp<TimelineStackParamList>>();
const handlePhotoTap = (i: number) =>
  navigation.navigate('PhotoViewer', {
    photos: photos.map(p => ({id: p.id, uri: p.original_url, uploadedByName: p.uploaded_by?.name, takenAt: p.taken_at ?? undefined})),
    initialIndex: i,
  });
const handleAddPhotos = () =>
  navigation.navigate('UploadPhotos', {memoryId, memoryTitle: memory.title});
// nút back: onPress={() => navigation.goBack()}
```
(Lưu ý `PhotoViewer` nằm ở RootStack — cần navigation prop kiểu composite hoặc `navigation.getParent()`.)

---

### B3. `CreateMemoryScreen` — không chọn được ngày sự kiện
**File:** `src/screens/timeline/CreateMemoryScreen.tsx:88-91`
```ts
const handleDateChange = () => {
  // In production, this would show a DatePicker
  setShowDatePicker(!showDatePicker);  // ❗ chỉ lật boolean, không có picker
};
```
`eventDate` luôn = `new Date()` (hôm nay). Kỷ niệm trong quá khứ (sinh nhật, giỗ) không nhập đúng ngày được → Timeline phân nhóm theo tháng sẽ sai.

**Đề xuất:** dùng `@react-native-community/datetimepicker` (hoặc bộ ◀ ▶ như `AddEventScreen` đang làm tạm). Cùng vấn đề: `AddEventScreen` chỉ cho chỉnh ±1 ngày bằng mũi tên → nhập ngày cách xa (giỗ nhiều năm trước) rất cực; nên thêm chọn năm/tháng.

---

### B4. `ProfileScreen` — lưu hồ sơ không gọi API, đổi avatar rỗng
**File:** `src/screens/settings/ProfileScreen.tsx`
- `:43-60` `handleSave` chỉ `useAuthStore.getState().setUser({name})` (cập nhật local), **không gọi** `authService.updateProfile` → đổi tên không lên server, mất khi cài lại app/đổi máy.
- `:37-38` nút "Chụp ảnh"/"Thư viện" có `onPress: () => {}` → **không đổi avatar được** dù `photoService` đã có sẵn pipeline upload.

**Đề xuất:** gọi `authService.updateProfile({name, role, font_size})` rồi mới `setUser`; nối đổi avatar qua `pickFromLibrary/takePhoto` + presigned upload + lưu `avatar_url`.

---

### B5. `SendHeartScreen` — sai tên param, mục tiêu bước luôn = 3000
**Files:** `navigation/AppNavigator.tsx:100` vs `greetings/SendHeartScreen.tsx:48-58, 224`

Khai báo route: `SendHeart: {elderId; elderName; steps: number; goal: number}`
Màn hình lại đọc: `{steps, stepGoal, goalType}` (`:224`).
→ `goal` truyền vào bị bỏ; `stepGoal` luôn `undefined` → default `3000`. Phần trăm hoàn thành hiển thị sai.

**Đề xuất:** thống nhất tên (đổi route thành `stepGoal` và bổ sung `goalType?`, hoặc đổi màn đọc `goal`). Khi đã nối A2 (có nơi điều hướng tới `SendHeart`) thì truyền đúng.

---

## 🟡 C — MỨC TRUNG BÌNH

### C1. Vi phạm quy ước: dùng prop `navigation`/`route` thay vì hook
**Files:** `calendar/AddEventScreen.tsx:36-40`, `greetings/SendHeartScreen.tsx:47-58`

CLAUDE.md mục 9 ghi rõ: "dùng `useNavigation`/`useRoute` hooks, KHÔNG inject navigation/route qua props". Hai màn này tự định nghĩa interface props lỏng lẻo (`navigate: (screen: string, params?) => void`) — biên dịch lọt vì kiểu lỏng, nhưng **mất type-safety** và đi ngược convention. `AddEventScreen` chạy được do React Navigation tự truyền prop, nhưng dễ vỡ.

**Đề xuất:** chuyển sang `useNavigation`/`useRoute` với kiểu từ `*StackParamList` như các màn khác.

### C2. Trạng thái uống thuốc luôn "pending"; nút thuốc không hoạt động
**File:** `health/HealthDashboardScreen.tsx:76-86, 216-225`
- Ghép thuốc từ `reminder_times` và **hardcode `status: 'pending'`** — không gọi `healthService.getMedicationLogs()` nên không biết đã uống/bỏ.
- Thẻ ông bà hardcode "thuốc huyết áp" bất kể thuốc thật là gì (`:213`).
- Nút "✅ Đã uống" / "⏰ Nhắc lại" không có `onPress` → không gọi `updateMedicationLog`.
- Các thẻ bước chân/BMI/nước `onPress={() => {}}` (`:160,173,193`) → không mở màn chi tiết (StepCounter/BMITDEE/WaterTracker).

**Đề xuất:** lấy log thật, map status; nối nút `updateMedicationLog(logId, 'taken'|'skipped')`; nối onPress các thẻ tới màn tương ứng; bỏ chuỗi "huyết áp" cứng.

### C3. `TimelineScreen` — rủi ro phân trang khi đổi tháng/refresh
**File:** `timeline/TimelineScreen.tsx:140-147, 95-98`
- `onLoadMore` dùng `page` từ closure; khi đổi `selectedMonth`/refresh, `page` state được set 1 nhưng `loadedSoFar = pageNum*20` so với `total` chỉ đúng khi page size cố định — chấp nhận được, nhưng `append` và non-append tính `loadedSoFar` giống hệt nhau (`:95-97` thừa nhánh if/else).
- `useFocusEffect` (`:120-131`) refetch trang 1 mỗi lần focus lại (trừ lần đầu) là tốt, nhưng nếu user đang ở trang 3 rồi quay lại sẽ tụt về trang 1 (mất scroll). Chấp nhận được nhưng nên lưu ý.

**Đề xuất:** đơn giản hoá `loadedSoFar = pageNum * limit`; cân nhắc chỉ refetch on-focus khi thực sự có thay đổi (vd cờ "vừa tạo kỷ niệm").

### C4. Cỡ chữ & thông báo của ông bà không được lưu
**File:** `settings/SettingsScreen.tsx:66-69, 127-177`
- `fontSizeSelected` và `notificationEnabled` chỉ là state cục bộ — chọn xong **không** `setUser`/`updateProfile`, không lưu MMKV → mở lại mất. Trong khi `font_size` ảnh hưởng trực tiếp UX ông bà (rule mục 7).

**Đề xuất:** khi đổi cỡ chữ → `authService.updateProfile({font_size})` + `setUser({font_size})`; bật/tắt thông báo → lưu cờ + xin/huỷ quyền `POST_NOTIFICATIONS`.

### C5. Nhiều nút "trang trí" không có hành động
- `GrandchildHomeScreen`: avatar header (`:191`), thumbnail kỷ niệm (`:284`, không mở detail), nút "Nâng cấp gói" (`:302`, không sang Plans).
- `TimelineScreen`: nút 🔍 tìm kiếm (`:263-268`) không làm gì.
- `UpcomingEventsScreen:129`, các thẻ Health (C2).

**Đề xuất:** nối hành động hoặc ẩn nút cho tới khi có tính năng (tránh "nút chết" gây mất niềm tin, nhất là với ông bà).

---

## 🟢 D — CẢI THIỆN CHẤT LƯỢNG / KỸ THUẬT

- **D1. Nuốt lỗi im lặng:** nhiều `catch {}` rỗng (`GrandchildHomeScreen:102,150`, `loadFamily.ts:29`, `FamilyWidget:75`). Khó debug khi BE lỗi. Nên `logger.warn` tối thiểu (đã có `utils/logger.ts`).
- **D2. `FamilyWidget`/`ElderHomeScreen` phụ thuộc `useWidgetStore` trong deps của `useCallback`/`useEffect`** (`ElderHomeScreen:84,88`). Vì store object đổi tham chiếu mỗi render, dễ gây fetch lặp. Nên `useWidgetStore(s => s.setWidgetData)` chọn lọc thay vì lấy cả store.
- **D3. `useWidgetStore` không persist** (không có MMKV). Widget cho ông bà nên hiển thị nội dung cũ ngay khi mở (offline-first). Cân nhắc persist như auth/family store.
- **D4. `apiClient` refresh token:** khi nhiều request 401 đồng thời sẽ refresh nhiều lần song song (không có hàng đợi). Nên gom vào 1 promise refresh dùng chung. Ngoài ra `refresh` không cập nhật refresh_token mới (chỉ access) — nếu BE xoay vòng refresh token sẽ hỏng.
- **D5. `photoService.putToStorage`** dùng `fetch(fileUri).then(r => r.blob())` rồi PUT blob — trên Android RN, blob từ `file://` đôi khi rỗng. Nên cân nhắc `react-native-blob-util`/`FormData` hoặc kiểm thử kỹ trên thiết bị thật.
- **D6. `assetToPicked` id dùng `Date.now()+index+fileName`** có thể trùng khi chọn nhanh nhiều ảnh cùng tên. Dùng UUID nhẹ hoặc cộng thêm `Math.random`.
- **D7. Tên biến gây hiểu nhầm:** `PlansScreen.FAKE_PLANS` (`:98`) thực chất là "plans có fallback" — đổi tên `displayPlans` để khỏi tưởng dữ liệu giả.
- **D8. `OTPVerifyScreen` DEV bypass vô nghĩa:** `:162` `const effectiveOtp = __DEV__ && otpCode === DEV_OTP ? DEV_OTP : otpCode;` luôn = `otpCode`. Dead code, nên bỏ.
- **D9. `OTPVerifyScreen` interface params** khai báo `expiresInSeconds: number` (bắt buộc) nhưng route type là optional (`expiresInSeconds?`). Lệch nhẹ.
- **D10. A11y/UX ông bà:** một số nút ở chế độ elder dưới 56×56dp (rule mục 7), và nhiều `Text` lồng emoji không có `accessibilityLabel`. Nên rà theo checklist mục 7 CLAUDE.md.
- **D11. Test coverage:** chỉ có `lunarCalendar` (đang fail). Sau khi sửa A1, thêm test cho `photoService` (nén), reducers store, và 1-2 smoke test render màn chính.
- **D12. `widgetService.getWidgetData(userId)`** gọi bằng `user.id` nhưng widget là dữ liệu theo *ông bà*; với con cháu nhiều ông bà thì khái niệm "widget của tôi" cần làm rõ (BE trả gì cho con cháu?).

---

## THỨ TỰ XỬ LÝ ĐỀ XUẤT

1. **A1** (Âm lịch) — tính năng cốt lõi, có test bắt lỗi ngay.
2. **A3 + A2** (nối điều hướng menu Cài đặt & các route mồ côi) — mở khoá ~10 màn đã build sẵn, hiệu quả/công sức cao.
3. **A4** (thanh toán) + **B2** (memory detail) + **B3/B4** — hoàn thiện các luồng người dùng chính.
4. **A5 + C2** (sức khoẻ đúng người) — cần phối hợp backend; xác minh hợp đồng API trước.
5. **B1** (.env.example) — nhỏ nhưng chặn người mới chạy được app.
6. **C/D** — dọn dần.

> Ghi chú: tất cả vấn đề trên là phía **app**. Phần A5 và một số chỗ (đọc health record chéo, payment redirect) cần kiểm chứng/điều chỉnh **backend `../server`** — không nằm trong repo này nên cần xác nhận hợp đồng API thực tế trước khi sửa client.
