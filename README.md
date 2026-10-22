# Golden Memories

Ứng dụng **FamilyTech** kết nối gia đình nhiều thế hệ tại Việt Nam: lưu giữ kỷ niệm, lịch Âm & ngày giỗ, lời chúc và theo dõi sức khỏe ông bà.

Hai vai người dùng:
- **Con cháu** (`grandchild`) — thiết lập, đăng nội dung, chi trả; giao diện đầy đủ.
- **Ông bà** (`elder`) — người dùng cuối 55+; giao diện tối giản, chữ to, 1 chạm.

---

## Cấu trúc monorepo

```
GoldenCare/
├── src/          # 📱 App di động  — React Native 0.76 + TypeScript
├── web/          # 🌐 Web app      — React 18 + Vite + Tailwind
├── server/       # ⚙️  Backend API — Express + TypeScript + MySQL
├── supertonic/   # 🔊 TTS server   — nhắc bằng giọng nói (Supertonic ONNX)
├── Rule/         # 📐 Quy tắc thiết kế & code (màu sắc, conventions, UX)
├── android/ ios/ # Native projects của app di động
└── CLAUDE.md     # Hướng dẫn chi tiết cho dự án
```

> **Quan trọng — nhận diện màu:** App di động và Web dùng chung nhận diện **"Ấm Gia Đình"** — cam đào (`#C2410C`) + vàng đồng (`#A66A00`) + sage (web), trên nền/khung vân gỗ thật (web). Mỗi bên giữ token file riêng, không copy hex/component thẳng giữa 2 module ([ADR-0005](docs/decisions/ADR-0005-unified-warm-brand-identity.md)). Chi tiết tại [`Rule/`](Rule/README.md).

---

## Yêu cầu môi trường

- **Node.js 20.x** (xem `.nvmrc`)
- App di động: JDK 17 + Android Studio/SDK (Android); Xcode 15+ + CocoaPods (iOS, chỉ macOS)
- Backend: **MySQL 8** (local/Docker)

---

## 1) 📱 App di động (`src/`)

React Native 0.76 + TypeScript + React Navigation 6 + Zustand + MMKV.

```bash
npm install
npm start                 # Metro bundler
npm run android           # chạy Android (cần emulator/thiết bị)
npm run ios               # chạy iOS (macOS)
npx tsc --noEmit          # kiểm tra type
```

Cấu trúc `src/`: `screens/` · `components/` · `navigation/` · `store/` (Zustand) · `services/` (axios) · `theme/` (colors/spacing/typography) · `utils/` (lunarCalendar…).

### Cấu hình môi trường của app (react-native-config)

Hai file ở **thư mục gốc** (không nằm trong `android/` — `android/app/build.gradle` đã trỏ sẵn):

| File | Dùng cho | `API_BASE_URL` hiện tại |
|---|---|---|
| `.env` | build **debug** (`npm run android`) | `https://api.taido.fun/v1` (server prod; muốn backend local: đổi về `http://localhost:3000/v1` + `adb reverse tcp:3000 tcp:3000`) |
| `.env.production` | build **release** | `https://api.goldenmemories.vn/v1` |

> Giá trị `.env` được "nướng" vào lúc **build native** — đổi file xong phải chạy lại `npm run android` (reload Metro không đủ; nếu vẫn dính cache: `cd android && .\gradlew clean`).

### Cách build app

**Chế độ 1 — Build dev (khi đang code, cần máy tính):**

```bash
npm run android            # build + cài bản debug lên emulator/máy cắm USB
```

Bản debug đọc `.env`, JS chạy qua **Metro** trên máy tính (`npm start`) — điện thoại phải cắm USB hoặc cùng mạng. Dùng để phát triển, không phải để đem đi cài.

**Chế độ 2 — Build APK release (cài độc lập, không cần Metro/máy tính):**

```powershell
cd android
.\gradlew assembleRelease
```

- File APK ra ở: `android\app\build\outputs\apk\release\app-release.apk`
- Đọc `.env.production` (trỏ `https://api.taido.fun/v1`) — cài máy nào cũng gọi thẳng server prod.
- JS đóng gói sẵn trong APK — chạy hoàn toàn độc lập.

Cài lên điện thoại — một trong hai cách:

