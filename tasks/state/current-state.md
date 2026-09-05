# Current State

## Project Phase

→ chi tiết: [current-phase.md](current-phase.md). Tóm tắt: FEATURE_DEVELOPMENT (sau GĐ0 kết nối local + GĐ1 upload ảnh thật + GĐ2 hạ tầng deploy cấu hình xong).

## Architecture

Monorepo 4 module (app di động, web, backend, TTS), monolith REST — đã định hình, ổn định. Xem [`../../docs/architecture/overview.md`](../../docs/architecture/overview.md).

## Implemented (VERIFIED — có test/chạy thật)

- Auth (SĐT+OTP, Google Sign-In, OTP qua email), navigation đầy đủ, Zustand stores + persist MMKV.
- Upload ảnh thật (nén 2 cỡ, presigned upload) cho `src/` và `web/`.
- Timeline, Calendar (Âm lịch), Greetings, Health (Steps/BMI/Water/Medication nhập tay), Subscription, Settings, chế độ Ông bà.
- Backend đầy đủ route khớp SRS, chạy `:3000/v1`, migration tới `014_memory_comments.sql`.
- Web redesign "Ấm Gia Đình" hoàn chỉnh (LazyImage, resize ảnh client-side, avatar đổi được, birth_date tự tính tuổi).
- OCR đơn thuốc trên máy (ML Kit, không cần Google Vision API — đã gỡ dependency đó).
- Hạ tầng deploy mini PC + Cloudflare Tunnel: cấu hình code xong (Dockerfile, compose, PM2 docs).

## Implemented — chưa verified thật (IMPLEMENTED)

