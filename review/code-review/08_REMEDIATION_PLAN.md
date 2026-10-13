# 08 — KẾ HOẠCH SỬA LỖI (GoldenCare, lập 2026-10-05)

> Nguồn: `06_FINDINGS.md` (mã F-xxx). **Đây là kế hoạch, chưa sửa dòng code nào.**
> Mục tiêu: đưa verdict từ `NOT READY` lên `READY FOR BETA WITH CONDITIONS` (xem `07_BETA_READINESS.md`).
> Ước lượng công sức là chủ quan (1 dev, đã có môi trường chạy được).

## 0. Nguyên tắc làm việc (theo `CLAUDE.md`)
- Làm trên nhánh tính năng từ `master`, ví dụ `fix/beta-blockers`, `fix/auth-hardening`. **Không commit thẳng `master`/`autodeploy`**; chỉ merge `master → autodeploy` khi chắc chắn không lỗi và **có sự đồng ý của bạn** (autodeploy tự đưa lên production).
- Mỗi finding = 1 commit nhỏ + 1 test tái hiện lỗi (viết test **trước**, thấy đỏ, rồi sửa cho xanh).
- Không dùng `any`, không component class, không hardcode màu; chú thích theo phong cách hiện có (ghi nguyên nhân gốc).
- Migration mới phải idempotent và đặt số tiếp theo (`040_…`). Không sửa migration cũ.

## 1. Quyết định bạn cần chốt trước khi bắt đầu
| # | Quyết định | Khuyến nghị | Ảnh hưởng |
|---|---|---|---|
| D1 | Hạn mức khi `PAYMENTS_ENABLED=false` (F-001) | Mọi gia đình được hạn mức "beta" = **family_plus** (12 thành viên, 50GB…) hoặc tối thiểu premium (6 thành viên). Không dùng lại gói `free` 1 thành viên khi chưa thu tiền | Chặn toàn bộ beta; cần chốt trước Phase 1 |
| D2 | Mã mời xuyên nhánh (F-003) | Chỉ `group_admin` hoặc admin của **chính nhánh** thấy `invite_code` | Nhỏ |
| D3 | Ai được xoá/sửa nội dung (F-016) | Chủ nội dung **hoặc** admin gia đình; `elder` không được xoá kỷ niệm/ảnh/sự kiện của người khác; thuốc chỉ `admin/member` (không `elder`) | Đổi hành vi hiện có |
| D4 | Ông bà ghi nhận uống muộn (F-005) | Cho phép bấm "Đã uống" với liều `missed` **của hôm nay** từ màn Hôm nay (ghi `taken` + giữ dấu "uống muộn") | UX |
| D5 | Ảnh đơn thuốc (F-017, F-020) | Không lưu lâu: xoá file sau khi parse/confirm; không phục vụ qua `/static` công khai | Quyền riêng tư |
| D6 | Thời hạn token (F-021) | Access 30 phút, refresh xoay vòng; web dùng cookie `HttpOnly` cho refresh (làm ở Phase 3, không chặn beta) | Lớn, để sau |

