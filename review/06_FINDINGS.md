# 06 — FINDINGS (GoldenCare audit, 2026-10-05 · fixes applied 2026-10-05)

## Bản vá đã áp dụng (2026-10-05)
Các finding sau đã được sửa trong codebase. Đã chạy thật (Node 20.20.2): server `tsc` sạch, `npm test` 141/141, web `npm run build` thành công. **Chưa** có test tích hợp với MySQL thật. Lỗi lint web `BMIPage.tsx:460` là có sẵn từ trước.

| Finding | Trạng thái | File đã sửa |
|---|---|---|
| F-001 (P0) | **FIXED** | `subscription.ts` (+`effectivePlanLimits`), `family.ts` (`assertFamilyHasRoom`) |
| F-002 (P1) | **FIXED** | `memory.ts` (ownership check trước DELETE, affectedRows guard) |
| F-003 (P1) | **FIXED** | `familyGroups.ts` (CASE WHEN chỉ trả invite_code cho group_admin / branch admin) |
| F-004 (P1) | **FIXED** | `utils/reminderTimes.ts` (mới), `prescription.ts` (validate), `medicationLogs.ts` (parseReminderTimes + per-drug isolation) |
| F-005 (P1) | **FIXED** | `family.ts` (trả `missed` trong dashboard), `ElderHomePage.tsx` (`allTaken = taken===total`), `GrandchildHomePage.tsx` (hiển thị missed) |
| F-006 (P1) | **FIXED** | `webPush.ts` (PushPayload mở rộng tag/renotify/requireInteraction), `notify.ts` (pushOptionsForType), `sw.js` (badge cố định, renotify=true mặc định) |
| F-007 (P2) | **FIXED** | `family.ts` dashboard (lọc `is_private=0`, kiểm tra `share_health`) |
| F-008 (P2) | **FIXED** | `family.ts` dashboard (`todayISO()` thay `toISOString().slice(0,10)`) |
| F-009 (P2) | **FIXED** | `family.ts` dashboard (trả `elders[]` thay `LIMIT 1`, giữ `elder` cho backwards compat) |
| F-010 (P2) | **FIXED** | `health.ts` checkin (validate status, rate-limit, trả `recipients`) + `ElderHomePage.tsx` (hiển thị "không có con cháu nhận" khi recipients=0) |
| F-012 (P2) | **FIXED** | `memory.ts` search (subquery COUNT thay cột không tồn tại) |
| F-014 (P2) | **FIXED** | `family.ts` DELETE members/me (archive gia đình khi thành viên cuối rời) |
| F-015 (P2) | **FIXED** | `family.ts` DELETE members/me (thu hồi group_members) |
| F-016 (P2) | **FIXED** | `memory.ts` DELETE (kiểm tra owner/admin trước khi xoá) |
| F-022 (P2) | **FIXED** | `auth.ts` refresh token (DELETE+INSERT trong transaction, kiểm affectedRows) |
| F-023 (P2) | **FIXED** | `otpService.ts` (`isOtpGlobalLocked`), `auth.ts` phone/email verify |
| F-024 (P2) | **FIXED** | `emailService.ts` (`isEmailEnabled` trả false khi console ở production) |
| F-027 (P2) | **PATCH READY — CHƯA MERGE** | nhánh `fix/migration-ledger` (`scripts/migrate.ts`). Chưa thử với MySQL thật; entrypoint lặp migrate đến khi thành công nên lỗi sẽ chặn API khởi động — cần thử trên bản sao DB trước khi merge |

## Xác minh trên VPS production (2026-10-06, chỉ đọc)
- **F-011 → CONFIRMED.** MySQL chạy UTC (`@@global.time_zone=SYSTEM`, `NOW()`=`UTC_TIMESTAMP()`) trong khi VPS/`db.ts` dùng +07:00. Bảng `email_otp_codes` trên production: `expires_at - created_at` = **430 phút** (đáng lẽ 10). **Đã sửa riêng OTP/magic-link** (hạn tính bằng `NOW() + INTERVAL 10 MINUTE`, có test hồi quy); **chưa sửa** gốc rễ (đồng bộ múi giờ toàn hệ thống): các cột ghi `NOW()` rồi đọc qua mysql2 vẫn lệch 7 giờ khi hiển thị (vd `health_status_at`), và `refresh_tokens.expires_at` (JS) vẫn dài hơn 7 giờ. Cần quyết định + thử trên bản sao DB (kế hoạch 4.1).
- **F-001 → hiệu chỉnh.** Production đặt `PAYMENTS_ENABLED=1` (không phải mặc định tắt như báo cáo giả định) nên bản vá `effectivePlanLimits` **không có tác dụng ở production** (chỉ áp khi thanh toán tắt). Dữ liệu hiện tại: 12 gia đình, 25 người dùng, gói: basic 8, premium 1, family_plus 3, **không có gói free**; nhóm lớn nhất 12 thành viên. Cột `subscriptions.plan` mặc định vẫn `free` (hạn mức 1 thành viên), nên **gia đình tạo mới** sẽ bị chặn thêm thành viên cho tới khi nâng gói — cần quyết định sản phẩm (D1): giữ paywall này hay cấp hạn mức beta độc lập với `PAYMENTS_ENABLED`.
- **Đã xác nhận ổn:** bản vá `79409f0` chạy thành công lúc 09:40:21 (autodeploy), 5 container healthy; `EMAIL_PROVIDER=smtp` (F-024 không còn rủi ro cấu hình); backup `02:00` hằng ngày chạy (đã có file ngày 06/10; vẫn chỉ nằm trên VPS — F-028 còn nguyên); disk 17%.
- **Chưa đặt `OPENROUTER_API_KEY`** → quét đơn thuốc bằng ảnh và TTS qua OpenRouter đang tắt (xem ADR-0015).

**Chưa sửa trong lần này:** F-011 (timezone MySQL — cần xác minh trước), F-017 (SSRF scan-image), F-018 (validateUploadedUrl), F-019 (quota thật), F-020 (ảnh đơn thuốc qua /static), F-021 (access token TTL), F-025/026 (TTS cache, parser), F-028 (backup offsite), F-029 (error monitoring), F-030 (CI gate), F-031…F-047 (P3 backlog).

---

> **Phương pháp & giới hạn bằng chứng — ĐỌC TRƯỚC.**
> Máy audit **không có Node.js, git, MySQL, Docker** (đã dò `PATH`, `Program Files`, `AppData`, Laragon, nvm, scoop — không thấy). Vì vậy **không có test/build/lint/audit nào được chạy và không có finding nào được tái hiện động**. Mọi finding bên dưới dựa trên **đọc code + đọc schema/migration + đọc cấu hình deploy**.
>
> Ý nghĩa nhãn trạng thái trong báo cáo này:
> - `CONFIRMED` = code path được chứng minh hoàn toàn bằng việc đọc code (logic tất định, không phụ thuộc môi trường). **Chưa chạy thật.**
> - `LIKELY` = rất có khả năng đúng nhưng phụ thuộc cấu hình/hành vi thư viện/dữ liệu production mà repo không chứng minh được.
> - `NEEDS_VERIFICATION` = giả thuyết có cơ sở, cần chạy kiểm chứng (cách kiểm chứng ghi trong mục *Reproduction*).
> - `FALSE_POSITIVE` = đã xem xét và loại trừ (liệt kê ở cuối).
>
> Không có secret thật nào được in ra báo cáo. Secret phát hiện trong thư mục làm việc: `SECRET DETECTED — REDACTED` (xem I-03).