```powershell
adb install android\app\build\outputs\apk\release\app-release.apk   # đang cắm USB
# hoặc: chép file .apk qua Zalo/Drive/USB rồi mở trên điện thoại để cài
```

**Ký APK (chỉ cần khi phát hành thật):** chưa cấu hình keystore release (`GOLDENCARE_RELEASE_*` trong `android/gradle.properties`) nên APK release đang **ký tạm bằng debug key** — cài dùng cá nhân/gia đình OK, cài đè lẫn nhau với bản debug được. Khi đưa lên Google Play mới cần tạo keystore riêng:

```powershell
keytool -genkeypair -v -keystore golden-release.keystore -alias goldencare -keyalg RSA -keysize 2048 -validity 10000
```

rồi thêm 4 dòng `GOLDENCARE_RELEASE_STORE_FILE / STORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD` vào `android\gradle.properties` (**không commit** keystore và mật khẩu lên git).

**Build lỗi/dính cache?** `cd android && .\gradlew clean` rồi build lại. Đổi `.env`/`.env.production` xong cũng phải build lại (giá trị được nướng vào lúc build native).

---

## 2) 🌐 Web app (`web/`)

React 18 + Vite + Tailwind CSS + React Router + Zustand.

```bash
cd web
npm install
npm run dev               # http://localhost:5173
npm run build             # tsc + vite build
npm run preview           # xem bản build
npm run lint
```

**Tính năng đã có:** đăng nhập 3 cách (SĐT+OTP · **email OTP/magic link** · **Google**), tạo/tham gia gia đình, trang chủ Con cháu/Ông bà, dòng thời gian kỷ niệm, **lịch Âm với 3 chế độ xem Tuần/Tháng/Năm + thống kê** (chi tiết bên dưới), **hộp thư lời chúc (đã nhận / đã gửi, gửi nhiều người + "Cả gia đình", xem trạng thái ông bà thả tim)**, sức khỏe (bước chân, nước, BMI/TDEE — tự tính tuổi từ ngày sinh lưu trong hồ sơ, thuốc), **đổi ảnh đại diện thật** (nén client + upload presigned, chỉnh ở trang Hồ sơ hoặc ngay trang BMI), gói cước & thanh toán, cài đặt, **bình luận + thả tim kỷ niệm**, **tìm kiếm toàn cục** (⌘K), **mô hình dòng họ 2 cấp** (Dòng họ → Gia đình nhỏ, phạm vi nội dung `family`/`group`), **xem sức khỏe cross-nhánh trong dòng họ**, **trang Hồ sơ thành viên**, thống kê dòng họ, **trang giới thiệu công khai** (`/`), dark mode (chỉ Con cháu).

Component dùng chung: `PageHeader` · `EmptyState` · `Card` · `Button` · `Input` · `Badge` · `Avatar` · `LazyImage` · `Modal` · `Spinner` · `Layout`.

**Giao diện:** nhận diện "Ấm Gia Đình" (cam đào + vàng đồng + sage) trên nền/khung vân gỗ (ảnh thật, xem `web/public/wood/`), tối ưu tốc độ tải ảnh (lazy-load, resize client trước khi upload, skeleton shimmer). Chi tiết token màu tại [`Rule/02-mau-sac-web.md`](Rule/02-mau-sac-web.md).

---

## 3) ⚙️ Backend API (`server/`)

Express + TypeScript + MySQL (mysql2). Khớp 1-1 với service phía app & web.

```bash
cd server
npm install
cp .env.example .env       # sửa DB_USER / DB_PASSWORD cho khớp MySQL
npm run migrate            # tạo DB + bảng
npm run seed               # nạp plans + mẫu lời chúc
npm run dev                # API tại http://localhost:3000/v1
npm run build && npm start # production
```