## 2. Phase 0 — Chuẩn bị môi trường & lưới an toàn (0,5–1 ngày) — **bắt buộc làm trước**
1. Cài Node 20 + Docker; `db/docker-compose.yml` dựng MySQL 8 **đặt `--default-time-zone=+00:00`** để tái hiện đúng production (compose production không đặt TZ ⇒ UTC).
2. Chạy baseline và **lưu kết quả vào `05_TEST_RESULTS.md`**: `server`: `npm ci`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npm audit --omit=dev`; `web`: `npm ci`, `npm run lint`, `npm run build`, `npm audit --omit=dev`; gốc: `npm run tsc`, `npm run lint`, `npm test`.
3. Dựng **harness test tích hợp** (`server/tests/integration/`): Supertest + MySQL thật (container), helper `createUser/createFamily/join/loginAs`, `resetDb()` giữa các test. Thêm script `npm run test:integration` và job CI (service `mysql:8.0`). *Lý do:* 137 test hiện có dùng DB giả nên không thể chứng minh F-001…F-013 đã sửa.
4. Chạy **câu SQL xác minh F-011** trên DB dev/prod (chỉ đọc): `SELECT @@global.time_zone,@@session.time_zone,NOW(),UTC_TIMESTAMP();` + so sánh `expires_at` với `NOW()` của 1 OTP mới. Kết quả quyết định mức ưu tiên của F-011 (mục 4.1).
5. Viết sẵn test **đỏ** cho từng blocker (F-001, F-002, F-003, F-004, F-007, F-008, F-012) — đây là "định nghĩa hoàn thành".

## 3. Phase 1 — Blocker P0/P1 (khoảng 3–4 ngày) — nhánh `fix/beta-blockers`

### 3.1 F-001 — hạn mức gói khi thanh toán tắt *(sau khi chốt D1)*
- **Sửa:** thêm `effectivePlanLimits(plan)` trong `server/src/routes/subscription.ts` (hoặc `config/plans.ts`): nếu `!PAYMENTS_ENABLED` trả hạn mức beta; dùng ở `assertFamilyHasRoom` (`family.ts:82-91`), `EVENT_LIMITS` (`calendar.ts:392-407`), kiểm quota ảnh/audio (`memory.ts:438-446`, `:540-547`) và hiển thị `GET /subscriptions/plans`/`/families` cho web.
- **Migration `040`:** đặt `storage_limit_bytes` đúng hạn mức cho gia đình hiện có ở gói free; đổi `DEFAULT` cột cho khớp (F-041).
- **Web:** ẩn chữ "1 thành viên/3 sự kiện" khi `payments_enabled=false` (`/auth/config`).
- **Test:** tạo gia đình → thêm 2 ông bà + 2 join bằng mã ⇒ 200; bật `PAYMENTS_ENABLED=1` ⇒ giới hạn gói được áp lại.
- **Rủi ro:** khi bật thanh toán sau này, gia đình vượt hạn mức gói; cần chính sách "giữ nguyên, chỉ chặn thêm" (đúng nguyên tắc bất biến #3).

### 3.2 F-002 — xoá kỷ niệm xuyên gia đình
- **Sửa** `memory.ts:387-408`: đầu hàm `SELECT id FROM memories WHERE id=? AND family_id=?` ⇒ 404 nếu không; gộp SELECT ảnh/audio/size + `DELETE` + trừ quota vào **1 transaction**; chỉ `unlink` sau commit **và** `affectedRows===1`.
- **Test:** user A xoá `mid` của B qua `fid` của A ⇒ 404, file B còn, quota A không đổi.

### 3.3 F-003 — mã mời xuyên nhánh
- **Sửa** `familyGroups.ts:97-130`: `CASE WHEN` chỉ trả `invite_code` khi `req.groupRole==='group_admin'` hoặc người gọi là `admin` của nhánh đó (JOIN `family_members`); còn lại `NULL`/bỏ trường. Cập nhật `FamilyGroupPage.tsx` để không hiển thị nút sao chép mã khi thiếu.
- **Test:** member nhánh A gọi list ⇒ không có mã nhánh B; group_admin ⇒ có.

### 3.4 F-004 — `reminder_times` đầu độc cron
- **Sửa:** tạo `server/src/utils/reminderTimes.ts`: `parseReminderTimes(raw): string[]` (nhận array/chuỗi JSON/giá trị lạ → mảng `HH:MM` hợp lệ, loại phần tử sai) và `assertReminderTimes(input)` dùng chung `HHMM_RE`.
  - `prescription.ts:86-90` (confirm): validate bằng `validateMedicationInput` (đưa hàm ra util dùng chung), cũng validate `start_date/end_date`.
  - `medicationLogs.ts` (cả 2 hàm), `health.ts:229`, `calendar.ts:185`: thay `JSON.parse`/`for..of` bằng `parseReminderTimes`; bọc **từng thuốc** trong try/catch (log + bỏ qua thuốc hỏng).
- **Dọn dữ liệu:** script đọc-chỉ `server/scripts/find-bad-reminders.sql` liệt kê thuốc có `JSON_TYPE(reminder_times)<>'ARRAY'` để vận hành xử lý tay.
- **Test:** confirm với object/string/number ⇒ 400; thuốc hỏng cài sẵn trong DB ⇒ `ensureLogsForAllUsers` vẫn sinh log cho người khác.

### 3.5 F-005 — "bỏ lỡ" ≠ "đã uống đủ"
- **Server:** `todaySummary.ts` thêm `medications.missed_logs` (đã có `missed` count) và `needs_attention: missed>0`; `family.ts` dashboard trả `missed`; `assistant/answer.ts:79-81` phân biệt 3 nhánh (còn `pending` / có `missed` / thật sự đủ).
- **Web:** `ElderHomePage.tsx:148,221-240`: `allTaken = total>0 && taken===total`; nếu có `missed` hiện thẻ vàng "Có liều chưa uống" + nút "Đã uống (muộn)" theo D4; `GrandchildHomePage.tsx:659-697`: hiển thị `bỏ lỡ N`, màu cảnh báo khi `missed>0`, không tô xanh.
- **Test:** unit cho `answerQuestion` (có missed); component/logic test cho `allTaken`; integration: log `missed` ⇒ dashboard trả `missed:1`.

### 3.6 F-006 — push bị thay thế
- **Server** `webPush.ts:65-77`: mở rộng `PushPayload` (`tag`, `renotify`, `requireInteraction`, `urgency`, `data.url`); `notify.ts` truyền `tag = care-<elderId>-<type>` cho `inactive_elder/assistant_alert/medication_missed`, `requireInteraction:true` + `urgency:'high'` cho `call_me`/`assistant_alert`.
- **SW** `web/public/sw.js`: đọc `payload.url`, `renotify` mặc định `true`, bỏ `badge` không tồn tại (hoặc thêm `icon-96.png`).
- **Test:** unit cho builder payload; thủ công trên 1 trình duyệt đã đăng ký push (2 thông báo liên tiếp ⇒ cả hai báo âm).

**Cổng kết thúc Phase 1:** toàn bộ test đỏ ở Phase 0 chuyển xanh; `tsc` + `npm test` + `npm run test:integration` + `web build` xanh; PR review; **dừng chờ bạn duyệt trước khi merge `master`**.

## 4. Phase 2 — P2 ảnh hưởng dữ liệu/quyền riêng tư (khoảng 3–4 ngày) — nhánh `fix/data-privacy`

### 4.1 Múi giờ (F-008, F-011) — làm sớm
- F-008 (chắc chắn): `family.ts:337,347-349` dùng `todayISO()` + tham số ngày.
- F-011: nếu xác minh Phase 0 cho thấy lệch ⇒ **cách sửa gốc**: thêm `--default-time-zone=+07:00` vào `command` của service `mysql` trong `docker-compose.cloudflared.yml` **và** `SET time_zone` mỗi kết nối pool (`pool.on('connection')`). Đồng thời đánh giá dữ liệu cũ (`NOW()` đã ghi UTC) bằng migration chuyển đổi một lần cho `health_status_at`, `last_active_at`, `last_inactive_alert_at`, `visit_logs` — **làm có backup trước, chạy thử trên bản sao**. Nếu không lệch ⇒ đóng finding, thêm test cảnh báo cấu hình.
- *Rủi ro cao:* đổi TZ ảnh hưởng mọi `TIMESTAMP`; chỉ làm sau khi có backup đã diễn tập restore (4.5).

### 4.2 Dashboard (F-007, F-009)
Viết lại `GET /:fid/dashboard`: dùng `getOccurrences(fid, userId, today, today+7)`; áp `share_health` + `health_share_scope` cho ông bà; trả `elders[]` (mọi ông bà, không `LIMIT 1`); cập nhật `FamilyDashboardWidget` hiển thị nhiều ông bà (thu gọn khi >2).

### 4.3 Check-in (F-010)
`health.ts:550-589`: status lạ ⇒ 400; `notifyOtherFamilyMembers` trả số người nhận; response `recipients`; rate-limit 1 lần/giờ/ông bà (cho `call_me` vượt nhưng tối đa 3/giờ); `ElderHomePage.tsx:179` chỉ nói "con cháu đã nhận" khi `recipients>0`, ngược lại "Chưa có con cháu nhận được — ông bà gọi điện giúp con nhé". `statusWhen` + màu: trạng thái >24h hiển thị trung tính.

### 4.4 Cách ly & quyền
| Finding | Sửa |
|---|---|
| F-012 | `memory.ts:215` → subquery `photo_count` + test search với DB thật |
| F-013 | `_memoryRow` + comment/reaction cho phép `visibility_scope='group'` cùng `family_group_id` (chỉ đọc/comment, không xoá) |
| F-014 | `DELETE /:fid/members/me`: nếu là thành viên cuối ⇒ lưu trữ gia đình (`status='archived'`, vô hiệu `invite_code`) hoặc xoá như `DELETE /auth/me` (tái dùng hàm chung) |
| F-015 | Khi rời/xoá khỏi nhánh cuối của dòng họ ⇒ xoá `group_members`; `requireGroupAccess` thêm điều kiện `status='active'` |
| F-016 | Helper `canModify(req, ownerId)` (D3) áp cho `memory.ts:387,465`, `calendar.ts:507`, `eventExtras.ts:85`, `health.ts:282-328` |
| F-018 | `validateUploadedUrl(url, userId)`: phải là `${PUBLIC_BASE_URL}/static/<uuid>.<ext>` có trong `upload_tokens` của chính người gọi; áp cho photos, thuốc, greeting, avatar; `unlink` chỉ file thuộc bản ghi |
| F-019 | Lấy kích thước thật bằng `fs.stat` khi gắn ảnh/audio (bỏ tin `file_size_bytes`); thêm quota tạm theo user/giờ cho `presigned` |
| F-017 | `scan-image`: bỏ `fetch(url)`, đọc file từ `uploads/` theo `file_name` đã xác thực (F-018), giới hạn kích thước; xoá file sau parse (D5); ghi rõ việc gửi sang OpenRouter trong Chính sách quyền riêng tư |
| F-020 | Tách ảnh đơn thuốc ra thư mục không công khai; (dài hạn) route `/media` có chữ ký hạn ngắn |
| F-025 | Tên file `med-voice-<hash(name,dosage,time)>`; xoá khi PUT/DELETE thuốc |
| F-026 | `prescriptionParser`: regex theo ngữ cảnh, loại "tối đa/tối thiểu", hạ `confidence` khi mâu thuẫn; thêm test dữ liệu đơn thuốc thật (đã ẩn danh) |

**Test:** mỗi dòng có ≥1 test tích hợp A-vs-B (IDOR đa gia đình): đọc/ghi/xoá qua mọi route `:fid/:mid/:uid`.

## 5. Phase 3 — Xác thực & phiên (khoảng 2–3 ngày) — nhánh `fix/auth-hardening`
| Finding | Sửa |
|---|---|
| F-024 | `isEmailEnabled()` ở production chỉ `true` khi `EMAIL_PROVIDER==='smtp'`; `validateProductionEnv` thoát/cảnh báo khi bật đăng nhập email mà provider ≠ smtp; sửa `.env.production.example` mặc định; test `env.test.ts` |
| F-023 | Cột `failed_total`/bảng đếm theo email (không reset khi xin mã mới) + khoá tạm luỹ tiến (5 sai ⇒ 5 phút, 10 ⇒ 1 giờ…); chuẩn hoá key limiter (`trim().toLowerCase()`); băm OTP bằng HMAC-SHA256(`JWT_SECRET`) (migration đổi cách lưu; mã đang tồn tại hết hạn ≤10 phút nên chấp nhận mất) |
| F-022 | `refresh`: `DELETE … WHERE token=?` kiểm `affectedRows===1` rồi mới cấp mới; cho phép token cũ trong cửa sổ 10 giây; web dùng `navigator.locks` để chỉ 1 tab refresh; chỉ `logout()` khi refresh trả 401 **và** token hiện tại vẫn là token đã gửi |
| F-021 | (D6) rút `JWT_EXPIRES_IN` xuống 30 phút sau khi F-022 xong; thêm `token_version` vào `users` để thu hồi khi logout/khoá/đổi quyền; cân nhắc cookie HttpOnly cho refresh ở bản sau |
| F-033 | Ẩn nút "Đăng xuất" cho tài khoản `is_managed`; `logout` chỉ xoá refresh token của **phiên hiện tại** (gửi `refresh_token` trong body) |
| F-034 | `pair/redeem`: gộp UPDATE đánh dấu + phát phiên trong 1 transaction |
| F-039 | `refreshAccessToken` thêm timeout 10s; xử lý 403 "khoá" ⇒ đăng xuất có thông báo |
| F-042 | `nodemailer` `connectionTimeout/greetingTimeout/socketTimeout` = 10s; `requireTLS:true` ở 587 |

## 6. Phase 4 — Vận hành & độ tin cậy (khoảng 2 ngày, có thể song song với Phase 2–3)
1. **F-027:** bảng `schema_migrations(name, checksum, applied_at)`; `migrate.ts` chỉ chạy file mới trong khoá `GET_LOCK`; migration `029` phải trở thành *chạy 1 lần* (đánh dấu applied ngay lần đầu thay vì chạy lại). Kiểm tra bằng restore bản backup rồi chạy migrate.
2. **F-028:** cài timer/cron `backup.sh` hằng ngày trên VPS (`deploy/autodeploy/install.sh` bổ sung), đặt `RCLONE_REMOTE` tới kho ngoài VPS có mã hoá (`rclone crypt`); thêm kiểm tra "backup mới nhất < 26 giờ" gửi cảnh báo; **diễn tập restore** theo `docs/workflow/restore.md` trên máy sạch, ghi RPO/RTO vào doc.
3. **F-029:** Sentry/GlitchTip cho `server` (hook trong `errorHandler`, handler `unhandledRejection/uncaughtException` — F-044) và `web/src/utils/errorReporting.ts`; tăng log rotation (`max-file` 10) hoặc đẩy log ra ngoài; cảnh báo khi cron báo lỗi liên tiếp.
4. **F-030:** thêm job CI `integration` (MySQL service), job `mobile` (`tsc`, `lint`, `jest`); `autodeploy.sh` chỉ deploy commit mà CI `master` đã xanh (kiểm bằng GitHub status API hoặc tag `deployable`).
5. **F-036/F-037:** `env_file` → liệt kê biến cần thiết cho `api` (loại `MYSQL_ROOT_PASSWORD`, `TUNNEL_TOKEN`); ghim `cloudflared` theo phiên bản; thêm HSTS ở nginx web; thu hẹp `connect-src` về domain API.

## 7. Phase 5 — Backlog P3 (sau beta, theo thứ tự rẻ → đắt)
F-031 (validate `date`, không ghi log ở GET, chặn sửa lịch sử >N ngày) · F-032 (rate-limit theo `user.id` cho route đã đăng nhập) · F-035 (`ics` thoát `\r`, gấp theo octet) · F-038 (dùng `validateUploadedUrl`) · F-040 (mã hoá MMKV, chặn ký release bằng debug keystore) · F-043 (bỏ N+1 ở `ensureLogsForUser`, giới hạn song song `GroupEldersToday`) · F-045 (magic bytes + dọn file dở) · F-046 (chỉ trả lời chúc của mình) · F-047 (khoá `prescription_scans` khi confirm) · dọn trùng lặp (`sameFamily` ×2, `YMD_RE`) · cập nhật `tasks/state/current-state.md` (I-04).

## 8. Thứ tự, phụ thuộc & song song
```
Phase 0 ──► Phase 1 (F-001…F-006) ──► [duyệt + merge master + deploy staging]
              │                          │
              ├─► Phase 2 (4.1 sau backup/restore diễn tập 6.2)
              ├─► Phase 3 (F-024 làm trước; F-022 trước F-021)
              └─► Phase 4 (6.2 backup trước mọi migration TZ/ledger)
