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
- Hạ tầng deploy: cấu hình code xong (Dockerfile, compose, PM2 docs) — viết ban đầu cho mini PC; từ 2026-09-21 hạ tầng chính là **VPS Nhân Hòa** ([ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md)).

## Review toàn dự án + vá lỗi (2026-09-05)

Đã merge vào `master`. Chi tiết đầy đủ: [`../../logs/ai-agent/sessions/2026/09/2026-09-05-session-002.md`](../../logs/ai-agent/sessions/2026/09/2026-09-05-session-002.md).

- **Bảo mật backend** (tsc sạch, chưa test integration thật vì backend không có test framework): vá IDOR ở `GET /:fid/memories/:mid/comments` (thiếu lọc `family_id`), JWT_SECRET không còn fallback hardcode (fail-fast nếu thiếu `.env`, gom vào `server/src/config/jwt.ts`), thêm `server/src/utils/logger.ts` thay `console.*` (mã OTP không còn in ra log production), validate SĐT, seed từ chối chạy khi `NODE_ENV=production`.
- **Bug thật**: `ComposeGreetingScreen` (app) từng gửi `photo_url` giả (`photo://placeholder`) — đã dùng picker + upload thật.
- **ADR-0005**: app di động đã rebrand sang tông "Ấm Gia Đình" giống web từ trước (phát hiện qua review, ADR-0001 chưa từng cập nhật theo) — đã ADR hoá + đồng bộ toàn bộ `Rule/`, `rules/`, `CLAUDE.md`, `README.md` liên quan. Quyết định: 2 frontend cùng tông màu nhưng vẫn giữ token file riêng.
- **Web cleanup**: token hoá gradient `sky-*`/`cyan-*` (thêm `info-mid`/`info-dark`), chặn `⌘K` cho vai elder, try/catch + rollback cho các handler còn thiếu ở `CalendarPage`/`EventDetailPage`.
- **Test coverage**: thêm `__tests__/age.test.ts` + `__tests__/dateFormatter.test.ts` (mobile, dùng Jest có sẵn) — xem mục "Scaffolded" bên dưới, vẫn còn hẹp.
- **OpenAPI spec**: viết `docs/api/openapi/openapi.yaml` (93 operations/76 path, backlog mục 8 — đã xong).

## Implemented — chưa verified thật (IMPLEMENTED)

- **Toast/Snackbar dùng chung 2 nền tảng** (Giai đoạn A, mục 1 của [`ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md)): thay `Alert.alert`/`alert()` cho thông báo không cần xác nhận, giữ nguyên cho dialog xác nhận/action-sheet. Chi tiết: [`../backlog/TASK-002.md`](../backlog/TASK-002.md). `tsc`/`eslint`/`build` sạch, **chưa chạy thử thật trên thiết bị/trình duyệt**.
- **Token `motion.ts` (app)** (Giai đoạn A, mục 3): chi tiết [`../backlog/TASK-003.md`](../backlog/TASK-003.md). Không đổi giao diện hiện tại. `tsc`/`eslint`/`build` sạch.
- **Dark mode web** (2026-09-11, Giai đoạn A mục 3 + Giai đoạn C mục 10 của [`ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md)): đã bật UI thật — toggle ở Cài đặt, chỉ Con cháu, Ông bà luôn bị ép sáng. Verify trực tiếp bằng Chrome (phiên đăng nhập giả cục bộ) trên các trang không cần dữ liệu API thật (Đăng nhập, Tạo gia đình, Cài đặt, Hồ sơ cá nhân, Chính sách bảo mật) — phát hiện và sửa bug thật lúc test (nền ảnh gỗ không thích ứng dark mode, nhiều chỗ chữ gần như vô hình do nền trắng tĩnh). **Chưa verify** các trang cần dữ liệu API thật (Trang chủ, Quản lý thành viên, Lịch...). App di động chưa bật (cơ chế khác — Reanimated theme switch).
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
- **Storage R2, SMS OTP và cổng thanh toán CHƯA có code** (đã kiểm tra `server/src`: không có client eSMS/Twilio, không có S3/R2, không có cổng thanh toán — chỉ có nhánh `mock`/`local`/`console`). Cần viết code, không chỉ đổi `.env`. Email OTP (SMTP) và Google login đã có code thật. Bản ra mắt đầu dùng Email OTP + Google, thanh toán tắt (`PAYMENTS_ENABLED`); kế hoạch: `C:UsersADMIN.claudeplanssilly-frolicking-willow.md`.
- Test coverage hẹp — mobile có `lunarCalendar.test.ts` + `age.test.ts` + `dateFormatter.test.ts` (chỉ util thuần logic). Backend và web **chưa có test framework nào** (cần cài Jest/Vitest + Supertest — quyết định công cụ, hỏi người dùng trước khi tự cài).
- Deploy thật lên **VPS Nhân Hòa** (`goldenmemories.vn`) — VPS + tên miền đã được cấp 2026-09-21, **app chưa deploy**; hiện trạng thật ở `server/STATUS.md` (thư mục cục bộ ngoài repo). Cách đưa traffic vào: **Cloudflare Tunnel** (đã chốt) — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md).
- **Màn "Thiết lập cho Ông Bà" (app, `MemberListScreen.tsx` → `ElderSetupScreen.tsx`) là mockup, chưa hoạt động thật** — phát hiện khi rà soát lỗi 2026-09-11: tiến độ thiết lập của từng Ông/Bà ở `MemberListScreen` là số ngẫu nhiên giả (`Math.floor(Math.random() * 6)`), bấm vào thẻ gọi `navigateToSetup` là no-op (không điều hướng đi đâu). `ElderSetupScreen` (nếu vào được bằng cách khác) bỏ qua tham số route (`elderId`/`elderName` — tiêu đề luôn hardcode "Thiết lập cho Ông Năm"), thao tác nhầm lên `useHealthStore` của chính người dùng hiện tại thay vì của Ông/Bà được chọn, và nhiều nút (chọn ảnh, "Quản lý thuốc →", "+ Thêm ngày giỗ...") không có `onPress`. Cần task riêng để làm lại đúng, không phải sửa vá — chưa tạo task tại `tasks/backlog/`.

