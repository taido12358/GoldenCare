# Các lỗ hổng đã khắc phục — 2026-08-22

> Đối chiếu với `review/REVIEW.md` (báo cáo review gốc). Ký hiệu finding giữ nguyên (BE-x/DB-x/
> MB-x/WB-x). Toàn bộ thay đổi đã qua `tsc --noEmit` (server, mobile, web) sạch lỗi và `eslint`
> (web + các file mobile đã sửa) không phát sinh lỗi mới.

## 🔴 Critical — đã sửa

| Finding | Thay đổi | File |
|---|---|---|
| BE-1 (IDOR toàn hệ thống) | Thêm middleware `requireFamilyMember`/`requireFamilyRole` dùng chung, áp cho toàn bộ route `/:fid/...` (memories, calendar events, categories/todos/invitees, family detail/members, greetings, widget, voice-reminder, subscription/transactions). Thêm cả kiểm tra chéo `:eid` thuộc đúng `:fid` (route todos/invitees) và `:mid` thuộc đúng `:fid` (route photos) — trước đây chỉ chặn được ở tầng family, chưa chặn được việc chèn id sự kiện/kỷ niệm của gia đình khác. | `middleware/auth.ts`, `routes/memory.ts`, `calendar.ts`, `eventExtras.ts`, `family.ts`, `greeting.ts`, `widget.ts`, `voiceReminder.ts`, `subscription.ts` |
| BE-2 (sức khoẻ/thuốc không kiểm tra sở hữu) | Thêm hàm `sameFamily()`/`assertAccessToUser()` — mọi route nhận `user_id` (query/body) giờ kiểm tra người gọi cùng gia đình với `user_id` đó. `PUT`/`DELETE /medications/:id` giờ tra thuốc trước, kiểm tra `sameFamily` rồi mới cho sửa/xoá. Áp dụng tương tự cho `prescriptions/scan|confirm|:scanId`. | `routes/health.ts`, `routes/prescription.ts` |
| BE-3 (thanh toán không xác thực, luôn thành công) | `POST /subscriptions/checkout` giờ kiểm tra người gọi là `admin`/`member` của đúng `family_id`, chặn `role='elder'`. Nếu `payment_method='mock'` mà `NODE_ENV=production` → trả 503 (chặn cứng, không cho "thành công miễn phí" chạy thật trên production). | `routes/subscription.ts` |
| BE-4/WB-1 (Ông bà thấy thanh toán) | **Backend**: chặn role ở checkout (xem BE-3). **Web**: thêm route guard `RequireNotElder` cho `/home`, `/subscription`, `/subscription/payment`, `/subscription/history`; `GrandchildHomePage` tự vệ thêm (không fetch/không render khi `role='elder'`); `PlansPage`/`TransactionHistoryPage` không còn gọi API trước khi kiểm tra role (trước đây dữ liệu vẫn tải về dù không hiển thị); `Layout.tsx` áp dụng lại field `roles` (trước đây khai báo nhưng không dùng). | `web/src/App.tsx`, `GrandchildHomePage.tsx`, `PlansPage.tsx`, `TransactionHistoryPage.tsx`, `components/Layout.tsx` |
| BE-5 (upload không xác thực) | `PUT /v1/upload/:filename` giờ yêu cầu đăng nhập, đối chiếu thật với bản ghi `upload_tokens` (file tồn tại, chưa hết hạn, đúng người tạo), giới hạn 15MB (cả header lẫn đếm byte thực nhận), chỉ nhận `Content-Type: image/*`. Cập nhật client (mobile `photoService.ts`, web 4 nơi gọi upload) để gửi kèm `Authorization` — gom 4 bản sao chép trên web thành 1 hàm dùng chung `uploadService.ts`. | `routes/upload.ts`, `routes/memory.ts` (thêm `upload_tokens.created_by`), `src/services/photoService.ts`, `web/src/services/uploadService.ts` (mới) + 4 trang gọi nó |
| WB-2 (web: sửa/xoá thuốc người khác không giới hạn) | Ẩn nút bật/tắt + xoá thuốc khi đang xem lịch thuốc của thành viên khác (chỉ hiện badge trạng thái, không tương tác được); thêm try/catch + rollback khi API lỗi. | `web/src/pages/health/MedicationPage.tsx` |
| MB-1 phần dễ sửa | `FamilyWidget.tsx` là dead code chưa từng render — không sửa cache-bug của file chết (ưu tiên thấp hơn, cần quyết định roadmap có làm widget OS thật hay không trước). *(chưa sửa — xem mục "Chưa xử lý")* | — |
| MB-2 (Clipboard giả) | Gọi `Clipboard.setString(inviteCode)` thật trước khi hiện thông báo "Đã sao chép!". | `src/screens/settings/MemberManagementScreen.tsx` |

## 🟠 High — đã sửa