**Tổng:** P0 = 1 · P1 = 5 · P2 = 24 · P3 = 17 · INFO = 6 (47 findings có mức độ + 6 INFO).

Quy ước mức độ theo yêu cầu: P0 chặn beta; P1 nên sửa trước beta; P2 sửa sớm; P3 có thể sau beta.

---

# P0 — CRITICAL

## F-001 [P0] Gói Free giới hạn **1 thành viên** trong khi thanh toán bị TẮT ở production ⇒ gia đình không thể mời/tạo ông bà
- **Status:** CONFIRMED (code path) · dữ liệu production **NEEDS_VERIFICATION** (nếu vận hành viên đã tự nâng gói bằng SQL thì không bị chặn)
- **File:** `server/src/routes/subscription.ts:17-22` (`free.maxMembers: 1`), `server/src/routes/family.ts:82-91` (`assertFamilyHasRoom`), `family.ts:114` (join), `server/src/routes/pairing.ts:40` (tạo tài khoản ông bà), `family.ts:63` & `familyGroups.ts:197` (`INSERT INTO subscriptions (id, family_id)` → plan mặc định `'free'`), `server/src/config/features.ts:9-10` (production: thanh toán TẮT mặc định), `subscription.ts:102-105` (checkout trả 503 khi tắt), `server/src/routes/calendar.ts:392-407` (gói free chỉ 3 sự kiện/tháng)
- **Description:** Mọi gia đình mới có `subscriptions.plan='free'`. `assertFamilyHasRoom` chặn khi `COUNT(members) >= PLAN_META[plan].maxMembers`; với `free` là 1. Người tạo gia đình đã chiếm 1 chỗ ⇒ **mọi lần join bằng mã mời và mọi lần "Thêm ông bà" đều trả 400** "Gia đình đã đạt tối đa 1 thành viên". Đồng thời production tắt thanh toán (`PAYMENTS_ENABLED` mặc định false, `.env.production.example` ghi `# PAYMENTS_ENABLED=0`) nên **không có đường nâng gói**. Web quảng cáo "Miễn phí: 1 thành viên" (`web/src/config/constants.ts:23-25`) — tức đây là hành vi *có chủ đích* của gói trả phí, nhưng **mâu thuẫn trực tiếp với kế hoạch "bản ra mắt miễn phí"** (`server/src/config/features.ts:4-6`).
- **Impact:** Beta 10–50 gia đình: không gia đình nào có thể có >1 người ⇒ sản phẩm (kết nối con cháu ↔ ông bà) **không dùng được**. Chặn toàn bộ luồng cốt lõi (join family, pairing elder, check-in tới con cháu, dashboard).
- **Evidence:** đọc code các file trên; không có nhánh `if (!PAYMENTS_ENABLED) bỏ qua giới hạn` nào trong `assertFamilyHasRoom`.
- **Reproduction (cần môi trường):** đăng nhập user A → `POST /v1/families {name}` → `POST /v1/families/:fid/elders {name:"Bà"}` ⇒ kỳ vọng 400 "tối đa 1 thành viên". Hoặc user B `POST /v1/families/join {invite_code}` ⇒ 400.
- **Recommended fix:** Quyết định sản phẩm trước: (a) khi `!PAYMENTS_ENABLED` coi mọi gia đình có hạn mức "beta" (vd = `family_plus`: 12 thành viên, 50GB, sự kiện không giới hạn) trong `assertFamilyHasRoom`, `EVENT_LIMITS` và dung lượng; hoặc (b) migration đặt `plan='premium'` cho gia đình beta. Thêm test tích hợp "tạo gia đình → thêm 2 thành viên".

---

# P1 — HIGH

## F-002 [P1] `DELETE /families/:fid/memories/:mid` xoá **file ảnh/audio của gia đình khác** và trừ dung lượng gia đình mình
- **Status:** CONFIRMED (code path) · cần biết UUID kỷ niệm đích
- **File:** `server/src/routes/memory.ts:387-408` (SELECT ảnh/audio **chỉ theo `memory_id`** ở 388-396; `DELETE ... AND family_id=?` ở 397; trừ quota `fid` ở 398-401; `unlink` ở 402-406)
- **Description:** `requireFamilyMember` chỉ xác thực người gọi thuộc `:fid` (gia đình của chính họ). Các câu SELECT lấy `photos`, `memory_audio`, tổng dung lượng **không lọc `family_id`**. Nếu `:mid` thuộc gia đình B: `DELETE FROM memories WHERE id=? AND family_id=<A>` xoá **0 dòng**, nhưng code vẫn (1) trừ `storage_used_bytes` của **A** bằng dung lượng ảnh của B, (2) `fs.unlink` **toàn bộ file** ảnh/thumbnail/audio của kỷ niệm B. Dòng DB của B còn nguyên ⇒ ảnh vỡ vĩnh viễn.
- **Impact:** Phá dữ liệu xuyên gia đình (mất ảnh không khôi phục được nếu chưa backup) + thao túng hạn mức dung lượng (gói trả phí). Khả năng khai thác thực tế: UUID kỷ niệm của nhánh khác **lộ ngay trong danh sách kỷ niệm phạm vi `group`** (`GET /:fid/memories` trả `m.id` của kỷ niệm nhánh khác cùng dòng họ) — nên thành viên một nhánh có thể xoá ảnh của nhánh khác.
- **Evidence:** đọc code; không có kiểm tra `affectedRows` sau DELETE.
- **Reproduction:** A (thuộc gia đình FA, cùng dòng họ với FB) lấy `id` của kỷ niệm `group` do FB tạo từ `GET /v1/families/FA/memories` → `DELETE /v1/families/FA/memories/<id>` ⇒ kỳ vọng 200 và file ảnh trong `uploads/` biến mất, `GET /static/<file>` → 404, ảnh vẫn nằm trong DB của FB.
- **Recommended fix:** Chỉ SELECT/DELETE/unlink sau khi xác nhận `memories.id=? AND family_id=?` tồn tại (404 nếu không); chỉ tính `freed` và `unlink` khi `affectedRows===1`; làm cả thao tác trong 1 transaction.

## F-003 [P1] Lộ **mã mời của mọi nhánh** cho bất kỳ thành viên nào trong dòng họ ⇒ vượt rào cách ly giữa các nhánh
- **Status:** CONFIRMED (code path)
- **File:** `server/src/routes/familyGroups.ts:97-130` (SELECT `f.invite_code` ở dòng 115), `server/src/middleware/auth.ts:127-152` (`requireGroupAccess` cho phép **mọi thành viên của bất kỳ nhánh** trong dòng họ), `server/src/routes/family.ts:104-126` (`/join`)
- **Description:** `GET /v1/family-groups/:gid/families` liệt kê mọi nhánh kèm `invite_code`. Quyền gọi chỉ cần là thành viên của **một** nhánh trong dòng họ. Sau đó người này `POST /v1/families/join` bằng mã của nhánh khác và trở thành `member` của nhánh đó — **không cần sự đồng ý của admin nhánh**.
- **Impact:** Vô hiệu ADR-0011/0012 (nội dung phạm vi `family` và dữ liệu sức khoẻ ông bà chỉ chia sẻ cross-nhánh khi ông bà **chủ động** bật `health_share_scope='group'`). Sau khi join, người này đọc ký ức riêng, lịch riêng, thuốc/sức khoẻ ông bà (`sameFamily`) của nhánh đó. Vi phạm quyền riêng tư dữ liệu sức khoẻ.
- **Evidence:** đọc code; `requireGroupRole` chỉ áp cho `/stats` và `POST /:gid/families`, **không** áp cho `GET /:gid/families`.
- **Reproduction:** user ở nhánh FA gọi `GET /v1/family-groups/<gid>/families` ⇒ response có `invite_code` của FB; `POST /v1/families/join {invite_code:<FB code>}` ⇒ 200 `member_role:"member"` (khi chưa vướng F-001).
- **Recommended fix:** bỏ `invite_code` khỏi response trừ khi `req.groupRole==='group_admin'` hoặc người gọi là admin của chính nhánh đó; cân nhắc mã mời có hạn dùng/duyệt join.

