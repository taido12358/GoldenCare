# REVIEW TOÀN BỘ PROJECT — GoldenCare / Golden Memories
**Ngày review:** 2026-09-30  
**Reviewer:** Claude Sonnet 4.6 (độc lập, không thiên vị)  
**Phạm vi:** Toàn bộ backend (Node.js/Express/TypeScript), frontend mobile (React Native/TypeScript), database schema (MySQL/MariaDB), bảo mật, hiệu năng, kiến trúc

> **Đính chính sau khi kiểm tra lại (2026-09-30):**
> - DB production là **MySQL 8.0** — không hỗ trợ `CREATE INDEX IF NOT EXISTS`; các đoạn SQL mẫu ở PERF-003/004, DB-003/007 không chạy được nguyên văn. Migration 030 đã viết lại theo pattern `information_schema`.
> - PERF-003/DB-001, PERF-004/DB-002, DB-003 là **báo sai**: `notifications` đã có `(user_id, created_at)` + `(user_id, is_read)`; `memory_reactions` có PK `(memory_id, user_id)`; `memories.created_by` có index của FK. Chỉ DB-007 (`transactions.gateway_tx_id`) là thiếu thật.
> - **Bug mới DB-008:** `transactions.plan` ENUM thiếu `'basic'` (migration 029 bỏ sót) → checkout gói Basic lỗi 500. Sửa bằng migration 031.
> - **Bug mới BUG-011:** webhook PayOS gửi trùng song song có thể gia hạn 2 lần (+60 ngày). Sửa bằng `UPDATE ... WHERE status='pending'` + kiểm tra `affectedRows` trong transaction.

---

## 1. TỔNG QUAN HỆ THỐNG

### 1.1 Kiến trúc tổng quát

