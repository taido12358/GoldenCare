# Review toàn diện hệ thống — Golden Memories / GoldenCare

> Review độc lập, không thiên vị, dựa trên đọc trực tiếp toàn bộ mã nguồn: `server/` (100% route,
> middleware, service, utils, migrations), `src/` (app di động — services, store, navigation, phần
> lớn screens), `web/` (web app — services, store, routing, phần lớn pages), `db/`, cấu hình triển
> khai (`server/.env` **thật đang chạy production**, Dockerfile, docker-compose), và tài liệu dự án
> (`CLAUDE.md`, `docs/`, `rules/`, `Rule/`). Không kết luận dựa trên 1 file đơn lẻ — mọi finding đều
> được truy vết qua ít nhất phía client gọi + phía server xử lý + (khi liên quan) schema DB.
>
> Ngày review: 2026-08-22. Ký hiệu nguồn gốc file: **BE-x** = backend/API, **DB-x** = database,
> **MB-x** = app di động, **WB-x** = web app, **AR-x** = architecture.

---

## 1. Tổng quan hệ thống

Golden Memories là monorepo 4 module (app di động RN 0.76, web React 18 + Vite, backend
Express + TypeScript + MySQL, TTS server) phục vụ 2 vai trò: **Con cháu** (giao diện đầy đủ) và
**Ông bà** — `role: elder` (giao diện tối giản, chữ to, 1 chạm). Backend gọn (~3.000 dòng), route
"mỏng" đúng chủ trương kiến trúc, business logic (Âm lịch, sự kiện lặp lại, nhắc thuốc) tách riêng
vào `utils/`/`services/` và được viết khá kỹ, có test đối chiếu thuật toán.

Sau khi đọc toàn bộ route backend, đối chiếu với cả 2 client và với cấu hình **production đang chạy
thật**, review này phát hiện **2 nhóm vấn đề nghiêm trọng mang tính hệ thống**, không phải bug lẻ tẻ:

1. **Broken Access Control (IDOR) xuyên suốt gần như toàn bộ API** — hầu hết endpoint dưới
   `/v1/families/:fid/...` và nhiều endpoint `/v1/health/...` chỉ kiểm tra "đã đăng nhập"
   (`requireAuth`), không kiểm tra người dùng có thuộc gia đình/đối tượng dữ liệu đó không. Đây là 1
   middleware bị thiếu, không phải nhiều bug riêng lẻ — sửa 1 chỗ sẽ khắc phục hàng chục endpoint.
2. **Nguyên tắc bất biến #2 của chính dự án** ("Ông bà không bao giờ thấy thanh toán/dung lượng") bị
   vi phạm ở **cả 3 tầng** — backend (không check role), web (trang chủ Con cháu lộ thẳng thông tin
   thanh toán nếu Ông bà vào nhầm URL — không cần bypass gì), và tầng gọi API (2 trang web fetch dữ
   liệu thanh toán về trình duyệt elder trước rồi mới ẩn UI). Mobile là nơi làm đúng nhất.

Ngoài ra, `.env` **production thật đang chạy** hiện có 2 cấu hình sai lệch với chính rule bảo mật
dự án tự viết ra: `SMS_PROVIDER=console` (OTP không gửi SMS thật) và `PAYMENT_PROVIDER=mock` (mọi
giao dịch luôn "thành công" không qua cổng thanh toán) — đây không phải giả định, đã xác minh trực
tiếp trên file cấu hình đang dùng.

Điểm sáng: chất lượng code domain-logic (lịch Âm, lặp sự kiện, nhắc thuốc, nén ảnh, refresh-token
UX) thuộc loại tốt, comment tiếng Việt giải thích lý do nhất quán — nền tảng kỹ thuật vững, chỉ là
tầng authorization/production-hardening chưa theo kịp.

---

## 2. Những điểm làm tốt

**Backend / kiến trúc chung**
- **Refresh-token flow** ở cả 2 client (`src/services/apiClient.ts`, `web/src/services/api.ts`): gom
  nhiều request 401 đồng thời vào 1 promise refresh dùng chung, chỉ đăng xuất khi server **từ chối**
  refresh (4xx) — lỗi mạng/5xx thì giữ phiên. Chi tiết UX tinh tế, nhiều app thương mại còn làm sai.
- **Refresh token rotation** đúng chuẩn (xoá cũ, phát mới mỗi lần) — `server/src/routes/auth.ts:260-261`.
- `express-async-errors` + `dns.setDefaultResultOrder('ipv4first')` — 2 fix vận hành thực tế, có
  comment giải thích rõ nguyên nhân, cho thấy tác giả đã từng gặp lỗi thật và hiểu rõ cách khắc phục.
- **Recurrence engine** (`server/src/utils/recurrence.ts`) tổng quát, hỗ trợ daily/weekly/
  monthly (kể cả "thứ N trong tháng")/yearly/lunar_yearly, có `MAX_OCCURRENCES` chống vòng lặp vô hạn.
- **Thuật toán Âm lịch** đúng (Hồ Ngọc Đức), và đã **xác minh độc lập bằng 2 kênh**: server tự viết
  test riêng, và subagent mobile đối chiếu từng dòng bản `src/utils/lunarCalendar.ts` với bản server —
  khớp 100%, không lệch tháng nhuận.
- **Cron nhật ký thuốc** chủ động sinh mỗi 30 phút (không chờ ông bà mở app) + xử lý đúng edge case
  "0h–2h sáng vẫn thuộc mốc cắt hôm trước" khi tính "bỏ lỡ liều" — tư duy domain người cao tuổi tốt.
- **Migration idempotent** nhất quán qua `information_schema` check trước `ALTER TABLE`.
- Thông báo lỗi API luôn tiếng Việt, đúng ngữ cảnh, thân thiện (vd
  `'Không nhận dạng được chữ trong ảnh — hãy chụp rõ nét, đủ sáng rồi thử lại'`).

**App di động (`src/`)**
- **Enforcement role Ông bà ở tầng navigator, không chỉ ẩn UI**: `AppNavigator.tsx` không *mount*
  `SettingsTab`/`Plans`/`PaymentMethod`/`TransactionHistory` khi `isElder` — các route này không tồn
  tại trong route table, không có cách nào `navigation.navigate()` hay deep-link tới được. Đây là
  cách làm **đúng và tốt hơn** cách web đang làm.
- `SplashScreen` xử lý phiên đăng nhập cẩn thận (phân biệt lỗi mạng/401 thật, có lưới an toàn 3s nếu
  MMKV không hydrate kịp).
- `PaymentMethodScreen` có guard `isProcessing` chống double-charge — pattern đúng, tiếc chưa lan ra
  các màn khác.
- `stepSensorService.ts` xử lý kỹ edge case cảm biến (qua ngày mới, thiết bị khởi động lại, thiếu
  quyền), comment rõ lý do từng nhánh.
- `ElderGreetingsScreen.handleReact` là ví dụ mẫu mực: guard chống double-tap + try/catch + rollback-
  safe — nên nhân rộng pattern này ra `EventDetailScreen`.

**Web app (`web/`)**
- **Màu sắc tập trung tuyệt đối đúng rule**: `config/theme.ts` là nguồn hex duy nhất, không có hex
  hardcode rải rác ở các trang đã đọc.
