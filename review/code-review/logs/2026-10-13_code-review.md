# Code Review Toàn Diện — 2026-10-13

> **Phạm vi:** Toàn bộ monorepo GoldenCare — server/, web/, src/ (React Native), migrations/  
> **Phương pháp:** Expert review toàn diện theo 17 tiêu chí  
> **Người review:** Claude Sonnet 4.6 (AI-assisted review)  
> **So sánh với:** [2026-09-30_review-full.md](2026-09-30_review-full.md)

---

## Tóm tắt điểm số

| Hạng mục | Điểm (0–10) | Nhận xét nhanh |
|---|---|---|
| 1. Logic / Business bugs | 7.5 | Một vài edge case còn sót, xử lý race condition tốt |
| 2. UX | 6.0 | Home quá tải, flow AddElder thiếu hướng dẫn (xem UX audit riêng) |
| 3. Architecture | 7.5 | Monorepo rõ ràng, 2 frontend tách biệt đúng |
| 4. Backend | 8.0 | API chuẩn, transaction đúng chỗ, N+1 đã xử lý nhiều điểm |
| 5. Frontend | 7.0 | State management ổn, có vài memory/stale-cache issue nhỏ |
| 6. Database | 7.5 | Schema hợp lý, thiếu 2–3 index quan trọng |
| 7. Security | 8.5 | Kiến trúc auth tốt, rate limit có blind spot |
| 8. Performance | 7.0 | Upload/cron còn single-instance assumptions |
| 9. Code Quality | 8.5 | Comment giải thích WHY xuất sắc, ít tech debt |
| 10. Scalability | 6.0 | Nhiều giả định single-instance (rate limit, uploads, cron) |
| 11. Test coverage | 4.0 | Không có automated test trong codebase |
| 12. Bug-finding | 7.5 | 3 lỗ hổng logic nhỏ tìm được |
| 13. Feature evaluation | 7.5 | Xem bảng chi tiết bên dưới |
| **Tổng (trung bình)** | **7.2** | Tốt cho pre-beta, một số điểm cần chú ý trước scale |

---

## 1. Logic / Business Bugs

### BUG-001 · Upload token `created_by = NULL` cho phép bất kỳ user nào dùng

**File:** `server/src/routes/upload.ts:30`  
**Mức độ:** 🟠 High

```typescript
if (token.created_by && token.created_by !== req.user!.id) {
  res.status(403).json(...)
  return
}
```

Khi `created_by` là `NULL` (token ẩn danh/presign từ flow cũ), điều kiện `token.created_by &&` trả `false` → skip check owner. Bất kỳ user đã đăng nhập nào biết tên file đều upload được vào token người khác đã tạo.

**Fix:** Thêm điều kiện tường minh:
```typescript
if (!token.created_by || token.created_by !== req.user!.id) {
  res.status(403)...
}
```
Trừ khi flow presign ẩn danh là cố ý — nếu vậy cần comment rõ.

---

### BUG-002 · Invite code uniqueness check có race condition window

**File:** `server/src/routes/family.ts:52–60`  
**Mức độ:** 🟡 Medium

```typescript
let inviteCode = randomInviteCode()
while (await queryOne('SELECT id FROM families WHERE invite_code=?', [inviteCode])) {
  inviteCode = randomInviteCode()
}
// ... nhiều thao tác DB khác ...
await query('INSERT INTO families ...invite_code...')
```

Giữa check và INSERT có khoảng ~50ms. Hai request đồng thời có thể cùng nhận một code rồi cùng INSERT — cái sau sẽ vi phạm UNIQUE constraint và trả 500 thay vì 409.

**Fix:** Thêm try/catch trên INSERT để bắt `ER_DUP_ENTRY` và retry, hoặc sinh nhiều candidate codes rồi dùng `INSERT IGNORE` + kiểm tra `affectedRows`.

---

### BUG-003 · `ensureLogsForUser` (health route, per-user) vẫn N+1 INSERT

**File:** `server/src/services/medicationLogs.ts:18–34`  
**Mức độ:** 🟡 Medium

Hàm `ensureLogsForUser` dùng trong route GET khi user mở app (lazy-generate) vẫn loop `await query(INSERT IGNORE ...)` cho từng `(medication, time)` — N round-trips. Trong khi `ensureLogsForAllUsers` (cron) đã được tối ưu dùng batch INSERT.