## Sáng kiến lớn — Mô hình gia đình 2 cấp (2026-09-22, DB+backend+web VERIFIED)

Dòng họ (`family_groups`) chứa nhiều gia đình nhỏ (`families`, giữ nguyên), role tách theo phạm vi (`group_members` cấp dòng họ, `family_members.role` cấp gia đình nhỏ giữ nguyên) — theo góp ý giảng viên hướng dẫn đồ án rằng phân vai/chia gia đình cũ không ổn. Quyết định kiến trúc: [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md) (Accepted). Kế hoạch + tiến độ chi tiết: [`../../docs/project/family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md).

- **TASK-013** (migration `026_family_groups.sql` + `027_content_visibility_scope.sql`) — **VERIFIED**: dựng Docker MySQL cục bộ, chạy `npm run migrate` thật trên DB trống VÀ trên DB đã seed dữ liệu mô phỏng production (test backfill) — cả 2 idempotent khi chạy lại lần 2, `families.family_group_id` đúng NOT NULL sau backfill, không FK nào ở bảng nghiệp vụ bị đổi.
- **TASK-014** (backend: `familyGroups.ts`, middleware `requireGroupAccess`/`requireGroupRole`, `visibility_scope` cho memories/events) — **VERIFIED**: chạy server thật (`ts-node-dev`) trỏ DB Docker trên, test tay bằng `curl` toàn bộ Acceptance Criteria (role kép, phân trang/search, visibility_scope xuyên nhánh cho cả memories/calendar_events, cách ly 2 dòng họ khác nhau, 403 đúng chỗ). **Phát hiện + vá 1 bug thật lúc test**: `familyGroups.ts` lộ `subscription_plan`/`storage_quota_bytes`/`subscription_owner_id` cho elder qua API (web/mobile chỉ ẩn ở UI, không đủ) — đã thêm `hideGroupBillingIfElder()`, verify lại bằng `curl` với token elder.
- **TASK-015** (web: `FamilyGroupPage.tsx`, `CreateFamilyBranchPage.tsx`, toggle phạm vi ở tạo kỷ niệm/sự kiện, badge role dòng họ ở `MemberManagementPage.tsx`) — **VERIFIED**: Chrome extension kết nối lại được, verify thật qua trình duyệt với backend+DB Docker — tạo nhánh mới chạy đúng đầu-cuối (backend tạo thật, danh sách+đếm cập nhật đúng ngay), badge role dòng họ đúng, Ông bà không thấy mục "Dòng họ" ở Settings (ảnh chụp xác nhận). **Phát hiện + vá 1 bug crash thật**: `FamilyGroupPage.tsx` gọi `group.subscription_plan.toUpperCase()` không kiểm tra `undefined` — crash trắng khi Ông bà vào thẳng URL (server đã đúng đắn bỏ field này khỏi response từ bug TASK-014, nhưng web giả định field luôn có). Đã sửa + verify lại bằng ảnh chụp thật.
- **TASK-016** (mobile: `FamilyGroupScreen.tsx`, `CreateFamilyInGroupScreen.tsx`, toggle phạm vi tương tự) — IMPLEMENTED, `npx tsc --noEmit` (root) + `npm run lint` sạch. **Đã thử build/cài lên emulator Android thật** (máy này CÓ Android SDK + 1 AVD sẵn, khác nhận định ban đầu) nhưng `gradle app:installDebug` bị hệ thống tự dừng giữa chừng vì cạn RAM lúc phiên rảnh — chưa hoàn tất, cần chạy lại khi máy rảnh hơn (không phải lỗi code).
- Cả `db/001_schema.sql`/`db/002_seed.sql` (Docker dev) và `server/seeds/002_sample_users.sql`/`server/src/scripts/seedFakeUsers.ts` đã đồng bộ theo (đều phải tạo kèm `family_groups`/`group_members` vì `families.family_group_id` giờ NOT NULL).
- Giới hạn đã biết, chấp nhận được: role cấp dòng họ theo TỪNG thành viên khác (không phải chính người xem) chưa hiển thị ở màn thành viên (API `GET /families/:id/members` chưa trả field đó); hàng đợi offline tạo kỷ niệm ở mobile chưa mang `visibility_scope` (luôn mặc định `'family'` khi offline).
- Đã dọn dẹp toàn bộ hạ tầng test tạm (container MySQL, emulator, Docker Desktop, server/web dev cục bộ) sau khi xong — không để lại tiến trình chạy nền, `.env` (app di động) đã revert đúng giá trị gốc.
- **Cả 2 sáng kiến đã deploy production** (`https://goldenmemories.vn`, commit `a4f7ccc`) — `git checkout autodeploy && git merge --ff-only master && git push origin autodeploy`, xác nhận qua SSH: `THÀNH CÔNG`, migration `026`-`028` chạy sạch, 5 service healthy, dữ liệu thật (5 user, 3 gia đình) không mất, backfill/mặc định đúng thiết kế.

## Sáng kiến tiếp nối — Xem sức khỏe cross-nhánh trong dòng họ (ADR-0012, 2026-09-22)

Theo yêu cầu người dùng: dòng họ có nhánh chỉ ghép 1 ông/bà + 1 cháu (elder-first pairing, ADR-0010) — cháu cần xem sức khỏe ông bà ở nhánh khác cùng dòng họ. Quyết định: [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md). Kế hoạch: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md) mục 4.