## F-004 [P1] `POST /health/prescriptions/:scanId/confirm` không validate `reminder_times` ⇒ **một dòng thuốc hỏng làm sập cron sinh log/đánh dấu bỏ lỡ liều của TẤT CẢ người dùng**
- **Status:** CONFIRMED (code path)
- **File:** `server/src/routes/prescription.ts:64-97` (dòng 86-90: `JSON.stringify(m.reminder_times ?? [])`, không qua `validateMedicationInput`), `server/src/services/medicationLogs.ts:24-27` & `53-56` (`for (const t of times)` / `JSON.parse`), `server/src/routes/health.ts:227-230`, `server/src/routes/calendar.ts:185`, `server/src/index.ts:244-258` (cron 30 phút)
- **Description:** `POST /medications` và `PUT /medications/:id` có `validateMedicationInput`, nhưng đường "xác nhận đơn thuốc quét" thì **không**. Gửi `medications:[{medication_name:"x",start_date:"2026-10-05",reminder_times:{"a":1}}]` (hoặc `"abc"`, `5`) lưu được vào cột JSON. Sau đó `mysql2` trả object/chuỗi/số: `for..of` trên object/số ném `TypeError`, `JSON.parse('abc')` ném `SyntaxError`. `ensureLogsForAllUsers` **không bắt lỗi theo từng thuốc** ⇒ lỗi nổi lên `try/catch` của cron ⇒ **cron bỏ dở cho mọi người**, và `markOverdueAsMissedWithDetails` + `notifyMissedDoses` (cùng khối try) **không chạy** ⇒ không ai nhận cảnh báo "bỏ lỡ liều" cho tới khi dòng hỏng bị xoá. Đồng thời `GET /health/medications`, `/medications/today`, `calendar-dots` của người có dòng đó trả 500.
- **Impact:** Suy giảm toàn hệ thống của vòng chăm sóc (an toàn) chỉ bằng 1 request của 1 thành viên hợp lệ (hoặc 1 dữ liệu lỗi từ OCR/AI).
- **Reproduction:** tạo scan (`POST /v1/health/prescriptions/scan` với `raw_text`) → `POST /v1/health/prescriptions/<scanId>/confirm` với `reminder_times` là object → chờ cron `*/30` hoặc gọi `GET /v1/health/medications` ⇒ 500; log `[CRON MEDICATION ERROR]`.
- **Recommended fix:** dùng chung `validateMedicationInput` cho confirm; bọc xử lý **từng thuốc** trong try/catch (bỏ qua + log thuốc hỏng) ở `ensureLogsForUser/AllUsers`; chuẩn hoá `reminder_times` về `string[]` hợp lệ khi đọc.

## F-005 [P1] "Liều bỏ lỡ" bị hiển thị/đọc thành **"đã uống đủ thuốc"** (giao diện ông bà, trợ lý, widget dashboard con cháu)
- **Status:** CONFIRMED (code path)
- **File:** `web/src/pages/home/ElderHomePage.tsx:148` (`allTaken = total>0 && !next`) & `:223-224` ("Hôm nay ông bà đã uống đủ thuốc rồi ạ. Giỏi quá!"), `server/src/services/todaySummary.ts:54-55` (`next = pending[0]`), `server/src/services/assistant/answer.ts:79-81`, `web/src/pages/home/GrandchildHomePage.tsx:659-697` (màu xanh khi `pending===0`, dòng 687), `server/src/routes/family.ts:338-344` (API dashboard **không trả `missed`**)
- **Description:** Sau ân hạn 2 giờ cron đổi `pending→missed`. Khi không còn `pending`, `next=null` ⇒ ông bà thấy thẻ xanh "đã uống đủ thuốc… Giỏi quá!" dù có liều `missed`; trợ lý trả lời y hệt khi hỏi thuốc kế tiếp; widget dashboard của con cháu hiển thị `taken/total liều đã xác nhận` **màu xanh (`text-success`) vì `pending==0`** mà không đề cập `missed`. Ngoài ra ông bà **không có nút ghi nhận liều uống muộn** trên màn Hôm nay (chỉ `next`=pending) — phải vào trang Thuốc.
- **Impact:** Báo sai an toàn y tế: ông bà được khen "đủ thuốc" khi đã bỏ lỡ; con cháu nhìn dashboard thấy xanh trong khi trang `ElderCare`/thông báo lại báo "chưa uống" — 2 màn mâu thuẫn. Vi phạm kỳ vọng "phân biệt chưa xác nhận / chưa uống / đã uống".
- **Evidence:** các trang `ElderCarePage`, `MemberProfilePage`, `GroupEldersTodayPage` **có** xử lý `missed` (dòng 175-183 / 149-157 / 125-133) ⇒ bug nằm riêng ở 3 chỗ trên.
- **Reproduction:** tạo thuốc 08:00, không bấm; sau 10:30 mở `/elder-home` ⇒ thẻ xanh "đã uống đủ"; mở dashboard con cháu ⇒ `0/1 liều đã xác nhận` màu xanh, không thấy "bỏ lỡ".
- **Recommended fix:** `allTaken` chỉ khi `taken === total`; nếu có `missed` hiển thị "Có liều chưa uống" + cho phép ghi nhận uống muộn; trả `missed` trong `/dashboard` và đổi màu; sửa câu trả lời trợ lý.

## F-006 [P1] Service worker dùng **chung một `tag`** cho mọi thông báo đẩy ⇒ thông báo "Gọi cho tôi" bị **thay thế im lặng** bởi thông báo sau
- **Status:** CONFIRMED (code path; hành vi `tag`/`renotify` theo đặc tả Notifications API)
- **File:** `web/public/sw.js:15-16` (`tag: payload.tag || 'golden-memories'`, `renotify:false`), `:14,26` (đọc `payload.data.url`), `server/src/services/webPush.ts:77` (payload chỉ có `title/body/url`, **không** có `tag`, `renotify`, `requireInteraction`, `data`)
- **Description:** Server không gửi `tag` ⇒ mọi push dùng tag `golden-memories`; thông báo mới **thay thế** thông báo cũ cùng tag và, vì `renotify=false`, **không rung/không âm thanh**. Chuỗi "ông bà bấm *Gọi cho tôi*" → ngay sau đó "ông bà đã uống thuốc" (hoặc lời chúc) sẽ nuốt mất cảnh báo khẩn. Ngoài ra `url` ở top-level bị bỏ qua (`data.url` luôn rỗng) nên bấm thông báo luôn mở `/`.
- **Impact:** Cảnh báo "call_me"/"assistant_alert" có thể không được con cháu để ý — rủi ro an toàn của tính năng cốt lõi.
- **Reproduction:** đăng ký push trên 1 trình duyệt; từ tài khoản ông bà gửi `POST /health/checkin {status:'call_me'}` rồi đánh dấu uống thuốc ⇒ chỉ còn 1 thông báo (nội dung "đã uống thuốc"), lần thứ hai không có âm.
- **Recommended fix:** server gửi `tag` riêng theo loại/đối tượng (vd `care-<elderId>-<type>`), `renotify:true`, `requireInteraction:true` + `urgency:'high'` cho `call_me/assistant_alert`; sửa SW đọc `payload.url`.