- **Không có `dangerouslySetInnerHTML`, không dùng `any`** ở bất kỳ đâu trong `web/src` (grep toàn
  bộ) — kỷ luật TypeScript và phòng XSS tốt.
- Interceptor refresh token thiết kế tinh tế (giống mobile, xem trên).
- Nén ảnh client-side (thumbnail + full) bằng Canvas trước upload — đúng business rule, giảm băng
  thông.
- Code-splitting theo route triệt để bằng `React.lazy()`.
- **`AdminDashboardPage`** là trang được làm cẩn thận nhất trong web app: `confirm()` trước mọi hành
  động nguy hiểm, disable nút theo từng dòng đang xử lý, tự loại trừ thao tác lên chính tài khoản
  đang đăng nhập, debounce tìm kiếm 400ms.
- `VerifyEmailPage` dùng `ran.current` để chặn StrictMode gọi magic-link-verify (dùng 1 lần) 2 lần —
  chi tiết nhỏ nhưng cho thấy hiểu rõ hệ quả React StrictMode.
- Đã **có ý thức đúng** về rule ẩn thanh toán khỏi elder ở `SettingsPage`/`PlansPage`/`PaymentPage`/
  `TransactionHistoryPage` (đều có check `role==='elder'`) — vấn đề là thực thi chưa triệt để/nhất
  quán (xem mục 3), không phải bỏ sót hoàn toàn về mặt thiết kế.

---

## 3. Những lỗi nghiêm trọng (🔴 Critical)

### BE-1 — Broken Access Control / IDOR mang tính hệ thống trên hầu hết API theo `family_id`

Toàn bộ route dưới `/v1/families/:fid/...` chỉ dùng `requireAuth` (JWT hợp lệ) — **không kiểm tra
`req.user.id` có phải thành viên của `:fid`**, ngoại trừ 2 route trong `family.ts` (đổi vai trò/xoá
thành viên, dùng `requireFamilyAdmin`).

| Endpoint | File:line | Hệ quả |
|---|---|---|
| Memories/Photos `/:fid/memories*` | `memory.ts:11,51,64,83,89,115` | Đọc/xoá kỷ niệm & ảnh gia đình bất kỳ |
| Calendar events `/:fid/events*` | `calendar.ts:129,144,168,191,235,265,285` | Đọc/sửa/xoá sự kiện gia đình bất kỳ |
| Categories/Todos/Invitees | `eventExtras.ts` (toàn bộ 10 route) | Sửa/xoá phân loại, việc, người mời gia đình bất kỳ |
| `GET /:id`, `/:id/members` | `family.ts:70,77` | Xem tên/SĐT/avatar toàn bộ thành viên gia đình bất kỳ |
| `POST /:fid/greetings` | `greeting.ts:72` | Gửi lời chúc giả danh vào gia đình bất kỳ |
| `GET /:fid/widget` | `widget.ts:9` | Xem dữ liệu widget gia đình bất kỳ |
| `GET /:fid/voice-reminder/today` | `voiceReminder.ts:101` | Kích hoạt sinh audio TTS tốn tài nguyên cho gia đình bất kỳ |
| `GET /:fid/subscription`, `/transactions` | `subscription.ts:54,68` | Xem gói cước, **lịch sử giao dịch** gia đình bất kỳ |

**Kịch bản:** User A (không cùng gia đình User B) chỉ cần biết UUID gia đình B — có thể lấy qua ảnh
chụp màn hình, link chia sẻ, hoặc dò `invite_code` 6 ký tự (không giới hạn tốc độ, xem BE-6) rồi
`POST /v1/families/join` — có toàn quyền đọc/ghi/xoá dữ liệu gia đình đó.

**Sửa:** Thêm middleware dùng chung `requireFamilyMember(fid)` áp cho mọi route `/:fid/...`.

### BE-2 — API sức khoẻ/thuốc nhận `user_id`/`id` tuỳ ý không kiểm tra sở hữu

`PUT`/`DELETE /v1/health/medications/:id` (`health.ts:172,197`) tra thẳng theo `id`, **không có
`WHERE user_id=?`** — khác hẳn `PUT /medications/logs/:logId` (dòng 253-264) là route DUY NHẤT có
check `log.user_id !== req.user!.id`. Các `GET /records`, `/records/:date`, `/medications`,
`/medications/today`, `/medications/adherence`, `/medications/logs` lấy `user_id` từ query string
không đối chiếu gia đình (`health.ts:15,30,73,124,205,239`). Client mobile
(`src/services/healthService.ts`) chủ động gửi `user_id` người khác (đúng thiết kế: con cháu quản lý
thuốc ông bà) — ranh giới tin cậy dự kiến là "cùng gia đình" nhưng server không hề kiểm tra.

**Sửa:** Kiểm tra `userId` thuộc cùng gia đình `req.user` trước khi trả/ghi dữ liệu; thêm điều kiện sở
hữu cho PUT/DELETE `/medications/:id`.

### BE-3 — Thanh toán: không xác thực quyền, luôn "thành công" — đang chạy thật ở production

`POST /v1/subscriptions/checkout` (`subscription.ts:27-48`) không kiểm tra `req.user` thuộc
`family_id`, không kiểm tra vai trò, và **luôn** ghi `transactions.status='success'` bất kể
`payment_method` — không gọi cổng thanh toán thật nào. **Xác nhận trên `.env` production thật đang
chạy** (`NODE_ENV=production`, domain thật `api.taido.fun`): `PAYMENT_PROVIDER=mock`. Nghĩa là ngay
lúc này, bất kỳ ai có JWT hợp lệ có thể `POST {family_id: "<uuid bất kỳ>", plan: "family_plus"}` và
nâng bất kỳ gia đình nào (kể cả không phải của mình, do BE-1) lên gói cao nhất miễn phí vĩnh viễn.

**Sửa:** Kiểm tra `family_members.role IN ('admin','member')` đúng `family_id`, chặn `role='elder'`
ở server; chặn khởi động server nếu `PAYMENT_PROVIDER=mock && NODE_ENV=production`.

### BE-4 / WB-1 — Vi phạm trực tiếp nguyên tắc bất biến #2 ("Ông bà không bao giờ thấy thanh toán") — ở cả 3 tầng

`CLAUDE.md` liệt kê đây là 1/5 "nguyên tắc bất biến — KHÔNG được vi phạm";
`rules/security/README.md` nói rõ *"kiểm tra role trước khi render, không chỉ ẩn UI phía client"*.