- **DB:** MySQL 8 (dev: local — Windows dùng Laragon được; prod: MySQL trên VPS).
- **Object storage:** Cloudflare R2 (`STORAGE_PROVIDER=r2`); dev/prod hiện dùng `local` (`server/uploads`, serve qua `/static`).
- **OTP:** Chủ yếu qua email (Brevo); dev dùng `console` → **OTP in ra terminal server**. SĐT/SMS còn trong code nhưng chưa có client SMS được cài đặt.
- **Đăng nhập** — 2 phương thức chính: **OTP qua email** (Brevo; `EMAIL_PROVIDER=brevo` hoặc `smtp`; dev: `console` → in mã ra terminal) · **Google OAuth** (`GOOGLE_CLIENT_ID`). SĐT+OTP còn trong code nhưng chưa kích hoạt. Email gửi từ **server**, app/web chỉ gọi API.
- **Payment:** PayOS (thanh toán nội địa VN); dev dùng `mock` (tự xác nhận). Xem [`docs/services/PAYMENT.md`](docs/services/PAYMENT.md).
- **TTS:** Supertonic qua HTTP (`TTS_PROVIDER=http`); dev/production mặc định `none` → chỉ hiện văn bản. Xem [`supertonic/`](supertonic/README.md).
- **Cron:** 23:00 cập nhật `widget_state`; **08:00 soạn câu nhắc giọng nói** mỗi gia đình.
- **Admin portal** — `https://adminexe.goldenmemories.vn`: tài khoản cố định riêng (không nằm trong bảng `users`), xác thực bằng `ADMIN_LOGIN_EMAIL` + `ADMIN_PASSWORD_HASH` + `ADMIN_JWT_SECRET` trong `.env`; xem thống kê + khoá/mở tài khoản.

> ⚠️ Sau khi pull, chạy lại `npm run migrate` để áp migration mới. Hiện có **001→052**: 001–028 (init→family groups) · 029–040 (family tree, AI, story, widget) · 041–052 (greeting cards, indexes, event reminders, batch greetings). Idempotent — chạy lại nhiều lần an toàn.

> 🌐 **Production đang LIVE:** `https://goldenmemories.vn` (web) · `https://api.goldenmemories.vn` (API) · `https://adminexe.goldenmemories.vn` (admin). Hạ tầng: **VPS Nhân Hòa** + **Cloudflare Tunnel** — Docker Compose (`docker-compose.cloudflared.yml`), autodeploy tự động kéo nhánh `autodeploy` mỗi 2 phút ([ADR-0006](docs/decisions/ADR-0006-deploy-vps-nhanhoa.md)). Trạng thái thật xem `server/STATUS.md` (thư mục cục bộ ngoài repo). Hướng dẫn deploy cũ ở [`taido/deploy/`](taido/deploy/) — **lỗi thời**, chỉ tham khảo phần Docker/`.env`. Lưu ý server: Node ≥17 ưu tiên IPv6 khi kết nối SMTP — đã ép `ipv4first` trong `server/src/index.ts`.

### Tính năng Lịch & Sự kiện (theo `Commad.md`)
1. **Sự kiện lặp lại** — ngày / tuần / tháng (kể cả "Chủ nhật đầu tiên mỗi tháng") / năm Dương / **năm Âm lịch**.
2. **Tự động thêm ngày lễ Việt Nam** — Tết, Rằm tháng Giêng, Giỗ Tổ, Vu Lan, Trung Thu (Âm) + 30/4, 1/5, 2/9, Noel, Tết Dương; sinh tự động mỗi năm, không cần nhập.
3. **Phân loại màu/icon** dùng chung cả gia đình (tự tạo).
4. **Widget "Sắp diễn ra"** — fallback lấy sự kiện gần nhất nếu không có gì trong N ngày.
5. **Tìm kiếm** sự kiện theo tên (vd "giỗ").
6. **Lịch chung gia đình** + cờ **riêng tư** (chỉ người tạo thấy).
7. **Việc cần làm** cho từng sự kiện + mẫu gợi ý sẵn theo loại (vd Giỗ → Mua hoa, Mua trái cây, Đặt gà, Mời họ hàng…).
8. **Nhắc bằng giọng nói** (Supertonic) — câu nhắc buổi sáng "Hôm nay là ngày giỗ ông."
9. **Danh sách người cần mời** cho mỗi sự kiện (cả gia đình thấy).

---

## 4) 🔊 TTS server (`supertonic/`)