---

# P2 — MEDIUM

## F-007 [P2] `GET /families/:fid/dashboard` lộ **sự kiện riêng tư** và **bỏ qua `share_health`**
- **Status:** CONFIRMED · **File:** `server/src/routes/family.ts:346-351` (truy vấn `calendar_events` không lọc `is_private`/`created_by`), `:328-333,335-344,356-358` (trả `health_status`, `last_active_at`, số liều thuốc của ông bà **không kiểm tra `users.share_health`**)
- **Impact:** tiêu đề sự kiện `is_private=1` của một thành viên hiện cho mọi thành viên gia đình (mâu thuẫn quy tắc đã vá ở `calendar.ts:312-326`); ông bà đã **tắt chia sẻ sức khoẻ** vẫn bị lộ trạng thái/thuốc/lần hoạt động cho cả nhà (mâu thuẫn `today.ts:33-35`, `family.ts:174-177`, ADR-0010).
- **Reproduction:** A tạo sự kiện `is_private:true` trong 7 ngày tới; B (cùng gia đình) `GET /v1/families/:fid/dashboard` ⇒ `upcoming_event.title` của A. Ông bà `PUT /auth/me/health-sharing {share:false}` ⇒ dashboard vẫn trả `health_status`.
- **Fix:** dùng `getOccurrences(fid, userId, ...)` cho sự kiện; áp `share_health` (và `health_share_scope`) giống `today.ts`.

## F-008 [P2] Dashboard dùng **ngày UTC** (`toISOString`) và `CURDATE()` của MySQL ⇒ sai 7 giờ mỗi đêm (00:00–07:00 giờ VN)
- **Status:** CONFIRMED · **File:** `server/src/routes/family.ts:337` (`new Date().toISOString().slice(0,10)`), `:347-349` (`CURDATE()`), đối chiếu `server/src/utils/dateUtils.ts:12-15` (chính repo ghi nhận MySQL Docker chạy UTC) & mọi route khác dùng `todayISO()`.
- **Impact:** từ 00:00–07:00 VN widget "Thuốc hôm nay" hiển thị số liệu **của hôm qua** (hoặc "chưa có lịch thuốc"); "sự kiện sắp tới" lệch ngày.
- **Fix:** dùng `todayISO()` và tham số ngày thay cho `CURDATE()`.

## F-009 [P2] Dashboard chọn **ông/bà tuỳ ý** khi gia đình có nhiều ông bà, và **không khai triển sự kiện lặp**
- **Status:** CONFIRMED · **File:** `server/src/routes/family.ts:328-333` (`WHERE role='elder' LIMIT 1`, không `ORDER BY`), `:346-351` (chỉ `solar_date BETWEEN` — không `expandOccurrences`; sinh nhật/giỗ lặp hằng năm biến mất từ năm thứ 2; sự kiện `visibility_scope='group'` của nhánh khác cũng bị bỏ)
- **Impact:** "Multiple grandparents" chỉ thấy 1 người (không xác định); sự kiện lặp/giỗ không lên widget (chính repo đã từng vá lỗi y hệt cho cron widget, `index.ts:163-168`).
- **Fix:** trả danh sách `elders[]`; dùng `getOccurrences`.

## F-010 [P2] Check-in 3 trạng thái: giá trị lạ → `healthy`; luôn trả `sent:true`; không rate-limit; trạng thái cũ vẫn xanh
- **Status:** CONFIRMED · **File:** `server/src/routes/health.ts:556` (`status` không hợp lệ ⇒ `'healthy'`), `:588` (`sent:true` bất kể có người nhận hay không; `notifyOtherFamilyMembers` nuốt lỗi, `utils/notify.ts:85-94`), `:548` (comment "rate-limit 1/30p" **không có cài đặt**), `web/src/pages/home/ElderHomePage.tsx:179` ("Con cháu đã nhận được thông báo rồi ạ" cố định), `web/src/pages/home/GrandchildHomePage.tsx:642-662` (nhãn xanh "Báo khỏe" dù đã "chưa cập nhật N ngày")
- **Impact:** (1) payload sai/typo của client (`"Call_me"`) âm thầm thành "khỏe"; (2) gia đình chưa có con cháu nào (xem F-001) hoặc push/thông báo lỗi nhưng ông bà vẫn được báo "đã nhận"; (3) spam thông báo; (4) con cháu thấy "Báo khỏe" màu xanh của 6 ngày trước.
- **Fix:** 400 với status lạ; trả `recipients` thật và UI chỉ khẳng định khi `>0`; rate-limit 1/giờ/ông bà (cho phép `call_me` vượt); đổi màu/nhãn khi quá 24h.

## F-011 [P2] Lệch múi giờ giữa JS (`+07:00`) và MySQL (UTC) ⇒ **OTP/magic-link/upload token sống ~7 giờ thay vì 10/15 phút**; mốc `NOW()` hiển thị lùi 7 giờ
- **Status:** LIKELY / **NEEDS_VERIFICATION** (phụ thuộc cấu hình MySQL production và cách `mysql2.execute` tuần tự hoá `Date`)
- **File:** `server/src/config/db.ts:16` (`timezone:'+07:00'` chỉ ảnh hưởng phía client), `server/docker-compose.cloudflared.yml:17-28` (MySQL không đặt `TZ`/`default-time-zone`), `server/src/routes/auth.ts:178,247-248` (`expires_at` là `Date` JS), `server/src/services/otpService.ts:19` & `auth.ts:282-284` (so sánh `expires_at > NOW()`), `server/src/routes/memory.ts:609` (upload token), `server/src/routes/health.ts:568` (`health_status_at=NOW()` kiểu DATETIME), `middleware/auth.ts:17` (`last_active_at=NOW()`), `server/src/utils/dateUtils.ts:12-15` (repo tự ghi nhận MySQL Docker chạy UTC)
- **Description:** `expires_at` (JS `Date`) được tuần tự hoá theo `+07:00` (giờ tường VN) nhưng MySQL phiên UTC diễn giải chuỗi đó là UTC ⇒ `expires_at` thực lớn hơn 7 giờ. So với `NOW()` (UTC) ⇒ mã còn hạn ~7h10p. Chiều ngược lại, giá trị ghi bằng `NOW()` (UTC) khi đọc bằng `mysql2 timezone:'+07:00'` bị hiểu là giờ VN ⇒ `health_status_at`, `last_active_at` hiển thị **sớm hơn thật 7 giờ**. Chỗ duy nhất tác giả chủ động xử lý là `pairing_tokens` (`routes/pairing.ts:78-84`).
- **Impact:** nếu đúng: cửa sổ khả dụng của OTP/magic link dài gấp ~40 lần mô tả "10 phút" (vẫn bị chặn bởi 5 lần thử/mã); thời điểm "Báo khoẻ lúc …" sai 7 giờ.
- **Verification:** trên DB production chạy `SELECT @@global.time_zone,@@session.time_zone,NOW(),UTC_TIMESTAMP();` rồi yêu cầu 1 OTP và `SELECT expires_at, NOW() FROM email_otp_codes ORDER BY id DESC LIMIT 1;` — chênh lệch ≈ 10 phút (đúng) hay ≈ 7h10p (lệch).
- **Fix:** đặt `default-time-zone='+07:00'` (hoặc `SET time_zone` mỗi kết nối) **hoặc** luôn so sánh/ghi bằng cùng một nguồn (JS↔JS hoặc SQL↔SQL, vd `DATE_ADD(NOW(), INTERVAL 10 MINUTE)`).