- **Toast/Snackbar dùng chung 2 nền tảng** (Giai đoạn A, mục 1 của [`ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md)): thay `Alert.alert`/`alert()` cho thông báo không cần xác nhận, giữ nguyên cho dialog xác nhận/action-sheet. Chi tiết: [`../backlog/TASK-002.md`](../backlog/TASK-002.md). `tsc`/`eslint`/`build` sạch, **chưa chạy thử thật trên thiết bị/trình duyệt**.
- **Token `motion.ts` (app) + dark token chuẩn bị (web)** (Giai đoạn A, mục 3): chi tiết [`../backlog/TASK-003.md`](../backlog/TASK-003.md). Không đổi giao diện hiện tại — dark mode web chưa bật ở trang nào. `tsc`/`eslint`/`build` sạch.
- **"Ngày này năm xưa"** (Giai đoạn B, mục 4): endpoint mới `GET /families/:fid/memories/on-this-day` + card ở Home/Timeline (chỉ Con cháu). Chi tiết: [`../backlog/TASK-004.md`](../backlog/TASK-004.md). `tsc`/`eslint`/`build` sạch cả server/app/web, **chưa test với dữ liệu thật**.
- **Trung tâm thông báo trong app** (Giai đoạn B, mục 5): bảng `notifications` mới (migration 013, chưa chạy `npm run migrate` trên DB thật) + route `/v1/notifications` + chuông/badge + màn danh sách 2 nền tảng (chỉ Con cháu). Chi tiết: [`../backlog/TASK-005.md`](../backlog/TASK-005.md). `tsc`/`eslint`/`build` sạch, **chưa test với dữ liệu thật**.
- **Photo Viewer nâng cấp gesture** (Giai đoạn B, mục 6, chỉ phần app): pinch-zoom, pan khi zoom, vuốt xuống để đóng, double-tap thả tim — dùng `react-native-gesture-handler`/`react-native-reanimated` đã có sẵn. Chi tiết: [`../backlog/TASK-006.md`](../backlog/TASK-006.md). `tsc`/`eslint` sạch, **bắt buộc cần chạy thử tay trên thiết bị/emulator thật** (gesture không verify được qua type-check). Shared-element transition CHƯA làm (cần thêm dependency mới, để lại lượt sau).
- **Tìm kiếm toàn cục** (Giai đoạn C, mục 7): endpoint `GET /families/:fid/search` (kỷ niệm/sự kiện/thành viên/lời chúc, có lọc riêng tư sự kiện + lời chúc) + ⌘K trên web + màn riêng trên app (chỉ Con cháu). Chi tiết: [`../backlog/TASK-007.md`](../backlog/TASK-007.md). `tsc`/`eslint`/`build` sạch, **chưa test với dữ liệu thật** (đặc biệt phần lọc riêng tư).
- **Bình luận + thả tim trên từng kỷ niệm** (Giai đoạn C, mục 8, phần "bình luận/thả tim" — chưa làm phần video): bảng `memory_comments`/`memory_reactions` mới (migration 014), thả tim hiện cho cả 2 vai, bình luận chỉ Con cháu. Chi tiết: [`../backlog/TASK-008.md`](../backlog/TASK-008.md). `tsc`/`eslint`/`build` sạch, **chưa test với dữ liệu thật**.
- **Xuất lịch `.ics`** (Giai đoạn C, mục 9, chỉ web): 2 route mới (`GET /:fid/events/:eid/ics`, `GET /:fid/calendar.ics`) sinh `.ics` từ occurrence đã khai triển sẵn (không dùng RRULE). Chi tiết: [`../backlog/TASK-009.md`](../backlog/TASK-009.md). `tsc`/`build` sạch, **chưa mở thử file bằng ứng dụng lịch thật**. App di động và feed đăng ký webcal CHƯA làm (cần dependency mới / quyết định bảo mật riêng).
- **Onboarding tour lần đầu** (Giai đoạn D, mục 12, chỉ Con cháu): overlay 4 bước, cờ MMKV (app)/localStorage (web). Chi tiết: [`../backlog/TASK-010.md`](../backlog/TASK-010.md). `tsc`/`eslint`/`build` sạch, **chưa chạy thử thật trên thiết bị/trình duyệt**.
- **Insight nhắc gắn kết** (Giai đoạn D, mục 13, phần insight): endpoint `GET /:fid/engagement-insight` (chỉ admin gia đình) + thẻ nhắc ở trang/màn Quản lý thành viên. Chi tiết: [`../backlog/TASK-011.md`](../backlog/TASK-011.md). `tsc`/`eslint`/`build` sạch, **chưa test với dữ liệu thật**.
- **"Năm nhìn lại" cuối năm** (Giai đoạn D, mục 13, phần còn lại — chưa xuất PDF/chia sẻ ra ngoài): endpoint `GET /:fid/year-in-review` + trang/màn tổng hợp cả 2 nền tảng. Chi tiết: [`../backlog/TASK-012.md`](../backlog/TASK-012.md). `tsc`/`eslint`/`build` sạch, **chưa test với dữ liệu thật**.

## In Progress (IN_PROGRESS — chưa commit, xem `git status`)

- **Bước chân từ cảm biến thật (native Android)**: `StepCounterModule.kt` + `StepCounterPackage.kt` mới, `stepSensorService.ts` mới, sửa `StepCounterScreen`, `HealthDashboardScreen`, `MedicationManagerScreen`, `ElderHomeScreen`, `colors.ts`, `AndroidManifest.xml`, `MainApplication.kt`, `android/build.gradle`. Kèm `FadeInView.tsx` mới (animation dùng ở Elder Home). **Đã commit**, nhưng chưa build/test thật trên thiết bị — xem [current-task.md](../active/current-task.md).

## Scaffolded / Chưa hoàn chỉnh (TODO thật sự)

- Widget màn hình chính (native module iOS/Android) — backend có endpoint, thiếu native module.
- Push notification thật (FCM/APNs + `@notifee/react-native`) — backend đã lưu push token.
- Thanh toán thật (MoMo có sẵn ở `mock`; chưa nối ZaloPay/VNPay).
- Storage R2, SMS/Email provider thật, đều đang ở chế độ dev (`local`/`console`/`mock`) — chỉ cần đổi `.env`, không cần sửa code.
- Test coverage hẹp — chỉ có `lunarCalendar.test.ts`.
- Deploy thật lên mini PC — cấu hình xong, cần xác minh thực tế đang chạy hay chưa (xem [`../../docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md)).

## Known Issues

Không có issue mở nào được ghi nhận chính thức tại thời điểm khởi tạo hệ thống tài liệu này (2026-08-22). Nếu phát hiện bug khi làm việc, ghi vào `logs/incidents/` hoặc tạo task mới tại `tasks/backlog/`.

## Next Priority

Hoàn thiện + test native step counter đang dở (xem [current-task.md](../active/current-task.md)), sau đó theo thứ tự backlog: widget native → push notification thật → thanh toán thật.