1. **Backend:** không kiểm tra role trên route subscription/transactions (BE-3).
2. **Web — nghiêm trọng nhất, dễ tái hiện nhất:** `web/src/pages/home/GrandchildHomePage.tsx` (toàn
   file) **không hề kiểm tra `user?.role`**, hiển thị không điều kiện card "Dung lượng lưu trữ" (%
   dùng, tên gói) + nút **"Nâng cấp"** (dòng 204-236). `HomeRedirect` (`App.tsx:74-77`) đưa elder về
   `/elder-home` **chỉ khi vào từ `/`** — nếu tài khoản elder gõ thẳng `/home` (bookmark cũ, link
   cũ, gõ tay), route `/home` (`App.tsx:111`) không có guard theo role → `GrandchildHomePage` render
   đầy đủ thông tin thanh toán ngay lập tức, không cần bypass gì. Đây là vi phạm **dễ xảy ra ngoài ý
   muốn nhất** trong toàn bộ report (không cần chủ đích tấn công, chỉ cần gõ nhầm URL).
   Thêm nữa: `PlansPage`/`TransactionHistoryPage` có check `role==='elder'` để ẩn UI, nhưng
   `useEffect` gọi `subscriptionService.getCurrentSubscription()`/`getTransactions()` chạy **trước**,
   không điều kiện — dữ liệu thanh toán vẫn tải về trình duyệt elder (thấy được qua tab Network) dù
   không hiển thị — đúng kiểu vi phạm câu chữ "không chỉ ẩn UI" mà rule đã cảnh báo trước.
3. **`web/src/components/Layout.tsx:9`** khai báo sẵn `interface NavItem { ...; roles?: string[] }`
   nhưng field `roles` **không bao giờ được dùng** để lọc `navItems` (dòng 29-33) — dead code cho
   thấy tính năng lẽ ra phải có nhưng chưa hoàn thiện.
4. **Mobile** làm đúng nhất (ẩn hẳn `SettingsTab` khỏi navigator khi `isElder`) nhưng `PUT
   /v1/auth/profile` (`auth.ts:277-286`) cho phép tự đổi `role` bất cứ lúc nào không xác thực bổ
   sung — 1 elder có thể tự đặt `role='grandchild'` để mở khoá toàn bộ, xem xong đổi lại.

**Sửa:** Thêm guard role ở server (BE-3); thêm `RequireRole`-guard (đối xứng `RequireAdmin`) cho
`/home`, `/subscription*` trên web, và gate `useEffect` fetch theo role trước khi gọi API; dùng field
`roles` đã khai báo sẵn để lọc menu; tách luồng đổi `role` khỏi `PUT /auth/profile`.

### BE-5 — Upload file không xác thực, không giới hạn kích thước/loại file

`PUT /v1/upload/:filename` (`upload.ts:8-22`) **không có `requireAuth`**, nhận raw body qua
`req.pipe(stream)` (bỏ qua giới hạn `10mb` của `express.json`) → **không giới hạn kích thước**, không
kiểm tra Content-Type. Bảng `upload_tokens` được ghi ở bước presigned nhưng route PUT **không bao giờ
đối chiếu** — cơ chế "presigned" chỉ mang tính hình thức.

**Hệ quả:** Bất kỳ ai (kể cả chưa đăng nhập) PUT được file dung lượng bất kỳ (làm đầy ổ đĩa — DoS)
hoặc loại bất kỳ lên `/static/<filename>` công khai.

**Sửa:** Thêm `requireAuth`, giới hạn kích thước, đối chiếu thật với `upload_tokens`, validate
Content-Type là ảnh.

### WB-2 — Web: nút bật/tắt & xoá thuốc của thành viên khác không giới hạn quyền kể cả ở UI

`web/src/pages/health/MedicationPage.tsx:97-106,276-291` — khi xem lịch thuốc của thành viên khác
(chọn tab thành viên), phần "Hôm nay" có đúng check `isOwnSchedule` để ẩn nút Đã uống/Bỏ qua
(dòng 219-238), **nhưng danh sách thuốc bên dưới hiển thị công tắc bật/tắt và nút xoá (✕) cho MỌI
thành viên, không kiểm tra `isOwnSchedule`**. Kết hợp BE-2 (backend không check ownership), bất kỳ
thành viên gia đình nào có thể vô tình hoặc cố ý **tắt/xoá lịch thuốc huyết áp của Ông/Bà chỉ bằng 1
click**, không cần bypass gì — đây là rủi ro an toàn thực sự cho người dùng cao tuổi, không chỉ là
lỗ hổng lý thuyết.

**Sửa:** Ẩn/khoá nút toggle+xoá khi `!isOwnSchedule` (lý tưởng: chỉ `created_by`/admin gia đình mới
sửa), song song sửa BE-2.

### MB-1 — Widget màn hình chính (tính năng ưu tiên #1 sản phẩm) hoàn toàn chưa tồn tại + dead code lỗi

`docs/project/requirements.md:23-26` yêu cầu widget cập nhật qua push, dùng WorkManager/
BGTaskScheduler. Thực tế:
- `src/widgets/FamilyWidget.tsx` **không được import ở bất kỳ đâu** trong `src/` — component chết,
  không bao giờ render.
- Không có AppWidgetProvider (Android) / WidgetKit extension (iOS) nào trong repo.
- Không có SDK push notification (FCM) nào trong `package.json`; `familyService.registerPushToken()`
  được định nghĩa nhưng **không được gọi ở đâu** — dead code.
- **Nếu `FamilyWidget.tsx` được bật lại nguyên trạng, nó có bug cache-đóng-băng-vĩnh-viễn:**
  (`FamilyWidget.tsx:44-55`) — nếu MMKV đã có cache (chỉ cần 1 field khác null), mọi lần mount sau
  **không bao giờ gọi lại API** — widget sẽ đứng yên ở dữ liệu lần đầu tiên mãi mãi, khác hẳn cách
  `ElderHomeScreen.tsx:78-92` làm đúng (cache chỉ làm initial state, vẫn luôn fetch mới).

**Đánh giá:** Đây là gap lớn nhất về mặt sản phẩm — tính năng được xếp ưu tiên #1 trong tài liệu
nhưng thực chất chưa bắt đầu triển khai phần native, cần lên kế hoạch riêng (không phải patch nhỏ).

### MB-2 — `MemberManagementScreen`: nút "Sao chép mã mời" không sao chép gì cả

`src/screens/settings/MemberManagementScreen.tsx:66-70`:
```js
const handleCopyInviteCode = useCallback(() => {
  if (inviteCode) Alert.alert('Đã sao chép!', `Mã mời "${inviteCode}" đã được sao chép`);
}, [inviteCode]);
```
Không gọi `Clipboard.setString()` (so sánh `CreateFamilyScreen.tsx:79` làm đúng bằng
`@react-native-clipboard/clipboard`). Người dùng thấy thông báo "Đã sao chép!" nhưng dán ra thì rỗng
hoặc nội dung clipboard cũ — bug 100% tái hiện, dễ sửa, nhưng đang **lừa dối người dùng bằng thông
báo giả**.

### MB-3 — `CreateMemoryScreen`: tạo bản ghi kỷ niệm rỗng mồ côi khi upload ảnh thất bại toàn bộ

Luồng: (1) tạo bản ghi memory trên server → (2) upload từng ảnh. Nếu toàn bộ ảnh lỗi (mất mạng giữa
chừng), code throw lỗi nhưng **bản ghi memory rỗng ở bước (1) không được rollback/xoá**. Bấm lại tạo
thêm bản ghi rỗng nữa — Timeline tích luỹ "kỷ niệm" trống không có cách dọn từ UI (app không có nút
xoá memory, chỉ xoá được từng ảnh).

---

## 4. Những lỗi chức năng khác (🟠 High / 🟡 Medium)

### Backend / hạ tầng

