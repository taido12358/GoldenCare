# 02 — FULL CODE REVIEW (GoldenCare, 2026-10-05)

> **Giới hạn:** review tĩnh (đọc code/schema/cấu hình). Không chạy được build/test/lint/audit/API (không có Node, git, MySQL, Docker — `05_TEST_RESULTS.md`). `CONFIRMED` nghĩa là *chứng minh bằng đọc code*. Chi tiết từng lỗi: `06_FINDINGS.md`.
> **Phạm vi đã đọc kỹ:** toàn bộ `server/src` (7.384 dòng: 22 route, 12 service, middleware, config, utils), 39 migration, tests server (16 file), cấu hình deploy (Dockerfile, compose, autodeploy, backup, nginx, CI), `web/src` phần xác thực/guard/store/api/SW/push + trang Ông bà Home, Dashboard widget, một phần Medication; **đã rà ở mức cấu hình** app di động `src/` (28,7k dòng) và `web/` còn lại (18,2k dòng).
> Repo: `D:\EXE\__Project__\GoldenCare` (monorepo). Không phải git repo tại thư mục làm việc `D:\EXE` nhưng có `.git` ở thư mục dự án (không có `git` để dùng).

## 1. Khảo sát project

| Hạng mục | Phát hiện |
|---|---|
| Frontend web | React 18 + Vite 5 + TypeScript + Tailwind + Zustand + react-router 6 + axios (`web/`, PWA + Web Push); **web admin riêng** (`web/admin.html`, `src/admin/`, domain riêng) |
| Frontend mobile | React Native 0.76.5 + TS + Zustand + MMKV + notifee (`src/`, `android/`, `ios/`) |
| Backend | Node 20 + Express 4.22 + TypeScript, `mysql2` (SQL thô, **không ORM**), `node-cron`, `web-push`, `nodemailer`, `@payos/node`, `google-auth-library` (`server/`) |
| Database | MySQL 8.0 (utf8mb4), ~35 bảng, **39 migration idempotent chạy mỗi lần khởi động** |
| Xác thực | Email OTP + magic link, Google ID token, ghép QR cho ông bà, SMS-OTP chỉ dev; JWT HS256 (access 7d) + refresh (xoay vòng, băm SHA-256); admin tách riêng |
| Email/OTP | `nodemailer` SMTP (`EMAIL_PROVIDER=smtp|console`) |
| Push | Web Push VAPID (`web-push`) + in-app notifications; mobile notifee (chưa FCM thật) |
| Thanh toán | PayOS (webhook ký) / mock; **tắt ở production** (`PAYMENTS_ENABLED`) |
| AI/OCR | OpenRouter vision (tuỳ chọn, `OPENROUTER_API_KEY`), TTS Supertonic (tuỳ chọn) |
| Triển khai | VPS Nhân Hòa + **Cloudflare Tunnel** + `docker-compose.cloudflared.yml` (mysql, api, cloudflared, web, web-admin, tts tuỳ chọn); **autodeploy** systemd timer 2 phút theo nhánh `autodeploy` |
| Test | Server: `node --test` 16 file / **137 case** (DB giả); mobile: Jest 4 file / 26 case; web: 0 |
| Build/lint | server `tsc`; web `tsc && vite build`, `eslint`; mobile `tsc`, `eslint`, `jest` |
| CI | `.github/workflows/ci.yml`: server (`tsc --noEmit`, `npm test`) + web (`lint`, `build`) trên PR và push `master`; **không có mobile**, không chặn autodeploy |
| Env | `server/.env(.example, .production.example)`, `web/.env*`, gốc `.env*` (mobile). Secret thật chỉ ở `server/.env` cục bộ (untracked): `SECRET DETECTED — REDACTED` |

## 2. Inventory logic