## F-012 [P2] `GET /families/:fid/memories/search` truy vấn **cột không tồn tại** `m.photo_count`
- **Status:** CONFIRMED (static) · **File:** `server/src/routes/memory.ts:215` (`SELECT … m.photo_count FROM memories m`); không migration nào thêm cột `photo_count` (grep `server/migrations/*.sql`, `db/*.sql` — chỉ có subquery alias ở `memory.ts:104,194` và `yearInReview.ts:37`).
- **Impact:** mọi truy vấn tìm kiếm có `q` ⇒ MySQL `ER_BAD_FIELD_ERROR` ⇒ 500 (route dành cho command palette).
- **Fix:** thay bằng subquery `(SELECT COUNT(*) FROM photos …) AS photo_count`. Thêm test với DB thật.

## F-013 [P2] Kỷ niệm `visibility_scope='group'` của nhánh khác **hiện trong danh sách nhưng mở chi tiết/bình luận → 404**
- **Status:** CONFIRMED · **File:** `server/src/routes/memory.ts:60-125` (list gồm `OR visibility_scope='group' …`), `:226-229` & `:495-507` (`_memoryRow` ép `m.family_id=?`), `:275-289`, `:292-332`, `:342-379` (reaction/comment cũng ép `family_id`)
- **Impact:** tính năng "ký ức cả dòng họ" hỏng ở phía nhánh khác (bấm vào là 404); đồng thời là nguồn UUID cho F-002.
- **Fix:** `_memoryRow` cho phép `OR (visibility_scope='group' AND family_group_id=…)`; quy định rõ quyền ghi.

## F-014 [P2] Admin duy nhất rời gia đình ⇒ **gia đình mồ côi nhưng mã mời vẫn hoạt động**
- **Status:** CONFIRMED · **File:** `server/src/routes/family.ts:230-251` (comment nói "rời = xoá gia đình" nhưng code chỉ `DELETE FROM family_members`)
- **Impact:** toàn bộ ảnh/ký ức/lịch còn nguyên, người cầm mã mời cũ (họ hàng, thành viên đã rời…) join vào trở thành `member` (không có admin) và đọc hết lịch sử; không ai quản trị/xoá được. (Khác với `DELETE /auth/me` ở `auth.ts:508-526` có xoá gia đình khi là thành viên duy nhất.)
- **Fix:** thực sự xoá/lưu trữ gia đình (và file) khi người cuối cùng rời, hoặc vô hiệu mã mời.

## F-015 [P2] Rời/xoá khỏi gia đình **không thu hồi** `group_members` ⇒ giữ quyền cấp dòng họ
- **Status:** LIKELY · **File:** `server/src/routes/family.ts:230-268` (không đụng `group_members`), `server/src/middleware/auth.ts:127-152` (`requireGroupAccess` chấp nhận chỉ cần có dòng `group_members`)
- **Impact:** người đã bị xoá khỏi mọi nhánh nhưng còn `group_members` (đặc biệt `group_admin` tự tạo) vẫn xem `GET /family-groups/:gid`, danh sách nhánh **kèm mã mời (F-003)**, thống kê, và tạo nhánh mới.
- **Fix:** thu hồi `group_members` khi không còn thuộc nhánh nào của dòng họ (hoặc kiểm tra `family_members.status/active`).

## F-016 [P2] Thao tác phá huỷ **không kiểm tra vai trò/chủ sở hữu** (mọi thành viên, kể cả ông bà)
- **Status:** CONFIRMED · **File:** `memory.ts:387` (xoá cả kỷ niệm), `memory.ts:465` (xoá ảnh của người khác), `calendar.ts:507-513` (xoá/sửa sự kiện công khai của người khác), `eventExtras.ts:85-89` (xoá phân loại), `health.ts:282-328` (sửa/xoá thuốc của **bất kỳ** người nào cùng gia đình còn chia sẻ — gồm ông bà khác và người lớn khác)
- **Impact:** ông bà bấm nhầm hoặc 1 thành viên xấu xoá sạch ký ức/lịch/thuốc; thuốc của người này bị người khác (không phải người chăm sóc được chỉ định) chỉnh sửa → rủi ro an toàn.
- **Fix:** chỉ chủ nội dung hoặc `admin` được xoá/sửa; thuốc chỉ `admin`/`member` (không phải `elder`) hoặc chính chủ; xoá mềm.

## F-017 [P2] `POST /health/prescriptions/scan-image` — **SSRF mù** + ảnh đơn thuốc (dữ liệu sức khoẻ) gửi bên thứ ba
- **Status:** LIKELY (chỉ bật khi có `OPENROUTER_API_KEY`; `.env` cục bộ để trống) · **File:** `server/src/routes/prescription.ts:101-128`, `server/src/services/visionOcr.ts:56-63` (`fetch(imageUrl)` với URL do client cung cấp; không whitelist host/giao thức, không giới hạn kích thước `arrayBuffer`)
- **Impact:** user đăng nhập bất kỳ (chỉ cần `user_id` = chính mình) khiến server gọi `http://127.0.0.1:7788`, `http://mysql:3306`, endpoint metadata nội bộ…; nội dung phản hồi được **chuyển tiếp sang OpenRouter** (không trả về người gọi nhưng lộ qua lỗi/kết quả); tải file khổng lồ vào RAM. Ngoài ra ảnh đơn thuốc luôn rời hệ thống sang nhà cung cấp AI — cần ghi trong Chính sách quyền riêng tư/PDPD.
- **Fix:** chỉ chấp nhận URL bắt đầu bằng `${PUBLIC_BASE_URL}/static/` và **đọc file từ `uploads/`**; giới hạn kích thước/timeout; đối chiếu `image_url` với `upload_tokens` của chính người gọi.

## F-018 [P2] URL ảnh/thuốc do client tự khai **không kiểm tra**; xoá thuốc/ảnh gỡ file theo `basename(url)`
- **Status:** CONFIRMED (code) · **File:** `memory.ts:411-453` (`original_url`/`thumbnail_url` lưu nguyên), `memory.ts:20-24` (`path.basename(url)` ⇒ `unlink`), `health.ts:236-257,308-327` (`photo_url` thuốc; `DELETE` unlink theo `new URL(url).pathname`)
- **Impact:** đặt `original_url=https://<host>/static/<uuid-file-của-người-khác>.jpg` rồi xoá ảnh/thuốc ⇒ xoá file của người khác (cần biết tên file — `/static` công khai nên người **đã rời nhóm** vẫn giữ URL cũ, xem F-020). Cũng cho phép nhúng URL ngoài (theo dõi IP thành viên khi họ xem ảnh), khác với route audio đã whitelist `${BASE_URL}/static/` (`memory.ts:519`).
- **Fix:** chỉ chấp nhận `${PUBLIC_BASE_URL}/static/<uuid>.<ext>` đã có trong `upload_tokens` của chính người gọi; chỉ `unlink` file thuộc sở hữu bản ghi.