| # | Vấn đề | File:line | Mức độ |
|---|---|---|---|
| BE-6 | OTP/đăng nhập không rate-limit, không khoá sau nhiều lần sai (server-side) — có thể SMS-bomb số điện thoại bất kỳ, brute-force 6 số OTP không giới hạn tốc độ. `server/package.json` xác nhận không cài `express-rate-limit`/helmet nào | `auth.ts:88,104,133,157` | 🟠 |
| BE-7 | Production đang chạy `SMS_PROVIDER=console` — **vi phạm trực tiếp** `rules/security/README.md` ("không được bật ở production"). Xác nhận trên `.env` thật: `NODE_ENV=production` + `SMS_PROVIDER=console`. Hệ quả: (a) đăng nhập SĐT không hoạt động cho người dùng thật, (b) nếu log server lộ → toàn bộ OTP mọi tài khoản lộ theo thời gian thực | `server/.env` (thật) | 🔴 (đang ảnh hưởng ngay) |
| BE-8 | `PUT /v1/auth/profile` cho tự đổi `role` không giới hạn, không đồng bộ `family_members.role` | `auth.ts:277-286` | 🟠 |
| BE-9 | CORS `origin:'*', credentials:true` — tổ hợp không hợp lệ theo spec (trình duyệt từ chối gửi credentials với origin wildcard); nên đổi về domain cụ thể | `index.ts:42` | 🟠 |
| BE-10 | Không có input-validation runtime (zod/joi/express-validator) — toàn bộ dùng TypeScript type assertion `as {...}` (không có tác dụng runtime) | toàn bộ `routes/*.ts` | 🟠 |
| BE-11 | Google Sign-In không hoạt động ở production hiện tại: `GOOGLE_CLIENT_ID` rỗng ở `server/.env`, `GOOGLE_WEB_CLIENT_ID` rỗng ở `.env.production` mobile | `server/.env`, `.env.production` | 🟡 |
| BE-12 | Race condition tạo danh mục mặc định: `GET /:fid/categories` SELECT-rồi-loop-INSERT không transaction/lock, `event_categories` không có UNIQUE(family_id, name) → double-tap/2-tab/retry mạng tạo trùng bộ danh mục | `eventExtras.ts:16-25` | 🟡 |
| BE-13 | Pattern `COALESCE(?, cột)` ở nhiều route PUT khiến **không thể xoá 1 trường về NULL có chủ đích** (gửi `field: null` bị giữ nguyên giá trị cũ) | `health.ts:176-193`, `eventExtras.ts:159-163` | 🟡 |
| BE-14 | Test coverage gần như 0: toàn repo chỉ có `__tests__/lunarCalendar.test.ts` | — | 🟠 |
| BE-15 | Tài liệu lệch code: `docs/architecture/overview.md:28` ghi "`@notifee/react-native` chưa cài" nhưng thực tế đã cài + đang dùng ở `ElderHomeScreen.tsx`, `medicationReminderService.ts` | doc vs code | 🟢 |
| BE-16 | Docker: `server/Dockerfile` chạy container ở quyền root (không `USER` non-root) | `server/Dockerfile` | 🟢 |
| BE-17 | Không có audit log cho hành động admin hệ thống (khoá/cấp quyền qua `PATCH /v1/admin/users/:id`) | `admin.ts:106-128` | 🟡 |
| BE-18 | `syncSteps()` phía mobile gọi `POST /health/records/:date/steps` — endpoint **không tồn tại** ở backend; hiện là dead code (chưa nơi nào gọi) nhưng hợp đồng API lệch sẵn, sẽ vỡ 404 khi tính năng bước chân thật được nối | `src/services/healthService.ts:104-106` | 🟡 |

### App di động (`src/`)

| # | Vấn đề | File:line | Mức độ |
|---|---|---|---|
| MB-4 | `JoinFamilyScreen`: deep-link listener bắt stale closure (`useEffect([])`) — `handleJoin` đóng gói state cũ (`isJoining=false`), sự kiện `url` bắn lần 2 (Android redeliver intent / bấm lại link) có thể gọi trùng `POST /families/join` hoặc gọi lại sau khi đã join xong | `JoinFamilyScreen.tsx:64-94` | 🟠 |
| MB-5 | `EventDetailScreen`: toàn bộ thao tác Todo/Invitee (`addTodo`, `toggleTodo`, `removeTodo`, `addInvitee`, `cycleStatus`, `removeInvitee`, `handleDelete`) thiếu `try/catch`; 4 thao tác cập nhật UI lạc quan **không rollback** khi API lỗi → tick "xong" nhưng server vẫn "chưa xong", tự "bật lại" lần load kế tiếp gây mất niềm tin dữ liệu; nút "Thêm" không có `isSubmitting` → double-tap tạo trùng | `EventDetailScreen.tsx:102-198` | 🟠 |
| MB-6 | Khoá OTP sau 3 lần sai chỉ là `useState` cục bộ (không persist) — kill app/mở lại reset về 0 lần, không có tác dụng bảo mật thật nếu backend không tự giới hạn (BE-6) | `OTPVerifyScreen.tsx:44-46,206-216` | 🟡 |
| MB-7 | "Cỡ chữ" (3 mức: normal/large/x-large) chỉ nối dây thật ở 2 màn (`ElderHomeScreen`, `ElderMedicationReminderScreen` dùng `scaledElderFontSize`); các màn Ông bà khác (`StepCounterScreen`, `MedicationManagerScreen`, `SettingsScreen`, `ProfileScreen`, `TimelineScreen`, `JoinFamilyScreen`, `CompleteProfileScreen`, `MemoryDetailScreen`...) chỉ dùng `isElder && styles.elderXxx` (2 mức cứng), bỏ qua lựa chọn cỡ chữ đã chọn — khớp với ghi nhớ nội bộ đã có, xác nhận lại qua code | rải rác nhiều screen | 🟡 (đã biết) |
| MB-8 | `SettingsScreen.handleChangeFontSize` không debounce/huỷ request cũ — bấm nhanh 3 mức liên tiếp, network reorder có thể khiến giá trị lưu trên server không khớp UI | `SettingsScreen.tsx:82-99` | 🟢 |
| MB-9 | Trùng lặp code ~95% giữa `OTPVerifyScreen.tsx` và `EmailOTPVerifyScreen.tsx` — nên rút thành 1 component dùng chung; đã có sai khác nhỏ do trùng lặp (`OTPVerifyScreen` set cứng `email:null, avatar_url:null` khi login dù response có trả) | 2 file | 🟢 |
| MB-10 | Không có UI chuyển đổi giữa nhiều gia đình đã tham gia — `loadMyFamily()` luôn lấy `families[0]`; join nhóm thứ 2 xong không có cách nào truy cập lại nhóm đó | `loadFamily.ts:19-21` | 🟡 |
| MB-11 | `AddEventScreen` hardcode mảng màu hex cho bảng chọn category thay vì định nghĩa trong `theme/colors.ts` | `AddEventScreen.tsx:65-75` | 🟢 |

### Web app (`web/`)