### Backend (route → mục đích → rủi ro chính)
`auth` (đăng nhập/phiên/xoá tài khoản) · `family` (tạo/join/thành viên/dashboard) · `familyGroups` (dòng họ 2 cấp) · `pairing` (tạo ông bà + link) · `today` (Hôm nay) · `memory` (+ảnh, audio, comment, reaction, presigned) · `calendar` (+âm lịch, recurrence, .ics) · `eventExtras` (phân loại, todo, người mời) · `greeting` · `health` (hồ sơ, thuốc, log, BMI, **check-in**) · `prescription` (OCR/AI) · `subscription` (PayOS) · `notification` · `push` · `assistant` (không LLM) · `search` · `widget` · `yearInReview` · `voiceReminder` · `upload` · `track` · `admin`.
Cron (`index.ts`): 23:00 widget_state; 08:00 voice; `*/30` sinh log thuốc + đánh dấu bỏ lỡ + báo con cháu; hằng giờ (:20) nhắc "lâu chưa mở"; 03:00/03:30/03:45 dọn; hằng giờ downgrade gói.

### Database — bảng chính & ràng buộc quan sát được
`users`, `family_members` (UNIQUE family+user; FK cascade), `families`, `family_groups`, `group_members`, `subscriptions`/`transactions`, `memories`/`photos`/`memory_audio`/`memory_comments`/`memory_reactions`, `calendar_events`/`event_categories`/`event_todos`/`event_invitees`, `greetings`, `medications`/`medication_logs` (UNIQUE med+date+time), `health_records` (UNIQUE user+date), `prescription_scans`, `notifications`, `push_subscriptions`, `refresh_tokens` (UNIQUE token), `otp_codes`/`email_otp_codes`, `pairing_tokens`, `upload_tokens`, `visit_logs`, `voice_reminders`, `widget_state`, `assistant_queries`, `bmi_records`.
Quan sát: FK có chỉ mục; có migration chỉ mục bổ sung (018, 030); thiếu **ràng buộc** ở tầng DB cho `reminder_times` (JSON tuỳ ý — F-004), `family_members.status` không được dùng (I-05), `subscriptions.storage_limit_bytes` mặc định lệch gói (F-041).

### Frontend
Router với `RequireAuth/RequireFamily/RequireNotElder` (guard **phía client**, server tự kiểm tra lại); store Zustand persist (`gm-auth`, `gm-family`); axios có refresh tự động; `ErrorBoundary` + handler toàn cục (chỉ `console`, F-029); trang Ông bà (chữ lớn, 1 request `…/today`), dashboard con cháu, thuốc, lịch, kỷ niệm, dòng họ, thanh toán.

## 3. Kiến trúc
**Ưu:** monolith đơn giản, rõ lớp (route → service → db), logic nghiệp vụ lịch/âm lịch/recurrence tách `utils`, quyết định kiến trúc ghi ADR, comment giải thích "bug thật + cách phát hiện" rất kỹ (giúp bảo trì), tách web admin.
**Nhược:** (1) **một tiến trình Node duy nhất giữ trạng thái trong RAM** (rate-limit, `lockCache`, thu hồi `jti` admin, `lastTouch`, cron) — không scale ngang, mất khi restart; (2) **tiến trình cron chạy chung API** — cron lỗi/ chậm ảnh hưởng độ trễ API (đã có `guarded`); (3) không có lớp **authorization tập trung** (mỗi route tự kiểm tra; `sameFamily` bị **trùng 2 bản** `health.ts` vs `prescription.ts`); (4) xác thực áp từng route (dễ sót); (5) file lớn: `memory.ts` 615 dòng, `health.ts` 593, `auth.ts` 570; web `CalendarPage.tsx` 45k, `GrandchildHomePage.tsx` 44k, `LandingPage.tsx` 30k.

