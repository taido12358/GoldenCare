# Golden Memories — GoldenCare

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

> **Quan trọng — hai nhận diện màu tách biệt:** App di động dùng tông **xanh dương** (`#2563EB`), Web dùng tông **"Ấm Gia Đình"** — cam đào (`#C2410C`) + vàng đồng (`#A66A00`) + sage, trên nền/khung vân gỗ thật. Không trộn lẫn. Chi tiết tại [`Rule/`](Rule/README.md).

---

## Yêu cầu môi trường

- **Node.js >= 18**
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

**Tính năng đã có:** đăng nhập OTP, tạo/tham gia gia đình, trang chủ Con cháu/Ông bà, dòng thời gian kỷ niệm, **lịch Âm với 3 chế độ xem Tuần/Tháng/Năm + thống kê** (chi tiết bên dưới), **hộp thư lời chúc (đã nhận / đã gửi, gửi nhiều người + "Cả gia đình", xem trạng thái ông bà thả tim)**, sức khỏe (bước chân, nước, BMI/TDEE — tự tính tuổi từ ngày sinh lưu trong hồ sơ, thuốc), **đổi ảnh đại diện thật** (nén client + upload presigned, chỉnh ở trang Hồ sơ hoặc ngay trang BMI), gói cước & thanh toán, cài đặt.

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

- **DB:** MySQL (dev local/Docker, prod AWS RDS ap-southeast-1).
- **Object storage:** Cloudflare R2 (`STORAGE_PROVIDER=r2`); dev dùng `local` (`server/uploads`).
- **SMS/OTP:** ESMS.vn / Twilio; dev dùng `console` → **OTP in ra terminal server**.
- **Payment:** MoMo; dev dùng `mock` (tự xác nhận).
- **TTS:** Supertonic qua HTTP (`TTS_PROVIDER=http`); dev mặc định `none` → chỉ hiện văn bản. Xem [`supertonic/`](supertonic/README.md).
- **Cron:** 23:00 cập nhật `widget_state`; **08:00 soạn câu nhắc giọng nói** mỗi gia đình.

> ⚠️ Sau khi pull, chạy lại `npm run migrate` để áp các migration mới: **002** (sự kiện lặp, phân loại, việc cần làm, người mời, nhắc giọng nói) và **003** (thêm `birth_date` vào `users` — tự tính tuổi cho BMI/TDEE). Migration idempotent — chạy lại nhiều lần an toàn.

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
| [`Rule/01-mau-sac-app.md`](Rule/01-mau-sac-app.md) | Token màu App (RN) — tông xanh |
| [`Rule/02-mau-sac-web.md`](Rule/02-mau-sac-web.md) | Token màu Web (Tailwind) — tông teal/gold |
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
- [`Commad.md`](Commad.md) — đặc tả 9 tính năng Lịch & Sự kiện.
- [`Rule/`](Rule/README.md) — quy tắc thiết kế & code.
- [`supertonic/README.md`](supertonic/README.md) — server TTS nhắc bằng giọng nói.
- `server/README.md` — chi tiết backend (nếu có).