| # | Vấn đề | File:line | Mức độ |
|---|---|---|---|
| WB-3 | `my_role` của gia đình bị "đóng băng" trong `localStorage` (Zustand persist) — khi admin đổi quyền 1 thành viên, trình duyệt thành viên đó **không refetch**, tiếp tục thấy/dùng được nút quản trị (mời/đổi vai trò/xoá) cho tới khi đăng xuất — kết hợp BE-1 (backend không check quyền theo family) thao tác vẫn thực thi thật | `useFamilyStore.ts:22`, chỉ set ở login/create/join, không đâu refetch | 🟠 |
| WB-4 | Race khi verify OTP 2 lần chồng nhau: `handleChange` tự gọi verify mỗi khi đủ 6 số, không check `loading` — sửa lại số cuối khi request đầu chưa xong → gọi verify lần 2, có thể gây điều hướng/side-effect trùng | `OTPPage.tsx:32-39`, `EmailOTPPage.tsx:32-39` | 🟠 |
| WB-5 | `SendGreetingPage`: gửi nhiều người dùng `Promise.all` không rollback — 1 người lỗi giữa chừng khiến `Promise.all` reject toàn bộ dù người trước đã nhận thành công; bấm gửi lại → trùng lời chúc cho người đã nhận | `SendGreetingPage.tsx:60-70` | 🟠 |
| WB-6 | Hàng loạt handler thiếu `try/catch`, lỗi API bị nuốt âm thầm, state lạc quan không rollback: `MemoryDetailPage.handleDelete` (ảnh), `EventDetailPage` (addTodo/applyTemplate/toggleTodo/removeTodo/addInvitee/cycleStatus/removeInvitee/handleDelete), `MedicationPage.handleToggle/handleDelete`, `CalendarPage.handleDelete` | nhiều file, xem báo cáo con | 🟡 |
| WB-7 | `WaterTrackerPage`: cộng nước tính `next = intake + ml` ở client rồi PUT đè giá trị tuyệt đối (không phải cộng dồn server) → mất dữ liệu khi 2 tab/thiết bị cùng cộng gần nhau (lost update) | `WaterTrackerPage.tsx:37-46` | 🟡 |
| WB-8 | Nút "Thêm" (todo/invitee) không có trạng thái loading/disable → double-click tạo bản ghi trùng | `EventDetailPage.tsx:154-158,183-187` | 🟡 |
| WB-9 | Đăng xuất không nhất quán: sidebar (`Layout.tsx:35-40`) đăng xuất ngay không hỏi; `SettingsPage.tsx:17-21` có `confirm()` — 2 logic trùng lặp không refactor chung, hành vi khác nhau tuỳ nơi bấm | 2 file | 🟢 |
| WB-10 | Dead code / có thể là lỗi copy-paste: `navigate(user?.role === 'elder' ? '/create-family' : '/create-family')` — 2 nhánh giống hệt nhau, điều kiện vô nghĩa | `CreateFamilyPage.tsx:25` | 🟢 |
| WB-11 | `Modal.tsx` không có focus trap — Tab thoát ra ngoài modal khi đang mở, ảnh hưởng accessibility (đặc biệt quan trọng với người dùng elder dùng hỗ trợ bàn phím) | `components/Modal.tsx` | 🟢 |
| WB-12 | Vài magic number rải rác (`goal * 1.5`, debounce 300ms/400ms lặp lại nhiều nơi) dù đã có sẵn hạ tầng `config/constants.ts` (`LIMITS`) để gom lại | `WaterTrackerPage.tsx:38`, `SearchEventsPage.tsx:41`, `AdminDashboardPage.tsx:76` | 🟢 |

---

## 5. Những vấn đề về UX

- **Xoá dữ liệu không thể khôi phục + không nhất quán xác nhận**: không có soft-delete ở backend
  (mục 8-Database) nên mọi action xoá (ảnh, kỷ niệm, sự kiện, thuốc) phụ thuộc hoàn toàn vào client
  có hỏi confirm hay không — hiện không đồng nhất giữa các màn (vd đăng xuất WB-9), rủi ro người
  dùng (đặc biệt elder, dễ bấm nhầm) xoá nhầm vĩnh viễn.
- **Race/lost-update để lại UI sai lệch âm thầm** (MB-5, WB-6, WB-7): người dùng thấy trạng thái
  "đã xong"/"đã cộng nước" trên máy mình nhưng dữ liệu server khác — không có thông báo lỗi nào xuất
  hiện, chỉ phát hiện khi load lại → gây mất niềm tin vào ứng dụng, đặc biệt tệ với dữ liệu sức khoẻ.
- **Thông báo giả** (MB-2: "Đã sao chép!" nhưng không sao chép gì) — vi phạm nguyên tắc cơ bản
  "thông báo phải phản ánh đúng những gì đã xảy ra".
- **Gửi hàng loạt không rõ trạng thái từng phần** (WB-5: gửi lời chúc nhiều người) — lỗi 1 phần bị
  báo thành lỗi toàn bộ, dễ dẫn tới thao tác lặp lại gây trùng.
- Điểm cộng: thông báo lỗi API tiếng Việt rõ ràng, ấm áp (không dùng từ kỹ thuật) — đúng tinh thần
  `Rule/05-ux-ong-ba.md` mục 7 ("ngôn ngữ ấm áp").
- Cỡ chữ elder chưa nối dây đầy đủ (MB-7) là vấn đề UX trực tiếp: người dùng chọn "Cỡ chữ: To" ở Cài
  đặt nhưng phần lớn màn hình khác không đổi gì — trải nghiệm không nhất quán, có thể khiến người
  già nghĩ tính năng "không hoạt động" và bỏ qua nó hoàn toàn.

---

## 6. Những vấn đề về Security

*(Chi tiết đầy đủ từng lỗ hổng nằm ở mục 3/4 — mục này tổng hợp theo khung OWASP-style để dễ tra
cứu.)*

| Hạng mục | Đánh giá |
|---|---|
| Authentication | OTP/JWT hoạt động đúng luồng cơ bản, nhưng **không rate-limit** (BE-6), production đang bật OTP dev-mode thật (BE-7 — 🔴 đang ảnh hưởng) |
| Authorization / Broken Access Control | 🔴 **Nghiêm trọng nhất toàn hệ thống** — thiếu kiểm tra family-membership xuyên suốt (BE-1), thiếu ownership check (BE-2), tự đổi role (BE-8) |
| IDOR | Có ở gần như mọi resource định danh bởi UUID trong URL (BE-1, BE-2) |
| Privilege Escalation | Có — tự đổi `role` (BE-8); `my_role` đóng băng phía client sau khi bị hạ quyền vẫn thao tác được do backend không check lại (WB-3 × BE-1) |
| CSRF | Không dùng cookie nên rủi ro CSRF cổ điển thấp; nhưng cũng không có CSRF token nếu sau này đổi sang cookie-based |
| XSS | Không tìm thấy `dangerouslySetInnerHTML` ở web; nhưng **không có CSP** nào (`web/nginx.conf`) làm mất lớp phòng thủ chiều sâu nếu có XSS phát sinh từ thư viện thứ 3 |
| File Upload | 🔴 Không xác thực, không giới hạn (BE-5) |
| Password/OTP | Không dùng mật khẩu (đúng chủ trương OTP-only); OTP dùng `Math.random()` (không phải CSPRNG) — khuyến nghị OWASP là dùng CSPRNG cho token bảo mật, dù rủi ro thực tế thấp hơn so với thiếu rate-limit |
| Sensitive Data | Token JWT lưu `localStorage` (web, không mã hoá) và MMKV không `encryptionKey` (mobile) — token PII/health data ở dạng đọc được nếu thiết bị/trình duyệt bị truy cập trái phép |
| API Security | Không rate-limit, không helmet/security-header, CORS cấu hình sai kỹ thuật (BE-9) |
| Input Validation | Không có validation runtime (BE-10) — dựa hoàn toàn vào TypeScript compile-time (vô dụng ở runtime) và ràng buộc ENUM của MySQL (chỉ chặn được 1 phần) |
| Output Encoding | React/JSX tự escape mặc định — ổn ở cả 2 client vì không dùng `dangerouslySetInnerHTML` |
| Rate Limit / Brute Force | 🔴 Không có ở bất kỳ endpoint nào (xác nhận qua `package.json` không cài thư viện liên quan) |