## 4. Frontend
| Mục | Đánh giá |
|---|---|
| Lifecycle/state | Tốt: optimistic update + hoàn tác khi lỗi (Ông bà uống thuốc/nước), tải lại khi `visibilitychange`. Rủi ro: `gm-family` persist có thể **cũ** (vai trò/gia đình đổi) — đã được ghi nhận ở review trước |
| Auth/guard | Guard client-only (đúng, vì server enforce). Khi 401 → refresh; lỗi 4xx của refresh ⇒ đăng xuất (F-022). `refreshAccessToken` không timeout (F-039). 403 "tài khoản khoá" không xử lý |
| Token | `localStorage` (F-021); CSP giảm rủi ro |
| XSS | `dangerouslySetInnerHTML` chỉ ở `Icon.tsx:32` với dữ liệu icon tĩnh (`iconData.ts`) — **FALSE_POSITIVE**; `window.open(paymentUrl,'_blank','noopener')` OK; không thấy `innerHTML/eval`; nội dung người dùng render qua React (thoát mặc định). URL ảnh/avatar do người dùng cung cấp (F-038) |
| Service worker | Chỉ push; **tag chung** (F-006), thiếu `icon-96.png`, không có `fetch` handler (F-037) |
| Form/validation | Phía client có; server mới là nơi quyết định (nhiều route đã validate, vài chỗ thiếu — F-004, F-010) |
| Trạng thái rỗng/lỗi | Ông bà Home có `failed` + "Thử lại"; widget dashboard có `WidgetError` riêng ✔ |
| Product/UX | F-005 (xanh "đủ thuốc" khi bỏ lỡ), F-010 (khẳng định "đã nhận" khi chưa chắc; "Gọi cho tôi" không xác nhận lại), `statusWhen` xanh cho trạng thái cũ, không có đường ghi nhận **uống muộn** trên Home |
| Accessibility | Ông bà: chữ ≥20px, nút ≥56px, `role="alert"`, `aria-*` cho thanh tiến độ ✔ (mức cơ bản) |
| Mobile (RN) | Chỉ rà cấu hình: MMKV không mã hoá, `allowBackup=false` ✔, release có thể ký bằng debug keystore (F-040); logic màn hình **chưa review** |

## 5. Backend
- **Tốt:** `express-async-errors`, `errorHandler` ánh xạ lỗi input MySQL, shutdown êm, cron có `guarded`, SQL tham số hoá, transaction ở chỗ cần (xoá tài khoản, thanh toán, log thuốc), idempotency cho tạo kỷ niệm/checkout, `INSERT IGNORE` chống race tạo user.
- **Yếu:** thiếu validation ở vài route (`prescription confirm`, `bmi-records`, `records` ngày), `req.body` ép kiểu `as {...}` không kiểm tra runtime ở nhiều nơi, chuỗi `JSON.parse` không bảo vệ (F-004), không `unhandledRejection` (F-044), upload không stat/quota thật (F-019), fire-and-forget `void` rải rác (an toàn vì có `.catch`/không throw).

## 6. Database
- Chỉ mục tương đối đủ cho truy vấn nóng (index ở `medications`, `medication_logs`, `family_members(user_id)`, `notifications`).
- **Toàn vẹn:** FK + cascade phù hợp (xoá gia đình dọn dữ liệu con); xoá user cứng bị cấm nên dùng ẩn danh ✔. Rủi ro: gia đình mồ côi (F-014); `group_members` không cascade theo việc rời nhánh (F-015); ENUM `transactions.plan` từng thiếu `basic` (đã sửa 031).
- **Race:** `memberCount` vs `maxMembers` ở `/join` không khoá (nhiều người join đồng thời vượt giới hạn — nhẹ); `isLastAdmin` không khoá.
- **Migration:** chạy lại toàn bộ mỗi lần boot, không ledger (F-027).
- **Múi giờ:** pool `+07:00` vs MySQL UTC (F-011).
- **Backup:** xem §10.

## 7. API
Chi tiết `04_API_SECURITY_AUDIT.md`. Phản hồi thống nhất `{success,data|error}` ✔; mã trạng thái đúng nghĩa phần lớn (403/404/409/429/503); một số `POST` dùng cho thao tác đọc (không đáng kể).

## 8. Authentication & Authorization
Xem `03_LOGIN_SECURITY_AUDIT.md` và `04_API_SECURITY_AUDIT.md`. Tóm tắt: xác thực **khá tốt** (60/100); phân quyền **có lỗ hổng cách ly nghiêm trọng** (38/100).