- **TASK-017** (migration `028_health_share_scope.sql`) — **VERIFIED trên production thật**: cột `ENUM('family','group') DEFAULT 'family'` đúng thiết kế, cả 5 user thật hiện có tự động `'family'`, không mất dữ liệu.
- **TASK-018** (backend: `sameFamilyOrSharedGroup`/`assertReadAccessToUser` chỉ mở quyền XEM cho route GET, `todaySummary.ts` service dùng chung, `GET /family-groups/:gid/elders/today`) — **VERIFIED đầy đủ trên production thật** (2026-09-23): tạo 1 nhánh test thật + 1 tài khoản cháu test (email +tag của người dùng, OTP về đúng hộp thư thật), xác nhận đúng cả 2 chiều — trước khi bật `group` cháu nhánh khác không thấy gì, sau khi ông Bình tự bật "Cả dòng họ" thì thấy đúng dữ liệu + badge tên nhánh.
- **TASK-019** (web: `HealthSharingToggle.tsx` thêm chọn phạm vi, `GroupEldersTodayPage.tsx` mới) — **VERIFIED trên production thật qua Chrome** (2026-09-23), cùng phiên test TASK-018.
- **TASK-020** (mobile: `HealthSharingScreen.tsx` mới hoàn toàn — vá lỗ hổng mobile chưa từng có UI đồng ý chia sẻ sức khỏe, `EldersTodayScreen.tsx` mới) — IMPLEMENTED, `tsc`/`eslint` sạch, chưa build/test trên thiết bị thật (RAM máy không đủ lúc code).
- **Docker cục bộ không lên được ổn định trong suốt phiên làm việc này** (nhiều lần thử, kể cả reset WSL2) — theo đề nghị người dùng, đã deploy thẳng lên production + verify qua SSH/curl thay vì test local trước. Khác với sáng kiến trước (đã test local kỹ trước khi deploy), lần này thứ tự bị đảo — chấp nhận được vì mọi migration đều idempotent + autodeploy tự backup DB trước khi chạy migration mới, nhưng cần lưu ý cho phiên sau.
- **TASK-021** (family switcher, tham gia nhiều nhánh) — vẫn PLANNED, ghi backlog, chưa làm (quyết định trong ADR-0012).
- **Bug thật phát hiện + vá lúc verify TASK-018/019 với tài khoản production thật**: `currentFamily` cache (localStorage, zustand persist) của user đăng nhập từ trước khi ADR-0011 deploy thiếu field `family_group_id`/`group_role` mới — làm trang Dòng họ báo lỗi tải vĩnh viễn. Đã vá bằng cơ chế tự làm mới (`FamilyGroupPage.tsx`/`GroupEldersTodayPage.tsx` tự gọi lại `GET /families/:id` khi thiếu field), deploy production, xác nhận hết lỗi qua Chrome thật.