---

## 7. Những vấn đề về Performance

- **N+1 query trong cron**: `ensureLogsForUser`/`ensureLogsForAllUsers`
  (`server/src/services/medicationLogs.ts`) lặp `await query()` theo từng `reminder_time` của từng
  thuốc, tuần tự, không batch insert nhiều dòng — chạy mỗi 30 phút, sẽ chậm dần theo số lượng thuốc
  hoạt động.
- **Cron lặp tuần tự theo gia đình**: cron 23:00 (widget) và 08:00 (voice reminder) trong `index.ts`
  dùng `for (const f of families) { await query(...) }` — không song song hoá, cron voice còn gọi
  HTTP ra TTS server trong vòng lặp (có thể chậm/timeout từng cái) → với số gia đình lớn, thời gian
  chạy cron có thể vượt chu kỳ.
- **Thiếu index** cho truy vấn tần suất cao: `medications(user_id, is_active, start_date, end_date)`,
  `medication_logs(user_id, log_date)` — xem chi tiết mục 8-Database.
- `connectionLimit: 10` cố định trong pool MySQL (`config/db.ts:13`) — cần theo dõi/tăng khi traffic
  đồng thời tăng.
- Không có cache (Redis chưa nối, theo `docs/architecture/overview.md`) — mọi GET chạm DB trực tiếp;
  ở quy mô hiện tại (vài trăm–vài nghìn user) chưa phải vấn đề, nhưng cần có kế hoạch trước khi scale.
- Điểm cộng: cả 2 client đã nén ảnh trước khi upload (giảm băng thông đáng kể), web đã code-split
  theo route, mobile đã lazy-load timeline theo trang.

---

## 8. Những vấn đề về Database

1. **Thiếu index** cho các truy vấn tần suất cao (mục 7).
2. **Không có soft-delete** — mọi `DELETE` xoá vĩnh viễn (memories, photos, calendar_events,
   medications, event_categories...). Kết hợp BE-1/BE-2/WB-2, 1 request từ người không liên quan (kể
   cả vô tình do UI không giới hạn — WB-2) có thể xoá vĩnh viễn dữ liệu không có cách khôi phục.
3. **Denormalize không nhất quán**: `families.subscription_plan` trùng `subscriptions.plan` (hiện
   ghi đồng thời ở 1 chỗ nên chưa lệch, nhưng là rủi ro drift); cột `subscriptions.storage_percent`
   được khai báo trong schema nhưng **không bao giờ được ghi** (route tính tại thời điểm đọc) — cột
   chết.
4. **`db/001_schema.sql` (schema Docker dev nhanh) lỗi thời nghiêm trọng** so với
   `server/migrations/*` thật: thiếu `is_admin`, `is_locked`, `visit_logs`, `quantity_total/
   remaining`, `photo_url` (medications); cấu trúc `medication_logs` sai hẳn (`reminder_id` +
   `scheduled_time DATETIME` thay vì `medication_id` + `scheduled_time VARCHAR(10)` + `log_date`);
   enum `event_type`/`recurrence` khác hẳn migration thật → `docker-compose` quick-start theo
   `db/README.md` cho ra DB **không tương thích** với code backend hiện tại.
5. **Race condition** do thiếu UNIQUE(family_id, name) trên `event_categories` (BE-12).
6. Bảng `push_tokens` tồn tại trong schema nhưng **backend không dùng ở đâu cả** (grep xác nhận) —
   bảng chết, chờ tính năng push thật.
7. Điểm cộng: naming nhất quán (snake_case, số nhiều cho bảng), FK có `ON DELETE CASCADE` hợp lý ở
   hầu hết quan hệ cha-con, migration có kỷ luật idempotent tốt.

---

## 9. Những vấn đề về Architecture

- Monolith REST rõ ràng, không over-engineer (không microservices/gRPC không cần thiết) — phù hợp
  quy mô hiện tại, đúng ADR đã ghi.
- Route "mỏng" đúng chủ trương, nhưng **thiếu hẳn 1 tầng middleware authorization dùng chung**
  (không có `requireFamilyMember`/`requireFamilyRole` tái sử dụng) — đây là **nợ kiến trúc**, không
  chỉ là bug lẻ tẻ: nguyên nhân gốc của toàn bộ mục BE-1. Thêm 1 middleware sẽ sửa được hàng chục
  endpoint cùng lúc thay vì sửa từng route riêng.
- 4 module tách biệt rõ ràng (`src/`, `web/`, `server/`, `supertonic/`), đúng ranh giới quy định
  trong `rules/architecture/README.md`.
- Tài liệu (`docs/`, `tasks/`, `logs/`) tổ chức tốt theo mô hình "index only" (CLAUDE.md chỉ chứa
  đường dẫn) — dễ bảo trì bằng AI agent, nhưng có dấu hiệu lệch giữa doc và code (BE-15) — cần quy
  trình cập nhật doc song song khi code đổi.
- Trùng lặp code đáng kể giữa 2 client cho cùng 1 luồng (OTP phone vs email trên mobile — MB-9; 2
  logic logout trên web — WB-9) — dấu hiệu thiếu rút component/hook dùng chung trong nội bộ từng
  client (khác với việc *không* trộn 2 frontend theo đúng rule).

---

## 10. Danh sách bug (tổng hợp, sắp theo mức độ)