## 9. Security (tổng hợp)
| Loại | Kết quả |
|---|---|
| SQL injection | Không thấy |
| XSS | Không thấy sink nguy hiểm; token ở localStorage làm tăng hậu quả nếu có |
| CSRF | N/A (Bearer) |
| IDOR/Broken access control | **Có**: F-002, F-003, F-007, F-015, F-016 |
| Auth bypass | Không thấy (OTP dev bị chặn production) |
| Session fixation | N/A |
| Sensitive data exposure | `/static` công khai (F-020), ảnh đơn thuốc sang AI (F-017), backup rõ (F-028), log lỗi SQL có thể chứa tham số? (log chỉ truncate SQL, **không** in tham số ✔) |
| Secrets trong repo | Không thấy trong index git (chỉ `*.example`); `server/.env` cục bộ — REDACTED |
| Stack trace | Không gửi client ✔ |
| CORS | Chặt theo nhánh, production bắt buộc ✔ |
| Header | API thiếu HSTS/CSP (F-037) |
| Brute force | Có giới hạn nhưng trần OTP yếu (F-023) |
| Open redirect | Không thấy (`returnUrl` PayOS lấy từ env) |
| SSRF | `scan-image` (F-017); push allowlist ✔; TTS URL từ env ✔ |
| File upload | Whitelist đuôi/Content-Type; không magic bytes; công khai (F-045, F-020) |
| Path traversal | Không thấy (`basename`) |
| Command injection | Không có `child_process`/`exec` |
| Prototype pollution | Không thấy merge đệ quy từ input |
| Dependency | **Không chạy được `npm audit`** (I-02) |

## 10. Reliability / Backup / Deploy
- **Crash/mất dữ liệu:** F-004 (cron bị đầu độc), F-002 (xoá file xuyên gia đình), F-014 (mồ côi), F-027 (migration mỗi lần boot + không rollback DB), xoá ảnh vật lý khi xoá bản ghi (không có thùng rác), upload ghi vào volume duy nhất.
- **Single point of failure:** 1 VPS: MySQL + API + uploads trên cùng ổ; backup mặc định **chỉ cục bộ** (F-028).
- **Backup/restore:** `backup.sh` đúng kỹ thuật (`--single-transaction`, `gzip -t`, `tar tzf`, retention 14 ngày, rclone tuỳ chọn); `restore.md` có quy trình. **NOT VERIFIED:** chưa chạy thử restore; không thấy cron/timer cài sẵn cho backup định kỳ (chỉ backup trước deploy có migration); bản sao không mã hoá; RPO ≈ 24h nếu cron hằng ngày được bật (không xác minh); RTO không xác định.
- **Deploy:** autodeploy tự `git reset --hard` + `compose up --build` mỗi 2 phút từ nhánh `autodeploy`, kiểm tra healthcheck + rollback code (không rollback DB); không chạy test trước khi triển khai; `validateProductionEnv` fail-fast ✔; `REQUIRED_ENV` chặn thiếu biến admin ✔; chạy container bằng user `node` ✔; log xoay vòng ✔; `cloudflared:latest` không ghim phiên bản (F-036 phụ).
- **Giám sát:** không có (F-029).

## 11. Performance (điểm nghi, không đo)
Xem F-043: `ensureLogsForUser` N+1 INSERT mỗi lần mở màn; `GroupEldersToday` N×6 truy vấn; `getOccurrences` lấy rộng theo family rồi khai triển trong JS (đã lọc theo khoảng); `GET /memories` đếm 3 subquery/hàng (có `LIMIT`); `touchActivity` thêm 2 INSERT/10 phút/user (bảng `visit_logs` tăng mãi, không dọn); `fs.writeFileSync` TTS chặn event loop; SMTP/AI/push gọi trong request (F-042) hoặc fire-and-forget (push ✔). Pool kết nối = 10.

## 12. Error handling
Tốt: bắt lỗi toàn cục, map lỗi input. Thiếu: F-004 (lỗi dữ liệu 1 dòng lan ra toàn cục), F-044, webhook PayOS nuốt lỗi và trả 200 (mất đồng bộ), `notifyOtherFamilyMembers` nuốt lỗi nhưng route vẫn trả `sent:true` (F-010), `touchActivity` bỏ qua lỗi (chấp nhận).