## F-019 [P2] Hạn mức dung lượng dựa vào `file_size_bytes` do **client tự khai**; có thể lấp đầy ổ đĩa
- **Status:** CONFIRMED · **File:** `memory.ts:422-447` (tin `file_size_bytes`), `routes/upload.ts:47-72` (giới hạn 15MB/file nhưng không gắn vào quota), `memory.ts:29,598-612` (120 presigned/10 phút/IP, mỗi token PUT lại nhiều lần trong 15 phút)
- **Impact:** khai `0` byte nhưng tải 15MB ⇒ qua mặt mô hình thu phí theo dung lượng; 1 user đăng nhập có thể ghi hàng GB/giờ lên VPS dùng chung với MySQL (log/ổ đầy ⇒ sập). Không có quota theo người dùng/IP cho upload.
- **Fix:** lấy kích thước thật từ `fs.stat` khi gắn ảnh, hoặc ghi vào `upload_tokens` lúc PUT xong và đối chiếu; quota theo user/giờ; giới hạn tổng ổ đĩa + cảnh báo.

## F-020 [P2] Mọi upload (ảnh gia đình, **ảnh đơn thuốc**, audio, giọng nhắc) phục vụ **công khai không xác thực** tại `/static`
- **Status:** CONFIRMED · **File:** `server/src/index.ts:104-112` (`express.static(uploadsDir)`), `prescription.ts:35,56,103` (`image_url` đơn thuốc cũng nằm trong `/static`)
- **Impact:** URL là "capability" (UUID) — không thể thu hồi: bất kỳ ai có URL (thành viên cũ, log, tin nhắn chuyển tiếp) xem được ảnh gia đình/đơn thuốc **vĩnh viễn**, kể cả sau khi rời/bị xoá khỏi gia đình. Ảnh đơn thuốc là dữ liệu sức khoẻ nhạy cảm (PDPD).
- **Fix:** phục vụ qua route có xác thực/ký URL hạn ngắn (`/media/:id?sig=`), tách đơn thuốc khỏi `/static`, xoá ảnh đơn thuốc sau khi parse xong.

## F-021 [P2] Token lưu `localStorage`; access token **7 ngày**, refresh **tới 365 ngày**; đăng xuất **không thu hồi access token**
- **Status:** CONFIRMED · **File:** `web/src/store/useAuthStore.ts:28-31` (persist `gm-auth` vào localStorage), `server/src/routes/auth.ts:28-29,67-69` (`JWT_EXPIRES_IN` mặc định 7d; không `jti`/danh sách thu hồi), `.env.production.example:33-35` (`REFRESH_TOKEN_EXPIRES_DAYS=365`), `auth.ts:470-473` (logout chỉ xoá refresh token), `middleware/auth.ts:51-78`
- **Impact:** XSS (dù CSP `script-src 'self'` giảm rủi ro) lấy được token dùng 7 ngày; sau khi bấm Đăng xuất, access token bị đánh cắp vẫn dùng được tối đa 7 ngày (chỉ chặn khi tài khoản bị khoá). Thiết bị dùng chung giữ phiên 1 năm.
- **Fix:** access token 15–30 phút + refresh xoay vòng; lưu refresh trong cookie `HttpOnly; Secure; SameSite=Strict` (web); thêm `jti`/`token_version` để thu hồi khi logout/đổi quyền.

## F-022 [P2] Xoay vòng refresh token **không nguyên tử** + web coi 401 là "đăng xuất" ⇒ mở 2 tab có thể văng hết phiên
- **Status:** LIKELY · **File:** `server/src/routes/auth.ts:359-386` (SELECT → DELETE → INSERT, token cũ không dùng lại được, không có thời gian ân hạn/phát hiện tái sử dụng), `web/src/services/api.ts:19-52` (`refreshPromise` chỉ dedupe **trong một tab**; 4xx ⇒ `logout()`), `web/src/store/useAuthStore.ts:35-42` (đăng xuất đồng bộ giữa các tab qua `storage`)
- **Impact:** 2 tab (hoặc PWA + tab) cùng hết hạn access token và cùng refresh ⇒ tab thứ hai nhận 401 ⇒ `logout()` ⇒ **cả hai tab bị đăng xuất**. Ông bà dùng PWA + trình duyệt dễ gặp ⇒ khoá khỏi ứng dụng. Mặt trái: 2 request song song cùng refresh token đều có thể thành công (không phát hiện tái sử dụng).
- **Fix:** `UPDATE … WHERE token=? ` nguyên tử/ `DELETE` rồi kiểm tra `affectedRows`; cho phép lại token cũ trong cửa sổ vài giây; web dùng `BroadcastChannel`/`navigator.locks` để chỉ 1 tab refresh.

## F-023 [P2] OTP email: **trần brute-force yếu**, khoá theo từng mã, key giới hạn chưa chuẩn hoá; OTP lưu **plaintext**
- **Status:** LIKELY · **File:** `server/src/services/otpService.ts:5,12-28` (5 lần sai/mã; mã mới reset bộ đếm; lưu `code` thô), `server/src/middleware/rateLimit.ts:53-57` (key `raw.toLowerCase()` **không `trim`**) vs `auth.ts:264-266,227` (lookup dùng `trim().toLowerCase()`), `auth.ts:225-260` (60 giây giữa 2 lần xin mã)
- **Impact:** kẻ tấn công nhắm 1 email có thể thử ≈ 5 đoán/phút/email (xin mã mới mỗi 60s) ⇒ ≤ 7.200 đoán/ngày trên không gian 900.000 ⇒ ≈ 0,8%/ngày nếu duy trì (nạn nhân nhận 1 email/phút). Thêm khoảng trắng đầu/cuối email để sinh bucket giới hạn mới. Cũng cho phép **khoá người dùng thật** (xin mã liên tục làm vô hiệu mã cũ; gửi 10 mã sai/10 phút khoá bucket `email/verify`). DB lộ ⇒ lộ OTP hợp lệ trong ≤10 phút (hoặc ≤7h nếu F-011 đúng).
- **Fix:** bộ đếm thất bại theo email (không reset khi xin mã mới) + backoff luỹ tiến/khoá tạm; chuẩn hoá key; băm OTP (HMAC); thông báo cho người dùng khi có nhiều mã bị yêu cầu.

## F-024 [P2] `EMAIL_PROVIDER=console` được coi là "email đăng nhập khả dụng" ở production ⇒ người dùng không bao giờ nhận được mã
- **Status:** LIKELY (phụ thuộc cấu hình) · **File:** `server/src/services/emailService.ts:36-41` (`console` ⇒ `true`), `:68-73` (không gửi gì), `server/src/config/env.ts:43-46` (chỉ bắt buộc "smtp **hoặc** Google"), `.env.production.example:62` (mặc định `console`), `auth.ts:152-162,229` (`/auth/config` báo `email_login_enabled:true`)
- **Impact:** nếu production đặt `GOOGLE_CLIENT_ID` nhưng quên `EMAIL_PROVIDER=smtp`, API vẫn khởi động, web hiển thị form email, `/email/request` trả "Đã gửi email" nhưng **không có thư nào được gửi** (log OTP bị tắt ở production) ⇒ ngõ cụt đăng nhập, khó chẩn đoán.
- **Fix:** ở production, `isEmailEnabled()` chỉ `true` khi `smtp`; `validateProductionEnv` cảnh báo/ngừng khi `EMAIL_PROVIDER!=='smtp'` mà vẫn bật đăng nhập email.