| Mức độ | ID | Bug | File |
|---|---|---|---|
| 🔴 | BE-1 | IDOR toàn hệ thống trên API theo `family_id` | nhiều route |
| 🔴 | BE-2 | Sửa/xoá thuốc & xem hồ sơ sức khoẻ người khác không kiểm tra sở hữu | `health.ts` |
| 🔴 | BE-3 | Thanh toán không xác thực quyền, luôn thành công (đang chạy thật) | `subscription.ts` |
| 🔴 | BE-4/WB-1 | Elder thấy thanh toán/dung lượng qua `/home` (web) — vi phạm nguyên tắc bất biến | `GrandchildHomePage.tsx` |
| 🔴 | BE-5 | Upload file không xác thực/giới hạn | `upload.ts` |
| 🔴 | BE-7 | Production đang chạy OTP dev-mode (`SMS_PROVIDER=console`) | `server/.env` |
| 🔴 | WB-2 | Web: nút bật/tắt/xoá thuốc thành viên khác không giới hạn quyền | `MedicationPage.tsx` |
| 🔴 | MB-1 | Widget màn hình chính chưa tồn tại + dead code cache-đóng-băng | `FamilyWidget.tsx` |
| 🔴 | MB-2 | "Đã sao chép" giả — không copy vào clipboard | `MemberManagementScreen.tsx` |
| 🟠 | BE-6 | Không rate-limit OTP/login | `auth.ts` |
| 🟠 | BE-8 | Tự đổi role không giới hạn | `auth.ts` |
| 🟠 | BE-9 | CORS cấu hình sai kỹ thuật | `index.ts` |
| 🟠 | BE-10 | Thiếu input validation runtime | toàn backend |
| 🟠 | BE-14 | Test coverage ~0% | — |
| 🟠 | MB-3 | Memory rỗng mồ côi khi upload ảnh lỗi toàn bộ | `CreateMemoryScreen.tsx` |
| 🟠 | MB-4 | Stale closure deep-link → join trùng | `JoinFamilyScreen.tsx` |
| 🟠 | MB-5 | Thiếu try/catch + rollback ở Todo/Invitee | `EventDetailScreen.tsx` |
| 🟠 | WB-3 | `my_role` đóng băng sau khi bị đổi quyền | `useFamilyStore.ts` |
| 🟠 | WB-4 | Race verify OTP 2 lần | `OTPPage.tsx` |
| 🟠 | WB-5 | Gửi lời chúc hàng loạt không rollback → trùng | `SendGreetingPage.tsx` |
| 🟡 | BE-11,12,13,17,18 | Google Sign-In lỗi prod, race category mặc định, COALESCE-null, thiếu audit log, endpoint bước chân lệch hợp đồng | xem mục 4 |
| 🟡 | MB-6,7,10 | Khoá OTP client-only, cỡ chữ chưa nối đủ, không đổi được gia đình đang xem | xem mục 4 |
| 🟡 | WB-6,7,8 | Thiếu try/catch nhiều nơi, lost-update nước uống, thiếu debounce nút thêm | xem mục 4 |
| 🟢 | còn lại | Xem đầy đủ ở mục 4 (BE-15,16; MB-8,9,11; WB-9,10,11,12) | — |

---

## 11. Danh sách cải tiến đề xuất (không phải bug, nhưng nên làm)

- Tách 1 middleware `requireFamilyMember`/`requireFamilyRole` dùng chung ở backend — vừa sửa BE-1
  vừa là nền tảng để thêm các rule phân quyền tương lai mà không phải sửa từng route.
- Thêm lớp validation runtime (zod khuyến nghị — hợp với TypeScript sẵn có) cho toàn bộ `req.body`.
- Gộp `OTPVerifyScreen`/`EmailOTPVerifyScreen` (mobile) thành 1 component tham số hoá.
- Gộp 2 logic đăng xuất trên web thành 1 hook `useLogout()` dùng chung, thống nhất có/không confirm.
- Hoàn thiện `roles` field đã khai báo sẵn trong `NavItem` (web) để lọc menu theo role thay vì chỉ
  dựa vào từng trang tự check.
- Chuẩn hoá pattern try/catch + rollback cho thao tác lạc quan (optimistic update) — đã có pattern
  mẫu tốt ở `ElderGreetingsScreen.handleReact` (mobile) và `MedicationPage.handleLog` (web), chỉ cần
  nhân rộng.
- Đồng bộ lại `db/001_schema.sql` với migration thật, hoặc bỏ hẳn file này và dùng thẳng migration
  cho cả luồng dev nhanh — tránh 2 nguồn sự thật.
- Thêm CSP tối thiểu vào `web/nginx.conf`; cân nhắc bật `encryptionKey` cho MMKV mobile.
- Thêm cảnh báo khởi động server (giống cảnh báo `PUBLIC_BASE_URL` localhost đã có) cho tổ hợp cấu
  hình nguy hiểm: `NODE_ENV=production` + (`SMS_PROVIDER=console` hoặc `PAYMENT_PROVIDER=mock`).
- Cập nhật lại `docs/architecture/overview.md` cho khớp việc `@notifee/react-native` đã được cài.

---

## 12. Checklist còn thiếu (so với tài liệu yêu cầu của chính dự án)

- [ ] Middleware kiểm tra family-membership dùng chung (bắt buộc trước khi thêm user thật quy mô lớn).
- [ ] Rate-limit cho toàn bộ endpoint auth/OTP.
- [ ] Cổng thanh toán thật (MoMo) thay `PAYMENT_PROVIDER=mock` trước khi tính phí người dùng thật.
- [ ] SMS provider thật thay `console` trên production (đang chặn đăng nhập SĐT thật ngay bây giờ).
- [ ] Native widget thật (Android AppWidgetProvider / iOS WidgetKit) + push notification (FCM) —
      tính năng ưu tiên #1 sản phẩm, hiện chưa có gì thật ngoài mô phỏng trong app.
- [ ] Test tự động cho luồng authorization (regression test cho chính các lỗ hổng ở mục 3, để không
      tái diễn sau khi sửa).
- [ ] Index cho `medications`/`medication_logs` theo truy vấn thực tế.
- [ ] CSP/security header cho web; mã hoá storage cho mobile.
- [ ] Đồng bộ `db/001_schema.sql` ↔ migration thật.
- [ ] Nối dây "Cỡ chữ" đầy đủ cho toàn bộ màn hình elder (đã có hạ tầng, còn thiếu áp dụng).
- [ ] Guard theo role cho `/home`, `/subscription*` trên web (đối xứng `RequireAdmin`).
- [ ] Cơ chế soft-delete (ít nhất cho photos/memories) trước khi mở rộng người dùng — hiện xoá vĩnh
      viễn kết hợp với lỗ hổng quyền truy cập là rủi ro mất dữ liệu không thể cứu vãn.

---

## 13. Điểm tổng thể (thang 0–10)

| Tiêu chí | Điểm | Ghi chú |
|---|---|---|
| Logic nghiệp vụ | 6/10 | Domain logic (Âm lịch, recurrence, thuốc) rất tốt; authorization logic (ai được làm gì) gần như thiếu hoàn toàn |
| UI | 7/10 | Cả 2 client có design system riêng biệt đúng rule, không hardcode màu tràn lan, elder UI tuân thủ khá tốt các tiêu chí cỡ chữ/nút to (mobile) |
| UX | 6/10 | Thông báo lỗi tốt, nhưng nhiều race/optimistic-update không rollback gây UI "nói dối" người dùng; cỡ chữ elder chưa nối đủ |
| Performance | 6/10 | Ổn ở quy mô hiện tại; N+1 query trong cron + thiếu index sẽ lộ rõ khi scale |
| Security | **2/10** | Broken access control hệ thống + payment bypass + prod OTP misconfig đang chạy thật — quyết định điểm tổng thể thấp |
| Architecture | 7/10 | Ranh giới module rõ, route mỏng đúng chủ trương; thiếu 1 tầng middleware authorization dùng chung |
| Database | 6/10 | Schema hợp lý, migration kỷ luật tốt; thiếu index quan trọng, file schema dev lỗi thời, thiếu soft-delete |
| Frontend (chung) | 6.5/10 | Cả 2 client có nhiều pattern tốt (refresh-token, nén ảnh, code-split) nhưng thiếu nhất quán xử lý lỗi/race giữa các màn |
| Backend | 6/10 | Code sạch, comment tốt; thiếu validation layer + rate limit + authorization |
| Maintainability | 7/10 | Comment tiếng Việt giải thích why rất tốt, tài liệu có cấu trúc; test coverage ~0% kéo điểm xuống |
| Scalability | 5/10 | Kiến trúc cho phép mở rộng nhưng cron tuần tự/N+1/thiếu cache sẽ là nút thắt sớm (~1.000-10.000 user) |
| Code Quality | 6/10 | DRY/KISS khá tốt ở business logic; thiếu validation runtime, còn trùng lặp code giữa OTP-phone/OTP-email (mobile) và 2 logic logout (web) |