## 13. Regression — tính năng hiện có (phân tích tĩnh)
| Tính năng | Kỳ vọng | Rủi ro hồi quy phát hiện | Bảo vệ bởi test? |
|---|---|---|---|
| Login / OTP | Email OTP + Google hoạt động | F-011/F-023/F-024; test auth dùng DB giả | Một phần (`auth.test`, `otp.test`) |
| Onboarding wizard | `ProfileSetup` → `CreateFamily/Join` | F-001 chặn join/pairing; `gm-family` cũ | Không |
| Family creation | Tạo gia đình + dòng họ 1-1 | `subscription` free ⇒ F-001 | Không |
| Family joining | Join bằng mã | F-001, F-003 | Không |
| Family members | Danh sách/đổi vai trò/xoá | F-014, F-015; last-admin guard ✔ | Không |
| Grandparent/elder account | Ghép QR | Tốt; F-033/F-034; F-001 chặn tạo | `pairing.test` ✔ |
| 3-state check-in | `healthy/tired/call_me` | F-010, F-006 | Không |
| Health status timestamp | `health_status_at` | F-011 (lệch 7h) | Không |
| Family Dashboard | 1 thẻ tổng hợp | F-007/8/9/5 | Không |
| Medication | CRUD + log + tồn thuốc | F-004, F-016, F-025, F-031 | `medicationLogs.test` (2 case) |
| Medication confirmation | Ông bà bấm "Đã uống" | `FOR UPDATE` ✔; F-005 (không ghi muộn trên Home) | Một phần |
| Medication history | Adherence 7/30 ngày | F-031 làm sai số liệu | Không |
| Family photos / memories | Upload/xem/xoá | F-002, F-012, F-013, F-018, F-019, F-020 | `memoryAudio.test` (audio) |
| Events | Lịch/âm/lặp | Lọc riêng tư ✔ (tốt); F-016; giới hạn 3 sự kiện/tháng ở free (F-001) | Không |
| Lunar/Solar | Tính âm lịch | Có `lunarCalendar.test` (mobile) | ✔ (mobile) |
| Greetings | Gửi/nhận/phản hồi | F-046, F-038 | Không |
| Push notifications | Web Push | F-006, F-037 | `careLoop.test` (logic thông báo) |
| Service worker | Push | F-006, F-037 | Không |

## 14. Maintainability / Code quality
Rất nhiều comment chất lượng cao ghi nguyên nhân gốc; TypeScript sạch (CLAUDE.md cấm `any`); trùng lặp: `sameFamily` ×2, `PHONE_RE` khác nhau giữa `auth.ts` và `pairing.ts`, `YMD_RE` lặp ×4, mẫu `LIMIT/OFFSET` chặn biên lặp; docs lỗi thời (I-04); file/page rất lớn; comment mô tả hành vi không khớp code (`family.ts:229` "rời = xoá gia đình", `health.ts:548` "rate-limit 1/30p") ⇒ nguy cơ tin nhầm.

## 15. Testing
Mạnh ở xác thực/ghép/cấu hình/trợ lý; **trắng** ở phần lớn route nghiệp vụ và toàn bộ web; DB giả nên không bắt lỗi SQL/phân quyền; CI bỏ mobile; autodeploy không chờ CI (F-030).

## 16. Điểm số
| Hạng mục | Điểm | Căn cứ |
|---|---|---|
| **Overall** | **45/100** | Trọng số cao cho bảo mật & cách ly dữ liệu |
| Security | 42/100 | Nhiều P1/P2 phân quyền; nền tảng mật mã/phiên khá |
| Authentication | 60/100 | Xem `03` |
| Authorization | 38/100 | Xem `04` |
| Reliability | 45/100 | F-001, F-004, F-012, F-027, backup chưa kiểm chứng |
| Code quality | 72/100 | Sạch, chú thích tốt; trùng lặp & file lớn |
| Test coverage | 35/100 | 137 test nhưng DB giả, 0 test web, lỗ hổng lớn ở route chính |