## Sáng kiến tiếp nối — Gắn nhãn nhánh + thống kê dòng họ (ADR-0013, 2026-09-23)

Theo yêu cầu người dùng ("làm nổi bật theo từng nhóm gia đình nhỏ" + "xem thống kê các nhóm nhỏ"). Quyết định: [ADR-0013](../../docs/decisions/ADR-0013-hien-thi-nhanh-thong-ke.md). Kế hoạch: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md) mục 5.

- **TASK-022** (backend: số liệu mỗi nhánh trong `GET /:gid/families`, endpoint `GET /:gid/stats` mới gate `group_admin`, gắn `family_name` cho kỷ niệm/sự kiện/lời chúc) — **VERIFIED trên production thật**: deploy xong, test tay `fetch` với dữ liệu thật xác nhận đúng số liệu + gate 403 + `family_name` cross-nhánh đúng.
- **TASK-023** (web: badge nhánh Kỷ niệm/Lịch/Lời chúc, mở rộng `FamilyGroupPage.tsx`, trang mới `GroupStatsPage.tsx`, widget `GrandchildHomePage.tsx`) — **VERIFIED trên production thật**: deploy xong, xác nhận qua Chrome thật (badge chỉ hiện đúng ở kỷ niệm cross-nhánh thật, số liệu card nhánh đúng, gate admin-only đúng).
- **TASK-024** (mobile: tương đương TASK-023, màn mới `GroupStatsScreen.tsx`) — IMPLEMENTED, `tsc`/`eslint` sạch (0 lỗi). Chưa build/test trên thiết bị thật (chung tình trạng RAM máy như TASK-016/020).
- Cả 3 task làm bằng agent song song (fork, kế thừa cùng ngữ cảnh backend) trong cùng 1 phiên — không có xung đột file (mỗi agent phụ trách nhóm file riêng biệt). Deploy `master`→`autodeploy` thành công, không cần retry lần nào.

## Fix: đồng nhất icon màu cam thương hiệu (2026-09-23)

Theo yêu cầu người dùng — nhiều trang web gắn thẳng emoji làm icon chức năng (💊🚶💧⚖️✓✕📅🔒...) thay vì dùng component `Icon` đã có sẵn, khiến icon hiện màu gốc nhiều màu của trình duyệt (viên thuốc hồng, giọt nước xanh...) thay vì màu cam đồng nhất. Sửa trên 20 file `web/src` (2 component Tile cục bộ đổi type prop, 2 icon-map, còn lại emoji nội tuyến từng trang) + thêm 2 icon còn thiếu (`yin-yang`, `chat-circle`) đúng bộ Phosphor Icons v2.1.1 đang dùng. Vai trò Ông bà/Con cháu bỏ hẳn emoji, dùng `Badge` có sẵn. Không đụng icon trang trí `EmptyState` hay emoji trong câu văn thông báo (nội dung, không phải icon). `tsc`/`build`/`lint` sạch. Mobile chưa rà soát (chưa có yêu cầu, phạm vi đợt này chỉ web).