**Ảnh hưởng:** Ông/bà có 5 thuốc × 4 giờ = 20 INSERT riêng lẻ mỗi lần mở app (nếu ngày mới chưa có log). Ở 1000 DAU → 20,000 INSERT/ngày từ cold open.

**Fix:** Áp dụng cùng pattern batch INSERT từ `ensureLogsForAllUsers` vào `ensureLogsForUser`.

---

### BUG-004 · Thumbnail query trong `by-range` không limit per memory_id ở DB

**File:** `server/src/routes/memory.ts:83–90`  
**Mức độ:** 🟢 Low

```sql
SELECT memory_id, thumbnail_url FROM photos WHERE memory_id IN (...)
ORDER BY created_at ASC
```

Với 500 kỷ niệm (LIMIT 500), query này kéo TẤT CẢ thumbnails của 500 kỷ niệm đó rồi client-side limit 3 mỗi cái. Gia đình nhiều ảnh (vd 50 ảnh/kỷ niệm) → 25,000 rows trả về.

**Fix:** Dùng window function:
```sql
SELECT memory_id, thumbnail_url FROM (
  SELECT memory_id, thumbnail_url,
         ROW_NUMBER() OVER (PARTITION BY memory_id ORDER BY created_at ASC) AS rn
  FROM photos WHERE memory_id IN (...)
) t WHERE rn <= 3
```

---

## 2. UX (tóm tắt — xem UX Audit đầy đủ)

→ [`../ux-audit/usability-findings.md`](../ux-audit/usability-findings.md)

Top 3 P1 đã xác nhận qua code:
- **F-001:** Home 12–14 widget đồng thời (`GrandchildHomePage.tsx`)
- **F-002:** LoginPage không phân biệt đăng ký/đăng nhập
- **F-003:** AddElderPage thiếu hướng dẫn từng bước

---

## 3. Architecture

**Điểm mạnh:**
- Monorepo 4 module tách biệt rõ ràng (server/web/src/supertonic)
- 2 frontend không share component/token — đúng ADR-0005
- Route file-per-feature dễ maintain
- Middleware chain: `requireAuth → requireFamilyMember → requireGroupAccess` đúng thứ tự
- `express-async-errors` tránh process crash
- `hideStorageIfElder` ở data layer thay vì chỉ UI layer

**Điểm yếu:**
- File upload lưu local disk → single-point-of-failure, không scale horizontally
- Cron jobs chạy trong cùng Node process → blocking risk khi load cao
- Không có job queue (Bull/Bee-Queue) cho heavy tasks

---

## 4. Backend

### 4.1 API Design

Tốt: RESTful nhất quán, versioning `/v1/`, error format `{success, error}` đồng nhất.

**Vấn đề nhỏ:**
- `GET /v1/families/:fid/photos` gọi thêm `SELECT family_group_id FROM families WHERE id=?` trên mọi request (cùng với `calendar-dots`, `by-range`, `memories`). Chuỗi này có thể extract thành middleware đính `req.familyGroupId`.

### 4.2 Transactions

Tốt: Tất cả write quan trọng đều có transaction:
- Refresh token rotation (DELETE + INSERT atomic)
- Subscription upgrade (3 bảng atomic)
- PayOS webhook (double-claim với `UPDATE ... WHERE status='pending'` → idempotent)
- Member join với member-limit check (FOR UPDATE lock)

### 4.3 N+1 Query

Đã xử lý:
- `by-range` thumbnails (dùng IN, client-side limit) ✅ (nhưng có BUG-004)
- `ensureLogsForAllUsers` batch INSERT ✅
- `ensureLogsForUser` vẫn N+1 ❌ (BUG-003)

---

## 5. Frontend

### 5.1 State Management

Tốt:
- `useCachedState` + `pageCache` → instant page load khi quay lại
- `Promise.allSettled` thay vì `Promise.all` → từng widget tự handle lỗi
- `alive` flag trong useEffect cleanup → tránh setState sau unmount

**Vấn đề:**
- `GettingStartedChecklist` và `OnboardingTour` dùng localStorage → reset khi clear cache. Không sync giữa thiết bị.
- `useCachedState` store in memory (không persist across refresh) nhưng code phụ thuộc vào đó như cache — nếu server trả lỗi lần đầu, user thấy empty state không phải error.

### 5.2 Security (Frontend)