## F-025 [P2] Audio nhắc thuốc được cache theo `med_id + giờ` và **không bao giờ vô hiệu** khi sửa tên/liều
- **Status:** CONFIRMED (khi `TTS_PROVIDER=http`) · **File:** `server/src/routes/health.ts:451-464` (`med-voice-<med_id>-<HHMM>.wav` dùng lại nếu tồn tại), `server/src/services/ttsService.ts:78` (cron dọn **bỏ qua** `med-voice-*`), `health.ts:282-313` (PUT thuốc không xoá file)
- **Impact:** đổi tên/liều thuốc mà ông bà vẫn nghe tên/liều **cũ** — lỗi an toàn khi thuốc đổi.
- **Fix:** đặt tên file kèm hash của `(name, dosage, time)`; xoá file khi PUT/DELETE.

## F-026 [P2] Parser đơn thuốc: chữ "tối/sáng/chiều/trưa" **bất kỳ** (kể cả "tối đa") ⇒ giờ uống sai với độ tin cậy `high`
- **Status:** LIKELY · **File:** `server/src/services/prescriptionParser.ts:64-70` (`lower.includes('tối')` kiểm tra substring; có khớp thì **return sớm**, bỏ qua "2 lần/ngày"), `:78` (mặc định `07:00` khi không nhận ra)
- **Impact:** "Tối đa 3 viên/ngày" ⇒ nhắc 19:00 duy nhất, `confidence:'high'`; thiếu liều nhắc. Có bước người dùng xem lại nhưng nhãn `high` làm giảm cảnh giác.
- **Fix:** khớp theo ngữ cảnh ("uống buổi tối", "x lần: sáng, tối"), loại trừ "tối đa/tối thiểu/sáng nay"; hạ `confidence` khi mâu thuẫn tần suất.

## F-027 [P2] Migration chạy lại **toàn bộ 39 file mỗi lần container khởi động**, không có bảng ghi nhận; có câu lệnh dữ liệu không idempotent về ngữ nghĩa
- **Status:** CONFIRMED · **File:** `server/src/scripts/migrate.ts:19-30` (không ledger), `server/docker-entrypoint.sh:8-16`, `server/migrations/029_add_basic_plan.sql:44-57` (mỗi lần boot: `UPDATE … SET plan='basic' WHERE plan='free' AND storage>=2GB` và **đặt lại `storage_limit_bytes=500MB` cho mọi gia đình free**), `deploy/autodeploy/autodeploy.sh:139-146` (rollback không hoàn tác DB — script tự ghi nhận)
- **Impact:** mọi lần restart/deploy chạy lại SQL dữ liệu (ghi đè điều chỉnh thủ công của vận hành); migration lỗi giữa chừng khiến **API không khởi động** (vòng lặp tối đa 15 lần rồi `exit 1`); thời gian khởi động tăng theo số migration.
- **Fix:** bảng `schema_migrations` (tên file + checksum), chỉ chạy file mới, mỗi file trong giao dịch/khóa advisory.

## F-028 [P2] Sao lưu/khôi phục **chưa được kiểm chứng**; mặc định chỉ lưu cục bộ, không mã hoá; lịch backup không được cài sẵn
- **Status:** NOT VERIFIED · **File:** `server/scripts/backup.sh:12-13,38-42` (`RCLONE_REMOTE` tuỳ chọn; "bản chỉ nằm trên VPS **không phải backup thật**" — chính script ghi), `docs/workflow/restore.md:5` ("chưa từng khôi phục thử thì chưa phải là backup"), `deploy/autodeploy/autodeploy.sh:107-119` (chỉ backup khi có migration mới)
- **Impact:** mất VPS = mất MySQL + toàn bộ ảnh; dump chứa email/SĐT/dữ liệu sức khoẻ ở dạng rõ; RPO/RTO không xác định; bản backup tạo bởi `tar` trên volume đang ghi.
- **Fix:** cron hằng ngày thật + `RCLONE_REMOTE` ngoài VPS (mã hoá `rclone crypt`/age), diễn tập restore trên máy sạch, ghi RPO/RTO, giám sát backup thất bại.

## F-029 [P2] **Không có giám sát lỗi**; log chỉ ra stdout và quay vòng 3×10MB
- **Status:** CONFIRMED · **File:** `web/src/utils/errorReporting.ts:5-8` (chỉ `console.error`), `.env`(mobile) `SENTRY_DSN` rỗng, `server/docker-compose.cloudflared.yml:7-13` (`max-size 10m, max-file 3`), `server/src/index.ts:96-100` (mỗi request 1 dòng log), không có handler `unhandledRejection`
- **Impact:** lỗi production (kể cả F-004, F-012) không ai biết; log cũ biến mất trong vài giờ khi có lưu lượng ⇒ không điều tra được sự cố.
- **Fix:** Sentry/GlitchTip cho web+API, log tập trung/thời hạn lưu dài hơn, alert khi cron lỗi liên tiếp.

## F-030 [P2] Kiểm thử **không bắt được lỗi SQL/phân quyền**; nhiều route cốt lõi không có test; CI bỏ app di động; autodeploy không có cổng CI
- **Status:** CONFIRMED · **File:** `server/tests/helpers.ts:1-25` & `auth.test.ts:27-35` (DB **giả** bằng `require.cache`), danh sách 16 file test (không có `family`, `dashboard`, `memory`, `health` route, `calendar`, `familyGroups`), `web` = 0 test, `.github/workflows/ci.yml` (không có job mobile; chạy trên PR/`master`), `deploy/autodeploy/autodeploy.sh` (chỉ chờ healthcheck)
- **Impact:** F-001…F-013 đều lọt qua toàn bộ bộ test hiện có; hồi quy ở luồng "tạo gia đình → mời → dashboard" không được bảo vệ.
- **Fix:** thêm test tích hợp với MySQL thật (container) + Supertest cho family/dashboard/memory/health/group; chạy CI trước khi merge `master→autodeploy`.

---

# P3 — LOW