| Finding | Thay đổi |
|---|---|
| BE-6 (không rate-limit OTP/login) | Thêm middleware rate-limit tự viết (không cần thêm dependency — phù hợp deploy 1 instance trên mini PC), khoá theo IP **và** theo phone/email. Áp cho `/otp/request`, `/otp/verify`, `/email/request`, `/email/verify`, `/email/verify-link`, `/google`, `/token/refresh`. Thêm `app.set('trust proxy', 1)` để `req.ip` đúng khi chạy sau Cloudflare Tunnel. |
| BE-7 (OTP dev-mode ở production) | Không đổi được `.env` thật (cần tài khoản nhà cung cấp SMS thật — nằm ngoài phạm vi sửa code). Đã thêm cảnh báo lớn khi khởi động server nếu `NODE_ENV=production` mà `SMS_PROVIDER≠esms` hoặc `PAYMENT_PROVIDER=mock`, để không bị bỏ sót lần nữa. **Cần vận hành đổi `SMS_PROVIDER` trong `.env` production trước khi có người dùng thật.** |
| BE-8 (tự đổi role tự do) | `PUT /auth/profile`: chỉ cho đổi `role` **trước khi** tham gia gia đình nào; sau khi đã vào ≥1 gia đình, đổi role bị từ chối (400). Nhân tiện sửa luôn 1 bug liên quan: trước đây thiếu field `role`/`font_size` trong body sẽ **âm thầm reset** về `'grandchild'`/`'normal'` (dùng `?? 'default'` thay vì COALESCE) — giờ dùng COALESCE đúng, giữ giá trị cũ nếu không gửi. |
| BE-9 (CORS sai spec) | Bỏ `credentials:true` (app không dùng cookie), thêm `CORS_ALLOWED_ORIGINS` (.env) để giới hạn origin ở production, mặc định mở cho dev. |
| MB-4 (stale closure JoinFamilyScreen) | Dùng ref pattern (`handleJoinRef`, giống `OTPVerifyScreen`) để listener deep-link luôn gọi bản `handleJoin` mới nhất — chặn gọi trùng `POST /families/join` khi sự kiện `url` bắn 2 lần. |
| Security headers | Thêm `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` ở backend; thêm đầy đủ CSP + các header trên ở `web/nginx.conf` (trước đây không có header bảo mật nào). |
| OTP CSPRNG + không cho nhiều mã cùng hợp lệ | Đổi `Math.random()` → `crypto.randomInt()`; mỗi lần phát OTP/email-code mới sẽ vô hiệu hoá mã cũ chưa dùng của cùng số/email. |

## 🟡 Medium — đã sửa

| Finding | Thay đổi |
|---|---|
| BE-12 (race tạo danh mục mặc định) | `INSERT` → `INSERT IGNORE` + migration thêm `UNIQUE(family_id, name)` trên `event_categories`. |
| DB thiếu index | Migration `012_security_hardening.sql` thêm index `medications(user_id, is_active, start_date, end_date)`, `medication_logs(user_id, log_date)`, `family_members(user_id)`. |
| DB-4 (`db/001_schema.sql` lỗi thời) | Viết lại hoàn toàn `db/001_schema.sql` cho khớp **thật** với 12 migration hiện có; viết lại `db/002_seed.sql` theo đúng cột mới (trước đây dùng cột không tồn tại: `family_members.nickname`, `subscriptions.storage_percent`, `calendar_events.use_lunar/recur_yearly`, `medication_logs.reminder_id`, bảng `widget_states` số nhiều...). Phát hiện thêm 1 bug: `db/docker-compose.yml` trỏ volume vào `./migrations/001_schema.sql` — thư mục `migrations/` không tồn tại trong `db/`, mount này chưa từng chạy đúng — đã sửa lại đường dẫn. |

## Chưa xử lý trong đợt này (đề xuất làm tiếp)

Các mục Medium/Low còn lại trong `REVIEW.md` **không phải lỗ hổng bảo mật** (là bug UX/race-condition/
code quality thông thường) nên chưa đụng tới trong đợt sửa bảo mật này, để tránh rủi ro thay đổi diện
rộng ngoài phạm vi yêu cầu:

- MB-1: Widget màn hình chính chưa có native module thật (cần quyết định roadmap riêng, không phải
  "sửa lỗi" mà là xây tính năng mới).
- MB-3, MB-5, MB-6, MB-7, MB-8, MB-9, MB-10, MB-11 (mobile), WB-3, WB-4, WB-5, WB-6, WB-7, WB-8, WB-9,
  WB-10, WB-11, WB-12 (web) — race condition/thiếu try-catch/UX/trùng lặp code không liên quan trực
  tiếp tới lỗ hổng bảo mật hay quyền truy cập.
- Mã hoá MMKV (`encryptionKey`) phía mobile — cần thêm native dependency (`react-native-keychain` hoặc
  tương đương) để lưu key an toàn, không thể verify build/chạy thật trong môi trường review này nên
  không tự ý đổi — khuyến nghị làm riêng, có build + test trên thiết bị thật.
- `GOOGLE_CLIENT_ID`/`GOOGLE_WEB_CLIENT_ID` rỗng — cần cấu hình Google Cloud Console thật, không phải
  việc sửa code.
- Vá lỗi N+1 query trong cron (`medicationLogs.ts`, cron 23:00/08:00) — thuộc phần Performance/
  Scalability, không phải lỗ hổng bảo mật, để riêng cho đợt tối ưu hiệu năng.

## Việc cần làm phía vận hành (không phải code)

1. **Đổi `SMS_PROVIDER` trên `server/.env` production** sang nhà cung cấp SMS thật (vd `esms`) —
   hiện đăng nhập bằng SĐT không hoạt động cho người dùng thật và OTP đang lộ qua log server.
2. Khi sẵn sàng thu phí thật: nối `PAYMENT_PROVIDER` với cổng thanh toán thật (MoMo) — hiện checkout
   bị chặn cứng ở production cho tới khi có cổng thật (đây là thay đổi **có chủ đích** để tránh phát
   hành "miễn phí" ngoài ý muốn).
3. Chạy migration mới: `cd server && npm run migrate` (hoặc `migrate:prod` sau khi build) để áp
   `012_security_hardening.sql` lên CSDL đang chạy.
4. Nếu dùng `CORS_ALLOWED_ORIGINS`, đặt trong `.env` production thành domain web thật (vd
   `https://app.taido.fun`) để giới hạn CORS thay vì mở cho mọi origin.