## Sáng kiến tiếp nối — Gộp trang Dòng họ + Thành viên, đưa lên điều hướng chính (ADR-0014, 2026-09-23)

Theo yêu cầu người dùng ("tách hẳn một trang riêng để xem group gia đình, thành viên"). Đã tham khảo ChatGPT về logic/kiến trúc thông tin theo yêu cầu người dùng trước khi lập plan (1 nguồn input, đối chiếu lại với codebase thật qua Explore agent trước khi chốt). Quyết định: [ADR-0014](../../docs/decisions/ADR-0014-gop-trang-dong-ho-thanh-vien.md).

- **TASK-025** (web: gộp `FamilyGroupPage.tsx` + `MemberManagementPage.tsx` cũ thành 1 trang, route `/settings/family-group`→`/family-group`, xoá `/settings/members`, thêm mục "Dòng họ" vào sidebar chính) — **VERIFIED trên production thật**: deploy xong, xác nhận qua Chrome thật — sidebar đúng vị trí, trang gộp đúng cả 3 phần (tổng quan/danh sách nhánh/thành viên đúng-nhánh-mình), Cài đặt chỉ còn 1 dòng menu.
- **TASK-026** (mobile: gộp `FamilyGroupScreen.tsx` + `MemberManagementScreen.tsx` cũ, gộp `GRANDCHILD_MENU` thành 1 dòng, không thêm tab mới) — IMPLEMENTED, `tsc`/`eslint` sạch (0 lỗi). Chưa build/test trên thiết bị thật (chung tình trạng RAM máy như các task mobile trước).
- Không mở rộng xem thành viên cross-nhánh (quyết định rõ trong ADR-0014) — vẫn để dành cho TASK-021 (family switcher).

## Sáng kiến tiếp nối — Nâng cấp toàn diện web theo phản hồi người dùng "rời rạc/không ổn" (2026-09-23)

Theo yêu cầu người dùng (`/goal` — nâng cấp toàn diện, tự động code+deploy liên tục tới khi được bảo dừng). Claude in Chrome chưa kết nối được trong phiên này nên chưa hỏi được ChatGPT/Gemini hay verify qua trình duyệt thật như yêu cầu — làm trước phần audit code tĩnh, sẽ bổ sung phần Chrome khi kết nối được.

- Audit routing/error-handling `web/src` (agent riêng): sạch — 42 trang đều có route, không orphan, mọi `catch` đều có toast lỗi + rollback đúng cách.
- Review logic sâu 7 tính năng "IMPLEMENTED chưa verified" (agent riêng, đọc code backend+frontend thật): **4 bug thật** — đã sửa, `tsc`/`build`/`lint` sạch, merge vào `master` (commit `8344d74`→`680a2c6`), **CHƯA merge `autodeploy`** (chờ xác nhận người dùng đúng theo `rules/devops/README.md` mục 4 "Chắc chắn không có lỗi"):
  1. Xuất `.ics` 1 sự kiện 404 với sự kiện quá khứ/ngày lễ năm trước dù nút vẫn hiện (`calendar.ts`).
  2. Ông bà bình luận được kỷ niệm dù thiết kế ghi "bình luận chỉ Con cháu" — thiếu gate role backend (`memory.ts`).
  3. Tìm kiếm toàn cục + "Ngày này năm xưa" bỏ sót nội dung phạm vi `group` (cả dòng họ, ADR-0011) — thiếu điều kiện đã dùng ở nơi khác (`search.ts`, `memory.ts`).
  4. Kết quả sự kiện lặp lại trong tìm kiếm hiện ngày neo gốc (vd năm tạo) thay vì lần sắp tới/gần nhất (`search.ts`).