Tốt:
- Elder check thêm ở component level (`isElder = user?.role === 'elder'`) ngoài route guard
- Không hardcode màu (tokens-based)
- Không dùng `any` TypeScript (theo rule)

---

## 6. Database

### 6.1 Schema

Tốt:
- UUID primary keys (không leak record count)
- `utf8mb4_unicode_ci` đúng cho tiếng Việt
- Soft-delete cho users (anonymize + private data hard-delete)
- Dual storage lunar/solar calendar (đúng business requirement)

### 6.2 Missing Indexes

| Bảng | Cột cần index | Lý do |
|---|---|---|
| `family_members` | `(user_id)` | `requireFamilyMember`, `sameFamily()` query mọi request |
| `medication_logs` | `(user_id, log_date)` | `GET /health/medications/today` → full scan nếu không có |
| `refresh_tokens` | `(user_id)` | `DELETE FROM refresh_tokens WHERE user_id=?` khi logout all |
| `memories` | `(family_group_id, visibility_scope)` | filter `visibility_scope='group'` cross-nhánh |

**Lưu ý:** `family_members` hiện có UNIQUE KEY `uq_family_user (family_id, user_id)` — nhưng không có index trên `(user_id)` riêng cho lookup ngược.

### 6.3 refresh_tokens.token

`VARCHAR(512)` nhưng giá trị thực là SHA-256 hex (64 ký tự) — lãng phí 448 bytes/row. Không critical nhưng đáng note.

---

## 7. Security

### Điểm mạnh (đã được review trước 2026-09-30, vẫn đúng)
- JWT access 7 ngày + refresh 30 ngày với rotation
- jti UUID ngăn duplicate refresh token
- Rate limit dual-key (IP + body field)
- OTP dev bypass double-guarded (`ALLOW_DEV_OTP=1 AND NODE_ENV !== 'production'`)
- IDOR protection qua `requireFamilyMember` middleware
- `sameFamily()` + `share_health` check cho health data
- SVG blocked trong upload (XSS protection)
- Path traversal mitigated với `path.basename`
- Webhook idempotent (claim pattern)

### Điểm yếu mới phát hiện

**SEC-001: Rate limit in-memory → bypass khi multi-instance**  
**File:** `server/src/middleware/rateLimit.ts`  
**Mức độ:** 🟡 Medium (hiện chưa multi-instance nhưng là tech debt khi scale)

Counter lưu trong RAM (`Map<string, ...>`). Restart process reset counter. Nếu sau này chạy 2 instance (load balancer), mỗi instance chỉ biết traffic của mình → OTP brute-force bypass bằng cách chia request 50/50.

**Fix khi scale:** Chuyển sang Redis-backed rate limit (ioredis + rate-limiter-flexible).

**SEC-002: OTP lưu plaintext trong DB**  
**File:** `server/migrations/001_init.sql:22–30`  
**Mức độ:** 🟡 Medium

`otp_codes.code VARCHAR(10)` lưu OTP dạng plain text. Nếu DB bị dump, attacker biết tất cả OTP chưa dùng (trong 10 phút TTL).

**Mitigating factor:** OTP có TTL 10 phút, single-use (`used=1`), rate-limited. Risk thực tế thấp nhưng best practice là hash.

**SEC-003: Access token 7 ngày không có blacklist**  
**File:** `server/src/middleware/auth.ts`  
**Mức độ:** 🟢 Low

Khi user đổi mật khẩu (trong trường hợp future feature) hoặc account bị revoke, access token cũ vẫn valid 7 ngày. Không có JTI blacklist cho access token (chỉ refresh token có).

**Mitigating factor:** Hiện không có password — chỉ OTP login. Risk thấp cho thiết kế hiện tại.

---

## 8. Performance

### Bottlenecks tiềm năng

| Vị trí | Vấn đề | Mức độ |
|---|---|---|
| `ensureLogsForUser` | N+1 INSERT per user per day | 🟠 High (100 users có thuốc) |
| `by-range` thumbnails | Fetch all thumbnails, client-side filter | 🟡 Medium |
| `family_members` (user_id) | Full scan mỗi request authenticated | 🟠 High |
| Upload disk I/O | local `fs.createWriteStream` sync với request | 🟡 Medium |
| Cron medication 30min | Cùng event loop với API requests | 🟡 Medium |