```
┌─────────────────────────────────────────────────────────────────┐
│  React Native App (src/)          Web Admin (web/)              │
│  Zustand + MMKV persist           React + Vite                  │
└──────────────────┬──────────────────────────┬──────────────────┘
                   │ HTTPS / REST              │ HTTPS / REST
                   ▼                           ▼
┌─────────────────────────────────────────────────────────────────┐
│              Express API Server (server/src/)                   │
│  JWT Auth │ Role-Based Middleware │ Rate Limit (in-memory)      │
│  PayOS Webhook │ Cron Jobs │ Presigned Upload │ TTS             │
└──────────────────┬──────────────────────────────────────────────┘
                   │ mysql2 (raw SQL, no ORM)
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│              MySQL / MariaDB                                    │
│  utf8mb4 charset │ 29+ migrations │ ~30 tables                 │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Tech stack
- **Backend:** Node.js 20, Express, TypeScript, mysql2 (connection pool), no ORM
- **Mobile:** React Native (TypeScript), Zustand, MMKV, React Navigation
- **Web:** React + Vite (admin panel)
- **Database:** MySQL/MariaDB (utf8mb4), 29 migrations
- **Auth:** JWT (access 7d, refresh 30–365d), Google Sign-In, Email OTP, SMS OTP (dev only)
- **Payment:** PayOS webhook, mock mode
- **Storage:** Local filesystem, presigned upload tokens
- **TTS:** Supertonic local server
- **Deploy:** VPS Nhân Hòa, Cloudflare proxy, Docker, autodeploy branch

### 1.3 Mô hình gia đình 2 cấp
- **families** (nhánh gia đình): 1 family có 1 subscription
- **family_groups** (dòng họ): group chứa nhiều families
- **family_members.role:** `admin` | `member` | `elder`
- **Quy tắc bất biến:** elder không bao giờ thấy thanh toán/dung lượng

### 1.4 Phạm vi tính năng
- Dòng thời gian ký ức (memories + photos)
- Lịch âm dương + sự kiện có lặp lại
- Thiệp chúc mừng (greetings)
- Sức khỏe: BMI/TDEE, thuốc, đơn thuốc scan, bước chân
- Nhắc nhở giọng nói (voice reminders)
- Gói đăng ký (free/basic/premium/family_plus)
- Admin panel: tổng quan, quản lý users/families

---

## 2. ĐIỂM MẠNH

### 2.1 Bảo mật
- **IDOR prevention tốt:** `requireFamilyMember` + `requireFamilyRole` + `requireGroupAccess` ngăn chặn truy cập chéo gia đình trên phần lớn route
- **Admin tách biệt hoàn toàn:** Admin JWT secret riêng (ADMIN_JWT_SECRET), CORS riêng (ADMIN_ORIGIN), single fixed account từ env (không lưu DB), timing-safe comparison, dummy hash khi email sai
- **Atomic storage quota:** Pattern `storage_used_bytes + ? <= storage_limit_bytes` trong SQL UPDATE ngăn race condition upload đồng thời
- **SELECT FOR UPDATE** trên medication log status change — đúng chỗ, đúng cách
- **Presigned upload token:** có ownership check, Content-Type whitelist (ngăn SVG XSS), streaming byte counter, path traversal prevention
- **OTP:** DB-persisted attempt counter (survive restart), max 5 attempts, locked khi hết lượt
- **JWT jti:** tránh duplicate token collision
- **Hash refresh token:** SHA-256 stored in DB (không plaintext)
- **Block elder ở server:** elder không thanh toán, không xem storage/transactions — enforced server-side, không chỉ UI

### 2.2 Độ tin cậy
- **Idempotency cho checkout và memory create:** 30s/60s window check tránh ghi trùng
- **INSERT IGNORE + SELECT** cho new user creation — xử lý race condition đúng
- **Graceful shutdown:** SIGTERM/SIGINT handler
- **Cron guard:** prevent overlapping runs
- **validateProductionEnv():** fail fast tại startup nếu thiếu biến môi trường quan trọng

### 2.3 Code quality
- TypeScript đủ type (không dùng any, đúng quy tắc)
- Nhận xét kỹ nguyên nhân từng bugfix trong comment — documentation by code
- `errorHandler.ts` xử lý MySQL error code → Vietnamese message
- CORS phân tách admin/user

### 2.4 Database
- Đủ index cho các query phổ biến (migration 018)
- utf8mb4 + collation đúng cho tiếng Việt
- Soft delete / anonymize pattern cho DELETE /me

---

## 3. LỖI NGHIÊM TRỌNG (CRITICAL)

### BUG-001 — PayOS webhook không có transaction
**File:** `server/src/routes/subscription.ts:196–201`  
**Mô tả:** Handler PayOS webhook thực hiện 3 UPDATE riêng lẻ không wrap trong transaction:
```typescript
await query("UPDATE transactions SET status='success'...")    // 1
await query('UPDATE subscriptions SET plan=?...')              // 2
await query('UPDATE families SET subscription_plan=?...')      // 3
```
**Tình huống lỗi:** Nếu query 2 hoặc 3 fail (DB timeout, deadlock), transaction được đánh dấu `success` nhưng subscription/family không được cập nhật. Người dùng mất tiền nhưng không được nâng gói.  
**Tác động:** Mất dữ liệu tài chính, trạng thái thanh toán không nhất quán, cần can thiệp thủ công  
**Fix:** Wrap 3 query trong `BEGIN ... COMMIT` / rollback on error

---

### BUG-002 — SMS login không hoạt động ở production
**File:** `server/src/routes/auth.ts` (xem config SMS_LOGIN_ENABLED)  
**Mô tả:**
```typescript
const DEV_OTP_ENABLED = ALLOW_DEV_OTP === '1' && NODE_ENV !== 'production'
const SMS_LOGIN_ENABLED = DEV_OTP_ENABLED  // luôn false ở production
```
**Tình huống lỗi:** Mọi user cố đăng nhập bằng SĐT ở production nhận thông báo "chưa hỗ trợ" hoặc gặp lỗi, dù UI hiển thị tùy chọn số điện thoại  
**Tác động:** Tính năng cốt lõi (đăng nhập SĐT) không dùng được ở production. Người dùng lớn tuổi không có email/Google gặp khó khăn hoặc không thể đăng ký  
**Fix:** Tích hợp SMS gateway thật (ESMS, Twilio) hoặc ẩn/disable UI phone login ở production để tránh confusion

---

### BUG-003 — REFRESH_SECRET có fallback có thể đoán được
**File:** `server/src/config/jwt.ts`  
**Mô tả:**
```typescript
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || JWT_SECRET + '_refresh'
```
**Tình huống lỗi:** Nếu `REFRESH_TOKEN_SECRET` không set trong `.env`, REFRESH_SECRET = `JWT_SECRET + '_refresh'`. Nếu JWT_SECRET bị lộ (qua log, env dump, git commit), attacker có thể tính được REFRESH_SECRET và forge refresh token dài hạn (365d). Vì refresh token có TTL 365d, cửa sổ tấn công lớn  
**Tác động:** Full account takeover cho bất kỳ user nào nếu JWT_SECRET bị lộ  
**Fix:** Thêm validation trong `validateProductionEnv()`: exit(1) nếu REFRESH_TOKEN_SECRET không set riêng biệt; hoặc bỏ fallback, throw nếu thiếu

---

## 4. LỖI CHỨC NĂNG (FUNCTIONAL BUGS)

### BUG-004 — Prescription không kiểm tra share_health flag
**File:** `server/src/routes/prescription.ts` — hàm `sameFamily()` local  
**Mô tả:** `sameFamily()` ở prescription.ts chỉ kiểm tra cùng gia đình, **không** kiểm tra `share_health=1` của target user — khác với `health.ts` đã fix đúng  
**Tình huống lỗi:** User A tắt `share_health`, nhưng user B cùng gia đình vẫn xem được đơn thuốc của A qua API prescriptions  
**Tác động:** Vi phạm cài đặt quyền riêng tư của người dùng; dữ liệu y tế nhạy cảm bị lộ  
**Fix:** Đồng bộ logic `sameFamily()` trong prescription.ts với health.ts — thêm `AND target.share_health=1`

---

### BUG-005 — orderCode = Date.now() có thể trùng
**File:** `server/src/routes/subscription.ts:134`  
**Mô tả:**
```typescript
const orderCode = Date.now()  // millisecond timestamp
```
PayOS yêu cầu `orderCode` unique. Nếu 2 checkout request cùng family (hoặc khác family, vì orderCode là global unique) xảy ra trong cùng 1ms, sẽ có collision  
**Tình huống lỗi:** Cao hơn trong môi trường load cao hoặc khi client retry tức thì sau timeout  
**Tác động:** PayOS có thể reject checkout thứ 2, giao dịch fail; hoặc worse — 2 transaction DB với cùng orderCode khiến webhook lookup sai  
**Fix:** `orderCode = Date.now() * 1000 + Math.floor(Math.random() * 1000)` hoặc dùng atomic counter từ DB

---

### BUG-006 — subscriptionExpiry.ts không dùng transaction khi downgrade
**File:** `server/src/services/subscriptionExpiry.ts`  
**Mô tả:** Cron job hạ gói khi hết hạn thực hiện nhiều UPDATE (subscriptions, families) không trong transaction  
**Tình huống lỗi:** Process crash / DB timeout giữa chừng → subscriptions bị downgrade nhưng families.subscription_plan vẫn là gói cũ (hoặc ngược lại)  
**Tác động:** Trạng thái dữ liệu không nhất quán; user vẫn thấy gói premium trong app nhưng hệ thống tính toán theo gói free  
**Fix:** Wrap trong transaction

---

### BUG-007 — Admin token không có cơ chế revoke
**File:** `server/src/config/adminAuth.ts`, `server/src/middleware/adminAuth.ts`  
**Mô tả:** Admin token JWT có TTL 60 phút, không có blacklist/revocation, không lưu jti vào DB. Nếu admin token bị lộ (qua browser history, network log) không có cách thu hồi trước TTL  
**Tình huống lỗi:** Admin logout → token vẫn valid 60 phút tiếp theo; hoặc attacker có token trong tay  
**Tác động:** Unauthorized admin access tới toàn bộ admin API trong cửa sổ 60 phút  
**Fix:** Lưu jti vào in-memory Set khi logout, check jti trong requireAdminToken; hoặc giảm TTL xuống 15 phút

---

### BUG-008 — DELETE medication không xóa file ảnh đơn thuốc
**File:** `server/src/routes/health.ts` — DELETE `/medications/:id`  
**Mô tả:** Khi xóa thuốc, code không xóa file ảnh đơn thuốc liên quan trên disk  
**Tình huống lỗi:** User xóa thuốc → file ảnh vẫn tồn tại trong `uploads/` mãi mãi  
**Tác động:** Disk leak — tích lũy file rác, ảnh hưởng dung lượng; dữ liệu nhạy cảm (ảnh đơn thuốc) không được xóa theo yêu cầu GDPR-like  
**Fix:** Query `prescription_scans` để lấy file_path, `fs.unlink()` sau DELETE

---

### BUG-009 — Mock checkout không check transaction
**File:** `server/src/routes/subscription.ts:164–178`  
**Mô tả:** Mock checkout (dev/test) thực hiện 3 query (INSERT transactions, UPDATE subscriptions, UPDATE families) riêng lẻ không trong transaction — giống lỗi webhook  
**Tình huống lỗi:** Tương tự BUG-001 ở môi trường dev  
**Tác động:** Trạng thái không nhất quán trong dev, gây bug khó debug  
**Fix:** Wrap trong transaction

---

### BUG-010 — PayOS `getPayOS()` silently uses empty credentials
**File:** `server/src/services/payosService.ts:8–10`  
**Mô tả:**
```typescript
_payos = new PayOS(
  process.env.PAYOS_CLIENT_ID ?? '',   // empty string nếu không set
  process.env.PAYOS_API_KEY ?? '',
  process.env.PAYOS_CHECKSUM_KEY ?? '',
)
```
PayOS SDK khởi tạo với empty strings, không throw. Webhook signature verification có thể pass với empty checksum key  
**Tình huống lỗi:** `.env` production thiếu PAYOS_CHECKSUM_KEY → `verifyWebhookData` có thể verify thành công với giá trị rác → attacker gửi fake webhook  
**Tác động:** Attacker có thể giả mạo webhook nâng cấp gói miễn phí  
**Fix:** Thêm vào `validateProductionEnv()`: check PAYOS_CLIENT_ID/API_KEY/CHECKSUM_KEY nếu PAYMENT_PROVIDER=payos; throw ngay trong getPayOS() nếu key trống

---

## 5. VẤN ĐỀ UX

### UX-001 — SMS login hiện trong UI nhưng không hoạt động ở production
**File:** `src/screens/onboarding/PhoneInputScreen.tsx` (và AppNavigator)  
**Mô tả:** UI vẫn có màn hình nhập SĐT, nhưng tính năng bị disabled hoàn toàn ở production (xem BUG-002)  
**Tác động:** User lớn tuổi không có email sẽ bị mất khi thấy option SĐT rồi gặp thông báo lỗi

---

### UX-002 — font_size hardcode trong OTPVerifyScreen
**File:** `src/screens/onboarding/OTPVerifyScreen.tsx`  
**Mô tả:** `font_size` hardcode là `'x-large'` thay vì đọc từ user profile server (field `font_size` trong bảng users)  
**Tác động:** Elder không được áp font size đã set trong profile → UX inconsistent

---

### UX-003 — Pagination không có total count
**File:** `server/src/routes/notification.ts`, `server/src/routes/greeting.ts`  
**Mô tả:** GET /notifications và GET /greetings trả `unread_count` nhưng không trả `total` — client không biết còn bao nhiêu trang  
**Tác động:** Không thể hiển thị "trang 1 / 5" hay "20 trong 150 thông báo"; UX load-more đơn giản nhưng không scalable

---

### UX-004 — Offline queue không lưu visibility_scope
**File:** `src/screens/timeline/CreateMemoryScreen.tsx` (comment code)  
**Mô tả:** Khi tạo memory offline, `visibility_scope` (family / group) không được lưu vào offline queue  
**Tác động:** Memory được sync khi online sẽ dùng visibility_scope mặc định, sai với ý định user  
**Fix:** Serialize toàn bộ payload memory vào queue, bao gồm visibility_scope

---

### UX-005 — Client-side OTP lock 3 lần inconsistent với server 10/10min
**File:** `src/screens/onboarding/OTPVerifyScreen.tsx:clientWrongAttempts`  
**Mô tả:** Client lock sau 3 lần sai (60s), server limit là 10/10min. Người dùng có thể bị lock ở client sau 3 lần nhưng server vẫn cho phép thêm 7 lần  
**Tác động:** UX confusing — bị khóa 60s ở app nhưng thực ra server vẫn OK; hoặc ngược lại: dùng web bypass client lock

---

### UX-006 — CreateMemoryScreen bắt buộc ≥1 ảnh
**File:** `src/screens/timeline/CreateMemoryScreen.tsx`  
**Mô tả:** `selectedPhotos.length === 0` → block submit. Tuy nhiên SRS có thể cho phép memory text-only (chỉ title + story + mood)  
**Tác động:** User không thể ghi lại kỷ niệm không có ảnh (câu chuyện thuần văn bản)

---

## 6. VẤN ĐỀ BẢO MẬT

### SEC-001 — REFRESH_SECRET dự đoán được (xem BUG-003)
**Mức độ:** Critical  
**CVSS sơ bộ:** 8.1 (High)

---

### SEC-002 — Prescription lộ dữ liệu y tế bỏ qua share_health (xem BUG-004)
**Mức độ:** High  
**CVSS sơ bộ:** 6.5 (Medium-High)

---

### SEC-003 — PayOS webhook có thể bị giả mạo nếu CHECKSUM_KEY trống (xem BUG-010)
**Mức độ:** High  
**CVSS sơ bộ:** 7.5

---

### SEC-004 — In-memory rate limit reset khi server restart
**File:** `server/src/middleware/rateLimit.ts`  
**Mô tả:** Rate limit dùng `Map` trong bộ nhớ process. Restart server (deploy, crash) → reset toàn bộ rate limit counters  
**Tình huống tấn công:** Attacker brute-force OTP → server restart (hoặc force restart qua DoS nhỏ) → counter về 0 → tiếp tục brute-force  
**Tác động:** Rate limit không bảo vệ được sau restart; OTP brute force khả thi trong cửa sổ giữa 2 restart  
**Fix:** Redis/DB-backed rate limit, hoặc thêm OTP attempt limit vào DB (đã có `otp_codes.attempts` — extend tương tự)

---

### SEC-005 — `.env.example` hướng dẫn GRANT ALL PRIVILEGES
**File:** `server/.env.example`  
**Mô tả:** `GRANT ALL PRIVILEGES ON *.*` cho production MySQL user — quá rộng  
**Tác động:** Nếu DB credential bị lộ (SQL injection, env dump), attacker có thể DROP DATABASE, đọc `mysql.user`, tạo backdoor account  
**Fix:** Principle of least privilege: `GRANT SELECT, INSERT, UPDATE, DELETE ON goldenmemories.* TO 'app'@'localhost'`

---

### SEC-006 — Không có HTTPS enforcement ở Express
**File:** `server/src/index.ts`  
**Mô tả:** Express tin tưởng Cloudflare/nginx cho HTTPS, không có redirect HTTP→HTTPS tại app level  
**Tác động:** Nếu Cloudflare/nginx bị bypass (internal network, misconfiguration), traffic HTTP unencrypted  
**Fix:** Middleware redirect HTTP→HTTPS, hoặc HSTS header (đã có một số security headers qua helmet)

---

### SEC-007 — Invite code brute force window mỗi restart
**File:** `server/src/routes/family.ts` — rate limit join  
**Mô tả:** Rate limit join (20/10min) cũng là in-memory, reset khi restart (xem SEC-004). 6-char alphanumeric invite code = ~2.18 tỷ combinations — với rate limit đúng là an toàn, nhưng sau restart attacker có 20 thử lại ngay  
**Tác động:** Mức độ thấp vì cần nhiều restart, nhưng cùng root cause với SEC-004

---

### SEC-008 — Admin /families GET không phân trang, hardcode LIMIT 200
**File:** `server/src/routes/admin.ts:199`  
**Mô tả:**
```sql
ORDER BY f.created_at DESC LIMIT 200
```
Không có pagination, không có filter  
**Tác động:** Khi có >200 gia đình, admin không thấy hết; query ngày càng nặng

---

## 7. VẤN ĐỀ HIỆU NĂNG

### PERF-001 — Event search scan in-memory ±365 ngày
**File:** `server/src/routes/search.ts`  
**Mô tả:** Để tìm recurring events, server query toàn bộ events của family rồi dùng `getOccurrences()` lọc in-memory trong phạm vi ±365 ngày  
**Tình huống lỗi:** Family có 1000+ recurring events → scan ~730 ngày × 1000 events = 730,000 iterations per search request  
**Tác động:** Response time tăng tuyến tính theo số event; CPU spike trên shared VPS  
**Fix:** Thêm index `(family_id, solar_date)` (đã có từ migration 018), thêm pre-filter SQL trước khi mở rộng recurrence

---

### PERF-002 — N+1 trong admin /users — subquery trong SELECT
**File:** `server/src/routes/admin.ts:157`  
**Mô tả:**
```sql
(SELECT COUNT(*) FROM family_members fm WHERE fm.user_id=u.id) AS family_count
```
Correlated subquery chạy 1 lần/row kết quả — với `LIMIT 100` = 100 subqueries  
**Tác động:** Với 100 users/page, 101 query thay vì 1 JOIN; ảnh hưởng nhỏ nhưng pattern cần sửa  
**Fix:** `LEFT JOIN (SELECT user_id, COUNT(*) n FROM family_members GROUP BY user_id) fc ON fc.user_id=u.id`

---

### PERF-003 — Thiếu index notifications(user_id, is_read)
**File:** DB schema  
**Mô tả:** GET /notifications WHERE user_id=? AND is_read=0 ORDER BY created_at DESC — không có composite index  
**Tác động:** Full table scan trên `notifications` khi filter unread; chậm khi bảng lớn  
**Fix:**
```sql
CREATE INDEX IF NOT EXISTS idx_notif_user_read ON notifications(user_id, is_read, created_at DESC);
```

---

### PERF-004 — Thiếu index memory_reactions(memory_id, user_id)
**File:** DB schema  
**Mô tả:** Check `SELECT id FROM memory_reactions WHERE memory_id=? AND user_id=?` không có composite index  
**Tác động:** Table scan trên reactions khi memory phổ biến có nhiều reactions  
**Fix:**
```sql
CREATE UNIQUE INDEX IF NOT EXISTS idx_reactions_mem_user ON memory_reactions(memory_id, user_id);
```

---

### PERF-005 — TTS synthesizeToFile không có retry
**File:** `server/src/services/ttsService.ts` (hoặc tương đương)  
**Mô tả:** Gọi Supertonic TTS server local, không có retry logic nếu request fail  
**Tác động:** Voice reminder cron job fail silently nếu TTS server tạm unavailable  
**Fix:** Retry 2-3 lần với exponential backoff trước khi skip

---

### PERF-006 — GET /admin/timeseries với 3 aggregation queries song song
**File:** `server/src/routes/admin.ts:113`  
**Mô tả:** 3 query `Promise.all` — tốt về concurrency nhưng mỗi query GROUP BY trên visit_logs toàn bộ history  
**Tác động:** Với visit_logs lớn (hàng triệu dòng), mỗi page load admin tính lại toàn bộ  
**Fix:** Cache kết quả timeseries 15 phút (in-memory hoặc DB); visit_logs nên có partition/archive strategy

---

## 8. VẤN ĐỀ DATABASE

### DB-001 — Thiếu index notifications(user_id, is_read) (xem PERF-003)

### DB-002 — Thiếu index memory_reactions(memory_id, user_id) (xem PERF-004)

### DB-003 — Thiếu index memories(created_by) cho filter uploaded_by
**File:** `server/src/routes/memory.ts` — GET /:fid/memories  
**Mô tả:** Filter `WHERE m.family_id=? AND m.created_by=?` không có index phụ trên `created_by`  
**Fix:**
```sql
CREATE INDEX IF NOT EXISTS idx_memories_created_by ON memories(created_by);
```

### DB-004 — subscriptions có thể không tồn tại cho family mới
**File:** `server/src/routes/subscription.ts:235–238`  
**Mô tả:** GET /subscription lazy-create subscription record nếu không có — nhưng không phải tất cả route đều có logic này  
**Tác động:** Một số route query subscriptions trực tiếp mà không kiểm tra NULL, có thể trả về null plan  
**Fix:** Trigger `AFTER INSERT ON families` tự tạo subscription record, hoặc thêm lazy-init vào shared helper

### DB-005 — GRANT ALL PRIVILEGES trong `.env.example` (xem SEC-005)

### DB-006 — Không có foreign key constraint trên visit_logs
**File:** Schema migrations  
**Mô tả:** `visit_logs.user_id` không có FK constraint → có thể chứa user_id của user đã xóa  
**Tác động:** Thống kê admin có thể đếm ghost visits của deleted users  
**Fix:** `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL` hoặc cleanup job

### DB-007 — transactions không có index trên gateway_tx_id
**File:** `server/src/routes/subscription.ts:189`  
**Mô tả:** Webhook lookup: `WHERE gateway_tx_id=? AND status='pending'` — không thấy index trên `gateway_tx_id` trong migrations  
**Tác động:** Full table scan trên transactions khi webhook arrives  
**Fix:**
```sql
CREATE INDEX IF NOT EXISTS idx_tx_gateway_id ON transactions(gateway_tx_id);
```

---

## 9. VẤN ĐỀ KIẾN TRÚC

### ARCH-001 — PLAN_META định nghĩa ở 2 nơi
**File:** `server/src/routes/subscription.ts:16–21`, `web/src/config/constants.ts`  
**Mô tả:** Giá, dung lượng, số thành viên theo gói được hardcode ở cả server và web. Comment trong code đã note từng bị lệch nhau (web đổi giá nhưng server không cập nhật)  
**Tác động:** Drift giữa 2 nơi, tiềm ẩn hiển thị giá sai vs tính tiền thật  
**Fix:** Single source of truth: PLAN_META expose qua API `/v1/subscriptions/plans` (đã có), web fetch từ API thay vì hardcode

### ARCH-002 — Rate limit in-memory không scale
**File:** `server/src/middleware/rateLimit.ts`  
**Mô tả:** Map-based rate limit không share state giữa instances, reset khi restart  
**Tác động:** Không scale horizontal; security degraded sau restart (xem SEC-004)  
**Fix:** Redis-backed rate limit (ioredis + sliding window), hoặc nếu single-instance luôn: persist counters vào DB với TTL

### ARCH-003 — SMS auth architecture không rõ ràng
**Mô tả:** `SMS_LOGIN_ENABLED = DEV_OTP_ENABLED` nghĩa là chưa có SMS provider production. Không có ADR về SMS strategy  
**Tác động:** Tính năng đăng nhập SĐT — use case quan trọng với user lớn tuổi — hoàn toàn không available  
**Fix:** ADR quyết định SMS provider (ESMS, Twilio, Zalo Notification Service); implement hoặc remove UI phone login

### ARCH-004 — Subscription/families state sync dễ desync
**Mô tả:** `families.subscription_plan` là denormalization của `subscriptions.plan` — cần update đồng thời 2 bảng ở 3 chỗ (webhook, mock checkout, subscription expiry). Đã có BUG-001, BUG-006, BUG-009  
**Fix:** Bỏ `families.subscription_plan` denorm field, join với subscriptions khi cần; hoặc dùng DB trigger để sync

### ARCH-005 — Offline queue không đủ mạnh
**File:** `src/screens/timeline/CreateMemoryScreen.tsx`  
**Mô tả:** Queue offline đơn giản, không lưu đầy đủ payload (thiếu visibility_scope), không có exponential backoff, không có max retry limit  
**Tác động:** Memories có thể bị enqueue vô hạn nếu network lỗi liên tục; visibility sai sau sync  
**Fix:** Persist full payload, thêm retry count, TTL cho queue items, background sync service đúng chuẩn

---

## 10. DANH SÁCH BUG

| ID | Mức độ | File | Mô tả ngắn |
|----|--------|------|------------|
| BUG-001 | 🔴 Critical | subscription.ts:196 | PayOS webhook 3 UPDATE không transaction |
| BUG-002 | 🔴 Critical | auth.ts | SMS login luôn disabled ở production |
| BUG-003 | 🔴 Critical | jwt.ts | REFRESH_SECRET fallback có thể đoán |
| BUG-004 | 🟠 High | prescription.ts | sameFamily() bỏ qua share_health flag |
| BUG-005 | 🟠 High | subscription.ts:134 | orderCode = Date.now() có thể trùng |
| BUG-006 | 🟠 High | subscriptionExpiry.ts | Downgrade cron không có transaction |
| BUG-007 | 🟠 High | adminAuth.ts | Admin token không có revoke |
| BUG-008 | 🟠 High | health.ts | DELETE medication không xóa file ảnh |
| BUG-009 | 🟡 Medium | subscription.ts:164 | Mock checkout không có transaction |
| BUG-010 | 🟠 High | payosService.ts:8 | PayOS silently uses empty credentials |
| BUG-011 | 🟡 Medium | notification.ts | Pagination không có total count |
| BUG-012 | 🟡 Medium | greeting.ts | Pagination không có total count |
| BUG-013 | 🟡 Medium | CreateMemoryScreen | Offline queue thiếu visibility_scope |
| BUG-014 | 🟢 Low | OTPVerifyScreen | Client lock 3 lần inconsistent với server |
| BUG-015 | 🟢 Low | admin.ts:199 | /admin/families LIMIT 200 cứng, no pagination |

---

## 11. DANH SÁCH CẢI TIẾN

| ID | Ưu tiên | Loại | Mô tả |
|----|---------|------|-------|
| IMP-001 | P0 | Security | Thêm validation PAYOS_CHECKSUM_KEY và REFRESH_TOKEN_SECRET vào validateProductionEnv() |
| IMP-002 | P0 | Correctness | Wrap webhook + mock checkout + expiry cron trong transactions |
| IMP-003 | P0 | Security | Fix prescription.ts sameFamily() thêm share_health check |
| IMP-004 | P1 | Security | Redis-backed rate limit (hoặc DB-backed) |
| IMP-005 | P1 | UX | SMS login: implement real provider hoặc ẩn UI khỏi production |
| IMP-006 | P1 | Performance | Thêm indexes: notifications(user_id,is_read), memory_reactions(memory_id,user_id), memories(created_by), transactions(gateway_tx_id) |
| IMP-007 | P1 | Security | Admin token revocation (jti blacklist in-memory Set, clear on logout) |
| IMP-008 | P1 | Correctness | Fix DELETE medication xóa file ảnh |
| IMP-009 | P2 | UX | Thêm total count vào pagination response (notifications, greetings) |
| IMP-010 | P2 | UX | Fix offline queue lưu đầy đủ payload kể cả visibility_scope |
| IMP-011 | P2 | UX | Đọc font_size từ user profile thay vì hardcode 'x-large' |
| IMP-012 | P2 | Architecture | Single source of truth cho PLAN_META (API endpoint đã có, web fetch thay vì hardcode) |
| IMP-013 | P2 | DB | Bỏ families.subscription_plan denorm hoặc dùng DB trigger để sync |
| IMP-014 | P2 | Performance | Cache admin timeseries 15 phút |
| IMP-015 | P3 | DB | FK constraint trên visit_logs.user_id |
| IMP-016 | P3 | Performance | Fix N+1 admin /users (correlated subquery → JOIN) |
| IMP-017 | P3 | Security | DB user Principle of Least Privilege (không GRANT ALL) |
| IMP-018 | P3 | UX | Quyết định rõ: text-only memory có được phép không (bỏ check photo mandatory) |

---

## 12. CHECKLIST THIẾU

| Hạng mục | Trạng thái | Ghi chú |
|----------|-----------|---------|
| SMS gateway production | ❌ Thiếu | Tính năng core, chưa implement |
| Unit tests | ❌ Thiếu | Không thấy test file nào trong scope review |
| Integration tests | ❌ Thiếu | Không có test cho auth flow, payment webhook |
| Redis rate limit | ❌ Thiếu | In-memory không production-ready |
| DB backup strategy | ⚠️ Chưa rõ | Không thấy trong scope review |
| Payment reconciliation | ❌ Thiếu | Không có job đối soát giao dịch PayOS vs DB |
| GDPR/data deletion | ⚠️ Partial | DELETE /me anonymizes, nhưng file ảnh prescriptions không xóa (BUG-008) |
| Error monitoring (Sentry/etc) | ⚠️ Chưa rõ | Không thấy error tracking integration |
| Health check endpoint | ✅ Có | `/health` endpoint tồn tại |
| Graceful shutdown | ✅ Có | SIGTERM/SIGINT handled |
| Presigned upload security | ✅ Tốt | Content-Type whitelist, ownership check |
| IDOR prevention | ✅ Tốt | requireFamilyMember trên hầu hết routes |
| SQL injection | ✅ Tốt | Parameterized queries khắp nơi |
| XSS prevention | ✅ Tốt | Content-Type whitelist ngăn SVG upload |
| CSRF | ✅ N/A | Stateless JWT, không dùng cookie |
| Rate limiting auth | ✅ Có | OTP, login, checkout đều có |
| Secrets không commit | ✅ Tốt | `.env.example` không có secrets thật |
| Timezone handling | ✅ Tốt | CONVERT_TZ, vnMidnightUTC cẩn thận |
| Elder invariant | ✅ Tốt | Block ở server, không chỉ UI |

---

## 13. ĐIỂM SỐ (0–10 mỗi hạng mục)

| Hạng mục | Điểm | Nhận xét |
|----------|------|---------|
| **Logic/Correctness** | 6.5/10 | PayOS webhook bug nghiêm trọng; prescription share_health miss; nhiều nơi thiếu transaction |
| **Security** | 7.0/10 | IDOR tốt, admin tách biệt tốt; nhưng REFRESH_SECRET fallback, rate limit reset, PayOS empty key là điểm yếu |
| **UX/Frontend** | 7.5/10 | SMS không hoạt động; offline queue thiếu; pagination thiếu total; font_size hardcode |
| **Performance** | 7.0/10 | Có index cơ bản; thiếu composite index quan trọng; in-memory rate limit; event search in-memory |
| **Architecture** | 7.5/10 | Structure tốt, middleware rõ ràng; nhưng PLAN_META dual-source, families.subscription_plan desync risk |
| **Database Design** | 7.5/10 | Schema sạch, utf8mb4, migration đúng chuẩn; thiếu một số index và FK |
| **Code Quality** | 8.5/10 | TypeScript đúng, không dùng any, comment có ích, không docstring thừa |
| **Test Coverage** | 2.0/10 | Không thấy test nào — critical gap |
| **Scalability** | 6.0/10 | In-memory rate limit, in-memory event scan, no Redis — không scale horizontally |
| **API Design** | 8.0/10 | RESTful nhất quán, error response chuẩn, validation tốt, rate limit đúng chỗ |
| **TỔNG THỂ** | **6.75/10** | Project có nền tảng tốt và nhiều pattern đúng; điểm kéo xuống là thiếu tests, SMS chưa implement, transaction gaps, và rate limit không production-ready |

---

## 14. KẾ HOẠCH SỬA THEO ƯU TIÊN

### P0 — Phải sửa trước khi ship production
_(Risk: data loss, financial inconsistency, security breach)_

| Thứ tự | Việc cần làm | File | Ước tính |
|--------|-------------|------|---------|
| 1 | Wrap PayOS webhook 3 UPDATEs trong transaction | subscription.ts:196–201 | 30 phút |
| 2 | Wrap mock checkout 3 queries trong transaction | subscription.ts:164–178 | 20 phút |
| 3 | Wrap subscriptionExpiry downgrade trong transaction | subscriptionExpiry.ts | 30 phút |
| 4 | Fix prescription.ts sameFamily() thêm AND target.share_health=1 | prescription.ts | 15 phút |
| 5 | validateProductionEnv() check REFRESH_TOKEN_SECRET phải set riêng | env.ts | 15 phút |
| 6 | validateProductionEnv() check PAYOS_CHECKSUM_KEY nếu provider=payos | env.ts | 15 phút |
| 7 | Fix getPayOS() throw nếu any credential trống | payosService.ts | 10 phút |

### P1 — Sửa trong sprint tiếp theo
_(Risk: security degradation, important UX broken)_

| Thứ tự | Việc cần làm | File |
|--------|-------------|------|
| 8 | Add DB index: transactions(gateway_tx_id) | migration mới |
| 9 | Add DB index: notifications(user_id, is_read, created_at) | migration mới |
| 10 | Add DB index: memory_reactions(memory_id, user_id) UNIQUE | migration mới |
| 11 | Add DB index: memories(created_by) | migration mới |
| 12 | Admin token: lưu jti khi logout, validate jti trong requireAdminToken | adminAuth.ts |
| 13 | Fix DELETE /medications/:id xóa file ảnh prescription | health.ts |
| 14 | Quyết định SMS: implement ESMS/Twilio hoặc ẩn UI phone login | auth.ts + AppNavigator |
| 15 | orderCode = Date.now() → thêm random suffix | subscription.ts:134 |

### P2 — Backlog ưu tiên cao
_(Risk: UX/data quality issues)_

| Thứ tự | Việc cần làm | File |
|--------|-------------|------|
| 16 | Thêm total count vào GET /notifications và GET /greetings | notification.ts, greeting.ts |
| 17 | Offline queue lưu đầy đủ payload kể cả visibility_scope | CreateMemoryScreen.tsx |
| 18 | OTPVerifyScreen đọc font_size từ user profile | OTPVerifyScreen.tsx |
| 19 | Admin /families thêm pagination (LIMIT + OFFSET params) | admin.ts |
| 20 | DB user MySQL: Principle of Least Privilege | ops/docs |

### P3 — Tech debt
| Thứ tự | Việc cần làm |
|--------|-------------|
| 21 | Viết integration tests cho auth flow (OTP, Google, email) |
| 22 | Viết integration tests cho PayOS webhook |
| 23 | Cân nhắc Redis rate limit cho production |
| 24 | Bỏ families.subscription_plan denorm hoặc sync bằng trigger |
| 25 | FK constraint: visit_logs.user_id ON DELETE SET NULL |
| 26 | N+1 fix admin /users (correlated subquery → JOIN) |
| 27 | Cache admin timeseries 15 phút |

---

*Review này được thực hiện bằng đọc code static — không có runtime profiling hay pentest thực tế. Các finding được đánh giá dựa trên code path analysis.*