- Không tìm thấy lỗ hổng rò rỉ dữ liệu chéo gia đình ở 7 tính năng đã review — mọi route đều lọc đúng `family_id`/`user_id`.
- **4 fix trên đã VERIFIED bằng dữ liệu thật** (Chrome vẫn chưa kết nối được nên dùng Docker MySQL cục bộ thay thế): dựng `db/` (Docker, volume cũ đã có sẵn — nhắc: volume này đang chứa ~55K user/~3.7K family rác từ phiên fuzz-test trước, không phải seed chuẩn 4 user/2 family của `db/README.md`), chạy `npm run migrate` (28 migration sạch), chạy server thật (`ts-node-dev`), đăng nhập THẬT qua flow Email OTP (gắn tạm email test vào 2 user seed có sẵn `u-tuan-001`/`u-ba-001`, đọc mã OTP từ bảng `email_otp_codes` vì `EMAIL_PROVIDER=smtp` cục bộ không có console log — **lưu ý: request OTP có gọi SMTP thật, nhưng gửi tới địa chỉ giả `test-tuan@example.com` nên không tới ai thật**), gọi API thật bằng `curl` với JWT thật nhận từ login (không tự ký JWT giả — bị chặn đúng, đã tôn trọng). Kết quả: cả 4 bug tái hiện đúng trước fix và biến mất đúng sau fix, không có regression (grandchild vẫn bình luận được bình thường). Đã dọn sạch dữ liệu test + tắt server/Docker sau khi xong, revert `email` của 2 user seed về NULL.
- **Đã merge `autodeploy` (người dùng đồng ý qua câu hỏi xác nhận) + deploy production THÀNH CÔNG** (commit `8f150db`, xác nhận qua log `autodeploy.log` trên VPS). Verify nhanh qua Chrome thật trên `goldenmemories.vn`: tìm kiếm toàn cục chạy không lỗi (trước là nguy cơ query sai), trang chi tiết kỷ niệm hiện đúng ô bình luận cho vai Con cháu (không bị ẩn nhầm — đúng hành vi mong muốn, chỉ Ông bà mới bị ẩn). Chưa test riêng vai Ông bà + nội dung cross-nhánh thật trên production (đã test đủ kỹ trên dev cục bộ với dữ liệu mô phỏng y hệt).
- **Đã hỏi ChatGPT** hướng nâng cấp tổng thể (Claude in Chrome kết nối lại được sau đó trong cùng phiên) — 5 khuyến nghị ưu tiên, ghi vào [`ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 11 "Giai đoạn E". Gemini không ổn định (lỗi UI lặp lại nhiều lần khi thao tác qua trình duyệt), chỉ lấy được gợi ý ngắn cùng hướng ("Xương sống Trải nghiệm"/Anchor Experience) — không chặn tiến độ vì ChatGPT đã cho đủ hướng cụ thể.
- **TASK-027** (E1 — trang Hồ sơ thành viên `web/src/pages/family/MemberProfilePage.tsx`, route `/family-group/members/:userId`) — **VERIFIED trên production thật**: điểm giao giữa Sức khỏe/Lời chúc/Kỷ niệm cho 1 người, tái dùng gần như toàn bộ API đã có (`/members/:uid/today`, `/members`), chỉ thêm `GET /families/:fid/members/:uid/greetings` (lời chúc 2 chiều) + query param `uploaded_by` cho `GET /:fid/memories`. Thẻ thành viên ở `FamilyGroupPage.tsx` giờ dẫn thẳng vào hồ sơ; nút "Gửi lời chúc" tự chọn sẵn người nhận qua `/greetings/send?to=`. Deploy xong (người dùng đồng ý qua câu hỏi xác nhận), xác nhận đầy đủ qua Chrome thật. Chi tiết: [`../backlog/TASK-027.md`](../backlog/TASK-027.md). **Phát hiện 1 bug nhỏ có từ trước** (không phải do task này) ở logic hiển thị "Liều kế tiếp" dùng chung với `ElderCarePage.tsx`/`GroupEldersTodayPage.tsx`: hiện nhầm "Đã uống đủ" khi có liều bị bỏ lỡ (không có liều nào đang chờ) — chưa sửa, xem TASK-027 mục Status để tạo task riêng nếu ưu tiên.
- Hai agent chạy song song trong cùng phiên (fork của cùng phiên chính, không phải chủ đích — do gọi nhầm loại agent) từng cùng làm trên `MemberProfilePage.tsx`/`memory.ts`/`greeting.ts`; phát hiện + dừng đúng lúc trước khi commit trùng, không có mất mát code. Bài học: khi cần resume 1 agent nền đã spawn, dùng đúng cơ chế gửi tin nhắn tới agent đó — gọi lại "tạo agent mới" sẽ tạo ra 1 fork độc lập khác, không phải cùng 1 agent.
- **TASK-028** (hiện "Nhiệm vụ hôm nay" ở Trang chủ trên mọi độ rộng màn hình — trước đây biến mất hoàn toàn dưới breakpoint `xl`/1280px) — deploy production thành công, xác nhận không crash/không lỗi console qua Chrome thật. Chi tiết: [`../backlog/TASK-028.md`](../backlog/TASK-028.md).
- **TASK-029** (sửa nhãn "Liều kế tiếp" hiện sai "Đã uống đủ" khi có liều bị bỏ lỡ — bug phát hiện lúc verify TASK-027) — **VERIFIED trên production thật**: đổi đúng thành "Có liều bị bỏ lỡ" ở hồ sơ Nguyễn Thanh Nga (dữ liệu thật). Chi tiết: [`../backlog/TASK-029.md`](../backlog/TASK-029.md).
- Audit sâu thêm `web/src/pages/calendar/` + `web/src/pages/health/` (agent riêng) — không tìm thấy bug thật mới nào, 2 khu vực đã qua nhiều đợt review trước, khá sạch.
- **TASK-030** (E2 — thẻ "Kết nối" hiện lời chúc mới nhận ở Trang chủ, tái dùng API `greetings/received` đã có) — deploy production thành công, xác nhận không crash qua Chrome thật; chưa verify được cảnh "có card hiện ra" vì tài khoản test hiện có chưa từng nhận lời chúc. Chi tiết: [`../backlog/TASK-030.md`](../backlog/TASK-030.md).
- **Đã hỏi lại ChatGPT sau khi xong E1**: khuyến nghị hoàn thiện nốt E2 (đã làm — TASK-028/030) rồi tiếp tục 1 đợt E3 (Trust & Reliability) trước khi tạm dừng hẳn phát triển tính năng mới, chuyển sang theo dõi hành vi/phản hồi người dùng thật (đặc biệt nhóm 55+).
- **TASK-031** (E3 — hiện "Đang tải X/Y ảnh..." khi upload nhiều ảnh vào kỷ niệm, trước đây chỉ có spinner boolean không rõ ràng) — **VERIFIED trên production thật**: test tay tải 2 ảnh, tiến độ hiện đúng và tự ẩn khi xong. Chi tiết: [`../backlog/TASK-031.md`](../backlog/TASK-031.md).
- **TASK-032** (E3 — phát hiện lúc test TASK-031: xoá ảnh dùng `confirm()` gốc trình duyệt, chặn hoàn toàn tương tác trình duyệt kể cả tự động hoá tới khi tự đóng, không đồng bộ `ConfirmModal` dùng ở mọi nơi khác. Grep ra thêm 3 chỗ cùng lỗi: xoá sự kiện ở `CalendarPage.tsx`/`EventDetailPage.tsx`, xoá thuốc ở `MedicationPage.tsx`) — đã sửa cả 4, **VERIFIED trên production thật** phần xoá ảnh (đúng `ConfirmModal`, không còn treo tab); 3 chỗ còn lại dùng chung component đã verify nên rủi ro thấp nhưng chưa test riêng qua Chrome. Chi tiết: [`../backlog/TASK-032.md`](../backlog/TASK-032.md). **Bài học quan trọng**: khi 1 tab Chrome tự động hoá không phản hồi bất kỳ thao tác nào (timeout liên tục), nghi ngờ đầu tiên nên là dialog gốc trình duyệt (`confirm`/`alert`/`prompt`) đang chờ người dùng thật tự đóng — không phải lỗi mạng/deploy.
- Test tay đầy đủ TASK-032 (tạo + xoá dữ liệu test thật cho cả 4 chỗ: ảnh, 2 kiểu xoá sự kiện, thuốc) — **VERIFIED cả 4/4 trên production thật**, không chỗ nào còn `confirm()` gốc.
- **TASK-033 + TASK-034** (rà soát chủ động toàn bộ chỗ đọc `family_group_id`, tìm thêm 2 chỗ còn sót lớp bug "cache `currentFamily` cũ thiếu field" đã vá 2 lần trước ở `FamilyGroupPage.tsx`/`GroupEldersTodayPage.tsx`): `CreateFamilyBranchPage.tsx` báo nhầm "không có quyền tạo nhánh" cho đúng Trưởng họ; thẻ "Dòng họ" ở `GrandchildHomePage.tsx` âm thầm biến mất (bug thật đặc biệt: **comment cũ trong code đã hứa "tự làm mới" nhưng code thực tế chưa từng làm** — dấu hiệu code tự mâu thuẫn với chú thích của chính nó, đáng tin cậy để tìm bug thật). Đã sửa cả 2, deploy production thành công (`5a1d156`), verify không crash qua Chrome. Chưa verify được đúng kịch bản lỗi (cần tài khoản có cache từ trước 2026-09-22) — cùng pattern đã verify ở nơi khác nên rủi ro thấp. Chi tiết: [`../backlog/TASK-033.md`](../backlog/TASK-033.md), [`../backlog/TASK-034.md`](../backlog/TASK-034.md).
- **Khuyến nghị hiện tại**: E1 (Hồ sơ thành viên), E2 (Trang chủ "Hôm nay của gia đình"), và E3 (Trust & Reliability — upload progress, dọn `confirm()` gốc trình duyệt ở 4 nơi, vá nốt 2 chỗ cache cũ còn sót) đã xong và deploy production, tổng cộng 8 task (TASK-027→034) trong 1 phiên. Tạm dừng vòng lặp tính năng mới ở đây, chờ phản hồi người dùng thật trước khi tiếp tục E4 (đổi cấu trúc điều hướng theo mô hình gia đình, rủi ro cao hơn, cần quyết định kỹ hơn).

## `/goal` mới — trang giới thiệu công khai + dùng từ thân thiện + sắp lại Trang chủ (2026-09-23, đợt riêng)

Người dùng gửi `/goal` mới (thay goal cũ đã hoàn thành ở trên): dùng ChatGPT qua Claude in Chrome hỏi
cách dùng từ thân thiện hơn, sửa thứ tự Trang chủ, thêm trang giới thiệu công khai dùng tài liệu lý
thuyết của dự án, rồi hỏi lại ChatGPT review — tự làm không hỏi ý kiến, dừng khi xong.

- **Đã hỏi ChatGPT 3 vòng qua Claude in Chrome**: (1) checklist dùng từ thân thiện tiếng Việt cho cả
  người trẻ/người lớn tuổi (giọng điệu, từ ngữ, nhãn nút, thông báo lỗi), (2) thứ tự ưu tiên widget
  Trang chủ Con cháu, (3) cấu trúc trang giới thiệu công khai — rồi hỏi lại lần 4 để review kết quả
  cuối cùng, áp 2 chỉnh sửa ChatGPT đề xuất (thứ tự Sự kiện/Nhiệm vụ hôm nay; vị trí "Ngày này năm
  xưa"). Không dùng được Gemini lần này (chưa thử, ChatGPT đã đủ cụ thể).
- **TASK-035** (`web/src/pages/LandingPage.tsx` mới ở route `/`, route `/` tách khỏi `RequireAuth` qua
  `RootRoute`, sắp lại thứ tự Trang chủ Con cháu) — **VERIFIED trên production thật** (commit
  `3031323`, người dùng đồng ý merge `autodeploy`). Xác nhận qua Chrome: khách chưa đăng nhập thấy
  trang giới thiệu ở `/`, tài khoản đã đăng nhập tự điều hướng đúng, thứ tự widget Trang chủ đúng như
  thiết kế. Chi tiết: [`../backlog/TASK-035.md`](../backlog/TASK-035.md).
- Không thể copy session đăng nhập thật từ `goldenmemories.vn` sang `localhost` để test luồng đã đăng
  nhập đầy đủ — token trong `localStorage` bị chặn đọc vì lý do bảo mật (đúng hành vi, không tìm cách
  lách). Đổi thứ tự Trang chủ chỉ di chuyển JSX nguyên khối, không đổi logic — rủi ro thấp.

## Known Issues

Không có issue mở nào được ghi nhận chính thức tại thời điểm khởi tạo hệ thống tài liệu này (2026-08-22). Nếu phát hiện bug khi làm việc, ghi vào `logs/incidents/` hoặc tạo task mới tại `tasks/backlog/`.

## Next Priority

Hoàn thiện + test native step counter đang dở (xem [current-task.md](../active/current-task.md)), sau đó theo thứ tự backlog: widget native → push notification thật → thanh toán thật (xem [`../backlog/README.md`](../backlog/README.md) — mục 6 "mở rộng test coverage" và mục 8 "OpenAPI spec" đã xử lý một phần/xong ở đợt 2026-09-05, còn lại đều cần tài khoản/thiết bị thật hoặc quyết định công cụ từ người dùng). Song song/sau đó, sáng kiến lớn **mô hình gia đình 2 cấp** đã PLANNED (mục trên) — người dùng quyết định thời điểm bắt đầu TASK-013.