### Đã tốt
- `upload_tokens` index (migration 018) ✅
- `calendar_events` index (migration 018) ✅  
- Paginated photo listing (lấy thừa 1 row thay COUNT(*)) ✅
- `INSERT IGNORE` batch cho medication cron ✅

---

## 9. Code Quality (SOLID / DRY / KISS)

**Điểm nổi bật:**
- Comment WHY xuất sắc — mỗi logic phức tạp đều có giải thích ngữ cảnh kỹ thuật
- `hideStorageIfElder` — tách concern đúng cách, reusable
- `addMemberWithinLimit` — export để dùng chung giữa routes
- `sameFamily` / `sameFamilyOrSharedGroup` — hierarchy rõ ràng, điều kiện đọc được
- `deleteLocalUploadFile` — best-effort cleanup với comment lý do

**Tech debt nhỏ:**
- `family.ts` import `PLAN_META, effectivePlanLimits` từ `subscription.ts` → circular-dependency risk nếu subscription.ts sau này import từ family.ts. Nên extract sang shared constants file.
- `BASE_URL` hardcode fallback `http://localhost:3000` trong memory.ts — nên dùng `process.env.PUBLIC_BASE_URL` bắt buộc với validation startup.

---

## 10. Scalability (100 → 100,000 users)

**Single-instance assumptions phải giải quyết trước khi scale:**

| Thành phần | Vấn đề | Fix khi scale |
|---|---|---|
| Rate limiter | In-memory Map | Redis-backed (rate-limiter-flexible) |
| File uploads | Local disk `./uploads/` | Object storage (S3/R2/MinIO) |
| Cron jobs | In-process setTimeout | External scheduler (Agenda/BullMQ) |
| Sessions | JWT stateless ✅ | — |
| DB connections | mysql2 pool ✅ | Tăng pool size, PlanetScale khi cần |

**Vấn đề về load với 100,000 users:**
- `family_members` không có index `(user_id)` → mỗi request authenticated scan toàn bộ bảng
- Medication cron 30min với 10,000 elders → một lần chạy INSERT hàng chục nghìn rows trong event loop chính

---

## 11. Test Coverage

**Hiện trạng:** Không có automated test trong codebase (unit, integration, e2e).

**Risk:**
- Regression khi thay đổi logic phức tạp (sameFamily, hideStorageIfElder, addMemberWithinLimit)
- Payment webhook logic không có test → khó verify idempotency
- Migration rollback không được test

**Khuyến nghị ưu tiên:**
1. Integration test cho auth flow (OTP request → verify → JWT)
2. Unit test cho `sameFamily`, `hideStorageIfElder`, `effectivePlanLimits`
3. Contract test cho PayOS webhook idempotency

---

## 12. Bug-finding (Tìm cách phá vỡ hệ thống)

### Attempt 1: Vượt member limit bằng concurrent join

Trước khi có `addMemberWithinLimit` (ADR note trong code) có thể join đồng thời. Hiện tại đã được fix bằng `SELECT ... FOR UPDATE` + transaction. ✅

### Attempt 2: Dùng upload token của người khác

Thành công nếu `created_by = NULL` (BUG-001). Attacker cần biết tên file UUID (khó đoán) nhưng không impossible nếu có internal access.

### Attempt 3: Brute force OTP với nhiều IP

Rate limit per-IP + per-body field (phone/email). Tuy nhiên in-memory nên không block cross-instance (SEC-001). Với single instance: 5 req/10min per phone là đủ bảo vệ.

### Attempt 4: Replay PayOS webhook

Đã block bằng `UPDATE ... WHERE status='pending'` với `affectedRows !== 1` check. ✅

### Attempt 5: Path traversal trên upload filename

`path.basename(req.params.filename)` strip directory. `path.join(uploadsDir, safe)` confined. ✅

### Attempt 6: Xem health data người khác

`sameFamily()` check yêu cầu cùng gia đình + `share_health=1`. ✅

### Attempt 7: Elder xem subscription data qua API

`hideStorageIfElder` ở data layer cho các GET endpoints chính. Nhưng **route `POST /families` (tạo gia đình) trả raw data không qua `hideStorageIfElder`** — tuy nhiên đã fix riêng bằng `queryOne<{role}>('SELECT role FROM users WHERE id=?')` để lấy creator role (line 75–77 family.ts). ✅

---

## 13. Đánh giá tính năng