Server tổng hợp **giọng nói tiếng Việt** cho tính năng nhắc (Commad.md #8). Tái sử dụng model ONNX + engine của repo Supertonic gốc (`../supertonic`) — **không sao chép** ~400MB.

```bash
cd supertonic
node server.mjs            # nghe http://127.0.0.1:7788 (nạp model ~10–30s)
```

Bật trong `server/.env` rồi khởi động lại backend:
```
TTS_PROVIDER=http
TTS_HTTP_URL=http://127.0.0.1:7788/v1/audio/speech
TTS_VOICE=M1               # M1–M5 (nam), F1–F5 (nữ)
TTS_LANG=vi
```
Khi bật, thẻ **"Lời nhắc hôm nay"** trên web/app có nút **▶ Nghe đọc**; backend lưu WAV vào `server/uploads` và phục vụ qua `/static`. Chi tiết: [`supertonic/README.md`](supertonic/README.md).

---

## 5) 📐 Quy tắc dự án (`Rule/`)

Đọc trước khi code UI/thêm tính năng:

| File | Nội dung |
|---|---|
| [`Rule/01-mau-sac-app.md`](Rule/01-mau-sac-app.md) | Token màu App (RN) — "Ấm Gia Đình": cam đào + vàng đồng |
| [`Rule/02-mau-sac-web.md`](Rule/02-mau-sac-web.md) | Token màu Web (Tailwind) — "Ấm Gia Đình": cam đào + vàng đồng + sage, vân gỗ |
| [`Rule/03-quy-tac-code.md`](Rule/03-quy-tac-code.md) | TypeScript, RN, Web, đặt tên, state, điều hướng |
| [`Rule/04-components-ui.md`](Rule/04-components-ui.md) | Component dùng chung & pattern UI |
| [`Rule/05-ux-ong-ba.md`](Rule/05-ux-ong-ba.md) | Luật UX bắt buộc cho chế độ Ông bà |

Nguyên tắc cốt lõi: **không hardcode màu** (luôn dùng token); **không thêm thư viện UI native mới** cho app; **không dùng `any`**; kiểm tra `tsc` trước khi xong (web chạy thêm `npm run build`).

---

## Stack công nghệ (tóm tắt)

| Tầng | Công nghệ |
|---|---|
| App di động | React Native 0.76, TypeScript, React Navigation 6, Zustand, MMKV |
| Web | React 18, Vite, Tailwind CSS, React Router, Zustand, date-fns |
| Backend | Node.js, Express, TypeScript, MySQL (mysql2) |
| TTS (giọng nói) | Supertonic (ONNX Runtime), server HTTP Node nội bộ |
| Lưu trữ ảnh | Cloudflare R2 (+ nén thumbnail 200px / full 1080px) |
| Bảo mật | JWT, TLS 1.3, AES-256 at-rest; tuân thủ NĐ 13/2023/NĐ-CP |

### Gói lưu trữ "Family Cloud"
| Gói | Dung lượng |
|---|---|
| Free | 1 GB / gia đình |
| Premium | 10 GB |
| Family+ | 50 GB |

> Khi downgrade: ảnh cũ **không bị xóa**, chỉ khóa upload mới khi đầy.

---

## Tài liệu liên quan
- [`CLAUDE.md`](CLAUDE.md) — hướng dẫn chi tiết, business rules, trạng thái dự án.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — quy trình đóng góp, branch naming, commit conventions.
- [`SECURITY.md`](SECURITY.md) — chính sách bảo mật, báo cáo lỗ hổng.
- [`taido/ChucNang.md`](taido/ChucNang.md) — danh sách chức năng đã code (cập nhật thường xuyên).
- [`taido/deploy/`](taido/deploy/) — hướng dẫn deploy cũ cho mini PC + Cloudflare Tunnel (PM2 & Docker) — lỗi thời một phần, hạ tầng hiện tại là VPS ([ADR-0006](docs/decisions/ADR-0006-deploy-vps-nhanhoa.md)).
- [`Commad.md`](Commad.md) — đặc tả 9 tính năng Lịch & Sự kiện.
- [`Rule/`](Rule/README.md) — quy tắc thiết kế & code.
- [`supertonic/README.md`](supertonic/README.md) — server TTS nhắc bằng giọng nói.
- [`docs/`](docs/) — kiến trúc, API, workflow, ADR và tài liệu đầy đủ.
- [`docs/project/ONBOARDING.md`](docs/project/ONBOARDING.md) — hướng dẫn setup môi trường dev từ đầu.