| ID | Mô tả | File:dòng | Status |
|---|---|---|---|
| F-031 | `PUT /medications/logs/:id` cho phép đặt `taken` cho **bất kỳ ngày nào** (sửa lịch sử tuân thủ, `taken_at=now` dù log cũ); `GET /medications/today?date=` và `/members/:uid/today?date=` **ghi** log `pending` cho ngày tuỳ ý (đọc có tác dụng phụ) | `health.ts:383-435,166-172`, `today.ts:20-39`, `todaySummary.ts:47` | CONFIRMED |
| F-032 | Rate-limit chỉ theo **IP** (kể cả route đã đăng nhập): gia đình dùng chung wifi/CGNAT chia sẻ hạn mức (vd upload ảnh hàng loạt chạm 120 token/10 phút ≈ 60 ảnh; OTP 5/10 phút/IP) | `middleware/rateLimit.ts:47-49`, `memory.ts:29`, `auth.ts:22-27` | CONFIRMED |
| F-033 | `POST /auth/logout` xoá **mọi** refresh token của user: ông bà (tài khoản ghép) bấm "Đăng xuất" ⇒ không đăng nhập lại được tới khi con cháu cấp link mới | `auth.ts:470-473`, `Layout.tsx:56-58` | CONFIRMED |
| F-034 | `pair/redeem` đánh dấu token đã dùng **trước** khi cấp phiên; mất mạng/ lỗi DB giữa chừng ⇒ ông bà bị báo "mã đã dùng rồi" | `pairing.ts:78-95` | CONFIRMED |
| F-035 | `.ics`: không thoát ký tự `\r` (chèn thuộc tính iCal qua tiêu đề); gấp dòng theo ký tự thay vì octet (tiếng Việt) | `utils/ics.ts:18-41` | CONFIRMED |
| F-036 | `env_file: .env` truyền cả `MYSQL_ROOT_PASSWORD`, `TUNNEL_TOKEN` vào container API | `docker-compose.cloudflared.yml:43` | CONFIRMED |
| F-037 | API không có HSTS (phụ thuộc Cloudflare); `connect-src 'self' https:` rộng; `sw.js` tham chiếu `/icon-96.png` **không tồn tại** và không có `fetch` handler (offline.html không dùng được) | `index.ts:87-92`, `web/security-headers.conf:16`, `web/public/sw.js:13,40-41` | CONFIRMED |
| F-038 | `avatar_url`, `photo_url` (lời chúc), `thumbnail_url` nhận URL bất kỳ (theo dõi/quấy rối) | `auth.ts:430-467`, `greeting.ts:181-199` | CONFIRMED |
| F-039 | `refreshAccessToken` dùng `axios` thuần **không timeout** ⇒ `refreshPromise` treo vĩnh viễn làm treo mọi request; 403 "tài khoản bị khoá" không được xử lý | `web/src/services/api.ts:24,44-48` | CONFIRMED |
| F-040 | App di động: token trong MMKV **không mã hoá**; build release **rơi về debug keystore** nếu thiếu thuộc tính ký | `src/store/storage.ts:8`, `android/app/build.gradle:73` | CONFIRMED |
| F-041 | Dung lượng mặc định cột `subscriptions.storage_limit_bytes` = 1GB trong khi gói Free = 500MB; gia đình mới nhận 1GB đến khi hết hạn/downgrade | `migrations/001_init.sql:202`, `subscription.ts:18`, `family.ts:63` | CONFIRMED |
| F-042 | Gửi email SMTP không đặt timeout; request `/email/request` có thể treo tới timeout mặc định của nodemailer | `emailService.ts:24-34`, `auth.ts:251-258` | LIKELY |
| F-043 | `ensureLogsForUser` chạy `INSERT IGNORE` **tuần tự cho từng (thuốc×giờ)** ở mỗi lần mở màn Hôm nay/Thuốc (cron đã sinh sẵn); `GroupEldersToday` chạy N×6 truy vấn song song trên pool 10 kết nối | `medicationLogs.ts:17-34`, `todaySummary.ts:47-61`, `familyGroups.ts:233` | CONFIRMED |
| F-044 | Không có `process.on('unhandledRejection'/'uncaughtException')` — một promise `void` thiếu `.catch` làm sập tiến trình (Node 20) | `index.ts` | LIKELY |
| F-045 | Upload chỉ kiểm tra `Content-Type`/đuôi, không kiểm tra magic bytes; client ngắt giữa chừng để lại file dở và không đóng stream | `routes/upload.ts:35-81` | CONFIRMED |
| F-046 | `GET /families/:fid/greetings/by-event/:eid` trả lời chúc giữa **người khác** (nội dung + người gửi/nhận) cho mọi thành viên | `greeting.ts:158-178` | CONFIRMED |
| F-047 | `confirm` đơn thuốc: kiểm tra `status==='pending'` rồi mới ghi — bấm đúp tạo thuốc **trùng** | `prescription.ts:72-95` | CONFIRMED |

---

# INFO

- **I-01 (điểm mạnh đã xác minh khi đọc code):** admin tách hẳn (secret/aud/CORS riêng, scrypt, hash giả chống timing, giới hạn IP+toàn cục, audit); OTP sinh bằng CSPRNG, đếm sai lưu DB, vô hiệu mã cũ; refresh/pairing token lưu **SHA-256**; token ghép 1 lần dùng `UPDATE` nguyên tử; SSRF allowlist cho Web Push; upload bắt buộc token thuộc đúng người + whitelist đuôi/Content-Type + chặn SVG; `requireFamilyMember` trên hầu hết route `:fid`; lọc `is_private` đúng ở `calendar/search/eventExtras/voiceReminder`; `SELECT … FOR UPDATE` ở log thuốc; quota upload nguyên tử; `validateProductionEnv` fail-fast; idempotency cho tạo kỷ niệm/checkout; webhook PayOS có chữ ký + `UPDATE … WHERE status='pending'`.
- **I-02:** `npm audit`/`npm outdated` **không chạy được**. Phiên bản chính (lockfile): express 4.22.2, jsonwebtoken 9.0.3, mysql2 3.22.5, nodemailer 9.0.3, web-push 3.6.7, google-auth-library 10.9.0, @payos/node 1.0.10 (server); axios 1.18.1, react-router 6.30.4, vite 5.4.21, esbuild 0.21.5 (web, dev-only); react-native 0.76.5 (khá cũ), react-native-mmkv 3.3.3 (mobile). **Không kết luận lỗ hổng nào từ phiên bản** — cần chạy `npm audit --omit=dev` cho 3 package.
- **I-03:** `server/.env` cục bộ chứa giá trị thật (JWT, DB, SMTP, VAPID private) — **`SECRET DETECTED — REDACTED`**. Đã kiểm tra: file **không** nằm trong git index (chỉ `*.env.example` được track), `.gitignore`/`.dockerignore` loại trừ. Không phát hiện secret trong source tracked (đã quét tên file; chưa quét toàn bộ nội dung lịch sử git vì không có `git`).
- **I-04:** `tasks/state/current-state.md` lỗi thời (ghi "backend chưa có test framework", "migration tới 014"; thực tế đã có 16 file test và 39 migration) — dễ gây hiểu nhầm cho người/AI tiếp theo.
- **I-05:** `family_members.status/left_at` (migration 026) **không bao giờ được ghi**; `requireFamilyMember` không kiểm tra `status` trong khi `familyGroups.ts` có (không nhất quán — rủi ro khi sau này bắt đầu dùng `left`).
- **I-06:** App di động (`src/`, 28.7k dòng) chỉ được rà ở mức cấu hình bảo mật (token storage, manifest, ký release); **không** review logic màn hình.

# FALSE_POSITIVE (đã xem xét và loại trừ)
- **SQL injection:** mọi giá trị người dùng đi qua `?`; các chỗ nội suy (`LIMIT ${limit}`, `ORDER BY ${sortDir}`, tên bảng/cột trong `otpService`) đều bị ép về số hợp lệ hoặc hằng nội bộ.
- **CSRF:** xác thực bằng header `Authorization: Bearer`, không dùng cookie ⇒ không áp dụng.
- **JWT algorithm confusion / `alg:none`:** `jwt.verify` dùng secret HS256, token admin xác thực `algorithms:['HS256']`, `aud`, `iss`; token người dùng bị từ chối nếu `aud==='admin'`.
- **Path traversal ở upload/`/static`:** `path.basename` + `express.static` mặc định; không thấy đường thoát.
- **OTP vạn năng `111111` ở production:** bị chặn bởi `DEV_OTP_ENABLED` (cần `ALLOW_DEV_OTP=1` **và** `NODE_ENV!=='production'`) và `validateProductionEnv` (thoát nếu `ALLOW_DEV_OTP=1` khi production). Rủi ro còn lại chỉ khi **không đặt `NODE_ENV`** — `.env.production.example` và compose đặt đúng.
- **Account enumeration qua đăng nhập email/OTP:** phản hồi đồng nhất; admin trả lỗi chung.