| Tính năng | Điểm | Ghi chú |
|---|---|---|
| Auth (OTP email/phone) | ✅ | Rate limit, cooldown UI, Google SSO |
| Quản lý gia đình | ✅ | Member limit enforced, invite code |
| Thêm Elder (Add Elder flow) | ⚠️ | Backend OK, UX kém (F-003) |
| Kỷ niệm & ảnh | ✅ | Upload token, file type whitelist, idempotency |
| Lịch âm/dương | ✅ | Dual storage, cron nhắc |
| Sức khỏe (health) | ✅ | IDOR protection, share_health gate |
| Thuốc (medication) | ⚠️ | Logic đúng, N+1 per-user lazy generate |
| Lời chúc (greeting) | ✅ | OK |
| Subscription/payment | ✅ | PayOS webhook idempotent, mock mode |
| Push notification | ✅ | Web Push, in-app notification |
| TTS giọng nói | ✅ | Riêng supertonic/ module |
| Phân quyền Elder | ✅ | Route guard + component guard + data layer |
| Family group (dòng họ) | ✅ | ADR-0012 cross-nhánh read OK |

---

## 14. Bảng Cải tiến

| ID | Mức độ | Hạng mục | Mô tả | Effort |
|---|---|---|---|---|
| C-001 | 🔴 Critical | DB Index | Thêm index `family_members(user_id)` | S |
| C-002 | 🔴 Critical | DB Index | Thêm index `medication_logs(user_id, log_date)` | S |
| C-003 | 🟠 High | Logic bug | Fix upload token `created_by = NULL` check | S |
| C-004 | 🟠 High | Performance | Batch INSERT trong `ensureLogsForUser` | M |
| C-005 | 🟠 High | Performance | Window function cho thumbnail per-memory limit | M |
| C-006 | 🟡 Medium | Logic bug | Invite code race condition → try/catch ER_DUP_ENTRY | S |
| C-007 | 🟡 Medium | Security | OTP hash trước khi lưu DB | M |
| C-008 | 🟡 Medium | Scalability | Document single-instance assumptions, Redis plan | S (doc) |
| C-009 | 🟡 Medium | DB Index | Index `refresh_tokens(user_id)` | S |
| C-010 | 🟡 Medium | DB Index | Index `memories(family_group_id, visibility_scope)` | S |
| C-011 | 🟢 Low | Architecture | Extract `PLAN_META` sang shared constants (circular dep risk) | S |
| C-012 | 🟢 Low | Testing | Integration test cho auth flow | L |
| C-013 | 🟢 Low | Testing | Unit test cho business logic functions | M |

---

## 15. So sánh với review 2026-09-30

**Cải tiến đã thấy từ lần trước:**
- N+1 medication cron → batch INSERT ✅
- Upload không có auth → requireAuth + token check ✅  
- Member limit không enforced → `addMemberWithinLimit` + FOR UPDATE ✅
- `Promise.all` nuốt lỗi → `Promise.allSettled` per-widget ✅
- Storage leak khi xóa → `deleteLocalUploadFile` ✅
- Webhook không idempotent → claim pattern ✅

**Vấn đề còn lại từ lần trước:**
- Missing indexes vẫn chưa đủ (family_members user_id, medication_logs)
- Test coverage vẫn 0

**Vấn đề mới tìm được lần này:**
- BUG-001: Upload token NULL created_by
- BUG-003: ensureLogsForUser N+1
- BUG-004: thumbnail query không limit per memory_id ở DB

---

## 16. Kết luận

Codebase ở mức tốt cho pre-beta của một startup: logic phức tạp (payment, health boundary, elder isolation) được xử lý cẩn thận với comment WHY rõ ràng. Kiến trúc auth và security đã trưởng thành đáng kể từ review tháng 9.

**Cần làm trước beta launch (blockers):**
1. C-001, C-002: 2 missing indexes quan trọng — thêm migration mới
2. C-003: Fix upload token NULL check — 1 dòng code

**Cần làm trước scale lên 10,000 MAU:**
1. C-004, C-005: Performance fixes  
2. Redis rate limit plan

**Không block launch nhưng nên có trong roadmap:**
- Test coverage (C-012, C-013)
- Object storage cho uploads

---

*Review này là snapshot tại 2026-10-13. Không chỉnh sửa file này — thay đổi tương lai tạo file mới.*