```
- Có thể giao cho các phiên/agent riêng, **không trùng file**: (a) F-002/F-003/F-012/F-013 (memory + group), (b) F-004/F-005/F-025/F-026 (thuốc), (c) F-006 + F-010 (thông báo/check-in), (d) Phase 3 (auth), (e) Phase 4 (ops). F-001 và 4.1 làm tuần tự vì ảnh hưởng toàn cục.

## 9. Triển khai & rollback
1. Merge từng nhánh vào `master` ⇒ CI xanh ⇒ **bạn duyệt** ⇒ merge `autodeploy`.
2. Trước mỗi lần deploy có migration: backup tay + `gzip -t`; autodeploy đã tự backup khi có migration nhưng **chưa được kiểm chứng** (F-028).
3. Migration chỉ thêm cột/bảng hoặc dữ liệu có thể suy ra lại; migration TZ (4.1) có script đảo ngược và thử trên bản sao.
4. Feature flag cho thay đổi hành vi lớn: `BETA_LIMITS` (F-001), `PUSH_STRICT_TAG`; rollback = đặt flag.
5. Sau deploy: smoke test bằng tài khoản thử (tạo gia đình → thêm ông bà → check-in → uống thuốc → dashboard) và theo dõi log/Sentry 24 giờ.

## 10. Tiêu chí hoàn thành (Definition of Done) để cập nhật verdict
- [ ] Mọi test tái hiện F-001…F-014 xanh trong `test:integration`.
- [ ] `tsc`, `npm test`, `npm run build`, `npm run lint` xanh cho server/web/mobile; `npm audit --omit=dev` không còn High/Critical reachable (ghi lại phân loại).
- [ ] F-011 đã xác minh và đóng/ sửa.
- [ ] Backup ra ngoài VPS chạy hằng ngày + restore đã diễn tập (biên bản ghi vào `docs/workflow/restore.md`).
- [ ] Sentry/GlitchTip nhận được lỗi thử.
- [ ] Cập nhật `05_TEST_RESULTS.md`, `06_FINDINGS.md` (đóng từng finding kèm commit), `07_BETA_READINESS.md` (tích các ô đã *chạy thật*).

## 11. Ước lượng tổng
| Phase | Công sức | Chặn beta? |
|---|---|---|
| 0 | 0,5–1 ngày | Có (nền tảng) |
| 1 | 3–4 ngày | **Có** |
| 2 | 3–4 ngày | Phần lớn có (4.1–4.4 mục F-007/008/010/012/014) |
| 3 | 2–3 ngày | F-024 có; còn lại nên có |
| 4 | 2 ngày | Backup + giám sát: có |
| 5 | liên tục | Không |
| **Tổng tới "READY WITH CONDITIONS"** | **≈ 8–11 ngày công (1 dev)** hoặc 4–5 ngày nếu chia 3–4 luồng song song | |