**Điểm tổng thể (ưu tiên Security/Logic vì đây là app quản lý dữ liệu gia đình + sức khoẻ người cao
tuổi):** khoảng **5.0/10** — nền tảng kỹ thuật và tư duy domain tốt, nhưng **chưa sẵn sàng cho người
dùng thật ở quy mô rộng** cho tới khi nhóm lỗ hổng broken-access-control (BE-1, BE-2) và các cấu
hình production đang chạy sai (BE-3/BE-7) được xử lý.

---

## 14. Kế hoạch ưu tiên sửa lỗi (Critical → Low)

1. 🔴 **[BE-7]** Đổi `SMS_PROVIDER` production sang nhà cung cấp SMS thật — **đang chặn đăng nhập
   người dùng thật ngay bây giờ**, ưu tiên tuyệt đối, có thể xử lý độc lập trong ngày (chỉ đổi env).
2. 🔴 **[BE-1]** Thêm middleware `requireFamilyMember` dùng chung, áp cho toàn bộ route `/:fid/...`.
3. 🔴 **[BE-2]** Thêm kiểm tra sở hữu/cùng-gia-đình cho toàn bộ route `/v1/health/*`.
4. 🔴 **[BE-3 + WB-1/BE-4]** Thêm kiểm tra quyền (thuộc gia đình + không phải elder) cho route
   subscription/checkout ở server; chặn `PAYMENT_PROVIDER=mock` khi `NODE_ENV=production`; thêm
   guard role cho `/home` và `/subscription*` trên web.
5. 🔴 **[BE-5]** Thêm `requireAuth` + giới hạn kích thước/loại file + đối chiếu `upload_tokens` thật
   cho `PUT /v1/upload/:filename`.
6. 🔴 **[WB-2]** Ẩn/khoá nút bật-tắt/xoá thuốc của thành viên khác trên web (song song với BE-2).
7. 🟠 **[MB-2]** Sửa `Clipboard.setString()` thật ở `MemberManagementScreen` — rất dễ, đang lừa người
   dùng bằng thông báo giả.
8. 🟠 **[BE-6]** Thêm rate-limit (`express-rate-limit`) cho `/auth/otp/*`, `/auth/email/*`,
   `/auth/google`, `/auth/token/refresh`.
9. 🟠 **[BE-8]** Tách luồng đổi `role` khỏi `PUT /auth/profile`, hoặc validate/xác nhận chặt hơn.
10. 🟠 **[MB-4, MB-5, WB-3, WB-4, WB-5]** Sửa các race condition/stale-state ở cả 2 client (deep-link
    join trùng, thiếu try/catch+rollback Todo/Invitee, `my_role` đóng băng, verify OTP trùng, gửi
    lời chúc hàng loạt không rollback).
11. 🟠 **[BE-10]** Thêm validation layer runtime (zod/joi) cho request body của mọi route ghi dữ liệu.
12. 🟠 **[4.2 web / 4.3 mobile]** Thêm CSP tối thiểu cho `web/nginx.conf`; cân nhắc `encryptionKey`
    cho MMKV mobile.
13. 🟠 **[BE-4 mục db]** Đồng bộ `db/001_schema.sql` với `server/migrations/*` (hoặc bỏ file này).
14. 🟠 **[BE-11 index]** Thêm index `medications(user_id, is_active, start_date, end_date)` và
    `medication_logs(user_id, log_date)`.
15. 🟠 **[BE-14]** Bổ sung test cho luồng auth + authorization (regression test cho chính mục 3).
16. 🟡 **[BE-12]** Thêm UNIQUE (family_id, name) cho `event_categories` hoặc transaction/lock khi
    seed mặc định.
17. 🟡 **[MB-1]** Quyết định roadmap rõ ràng cho Widget màn hình chính (ưu tiên #1 sản phẩm nhưng
    chưa có native module thật) — không sửa nhanh được, cần lên kế hoạch riêng.
18. 🟡 **[MB-7]** Hoàn thiện nối dây "Cỡ chữ" cho các màn Ông bà còn lại.
19. 🟢 Các mục còn lại ở mục 4/10 — dọn dần theo chu kỳ bảo trì thường xuyên (trùng lặp code, magic
    number, audit log admin, dead code, v.v.).

---

## Phạm vi đã đọc (coverage — để biết giới hạn tin cậy của report này)

- **Backend:** 100% route (`auth`, `family`, `memory`, `calendar`, `eventExtras`, `greeting`,
  `health`, `prescription`, `subscription`, `widget`, `upload`, `admin`, `track`, `voiceReminder`),
  100% middleware, 100% service (`medicationLogs`, `emailService`, `prescriptionParser`,
  `ttsService`), 100% utils (`dateUtils`, `holidays`, `lunarCalendar`, `recurrence`, `todoTemplates`),
  `config/db.ts`, `index.ts`, `scripts/migrate.ts`, toàn bộ 11 file migration, `db/001_schema.sql`,
  2 seed file (lướt), `Dockerfile`, `docker-compose.cloudflared.yml`, `.env` **thật đang chạy**
  (chỉ đọc tên biến + độ dài, không trích xuất giá trị bí mật).
- **App di động:** toàn bộ `services/*.ts`, `store/*.ts`, `navigation/AppNavigator.tsx`, phần lớn
  screens theo 4 tính năng cốt lõi + onboarding + settings + subscription (danh sách đầy đủ trong
  báo cáo con), `theme/colors.ts`, `utils/lunarCalendar.ts`, root `App.tsx`/`index.js`. Chưa đọc sâu:
  ~15 screen phụ (WaterTracker, BMI, PrescriptionReview, PermissionScreen, PhotoViewer...).
- **Web app:** toàn bộ `services/*.ts`, `store/*.ts`, `App.tsx` (routing), phần lớn `pages/*` theo
  từng tính năng, `components/Layout.tsx`, `config/theme.ts`, `nginx.conf`, `vite.config.ts`. Chưa
  đọc sâu: 1 vài component trình bày thuần (`Card`, `Badge`, `EmptyState`, `Spinner`, `Charts`).
- **Chưa review trong phạm vi lần này:** `supertonic/` (TTS server — chỉ xem cấu trúc thư mục, không
  đọc `server.mjs`), native code Android/iOS (`android/`, `ios/`) ngoài việc xác nhận thiếu widget
  extension, chi tiết styling/CSS không ảnh hưởng logic.
