# 04 — API SECURITY AUDIT (GoldenCare, 2026-10-05)

> Nguồn: đọc toàn bộ `server/src/routes/*.ts` (22 file, ~125 endpoint) và middleware. **Không gọi API thật** (không có runtime; không được phép đụng production). Mã `F-xxx` tham chiếu `06_FINDINGS.md`.
> Kiểm tra bao phủ xác thực: đã quét tự động từng dòng khai báo route — **mọi route không có `requireAuth` đều là công khai có chủ đích** (`/auth/*`, `/pair/redeem`, `/subscriptions/payos/webhook`, `/track/visit`, `/push/public-key`, `/admin/auth/login`; các route admin còn lại nằm sau `router.use(requireAdminToken)` tại `admin.ts:50`). Xác thực được áp **từng route** chứ không ở cấp router ⇒ rủi ro bỏ sót khi thêm route mới (đề xuất gắn ở cấp router).
> Chú giải Auth: **U** = `requireAuth` (Bearer user) · **M** = `requireFamilyMember` · **A** = `requireFamilyRole('admin')` · **G** = `requireGroupAccess` · **GA** = `requireGroupRole('group_admin')` · **ADM** = token admin · **—** = công khai. Cột Severity = mức cao nhất của finding liên quan (— = không có vấn đề).

## 1. Cross-cutting
| Hạng mục | Kết quả |
|---|---|
| CORS | Chọn theo nhánh route: `/v1/admin/*` chỉ `ADMIN_ORIGIN`; còn lại chỉ `CORS_ALLOWED_ORIGINS`; production **bắt buộc** khai báo (`validateProductionEnv`) ✔ |
| Security header (API) | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`; **không HSTS/CSP** ở API (nginx web có CSP; HSTS phụ thuộc Cloudflare) — F-037 |
| Body limit | `express.json({limit:'10mb'})` — quá lớn cho JSON thuần (đủ cho ảnh base64? không dùng); lỗi parse được map 400/413 ✔ |
| Error handling | `express-async-errors` + `errorHandler` (không lộ stack; map lỗi MySQL do input → 400; 500 chung) ✔. Chưa có handler `unhandledRejection` (F-044) |
| Rate limiting | Trong RAM, theo IP (+phone/email); không theo tài khoản (F-032) |
| Logging | Mỗi request 1 dòng; log lỗi SQL kèm câu truncate; **không** log OTP ở production ✔; không giám sát (F-029) |
| SQL injection | Không phát hiện (tham số hoá; nội suy chỉ số nguyên đã ép/hằng) |
| Mass assignment | Các `PUT` dùng danh sách trường tường minh ✔; `PUT /auth/profile` chặn đổi `role` sau khi vào gia đình ✔ |
| Upload | Presigned + token thuộc người tạo + whitelist đuôi/Content-Type + 15MB; **quota tin số client khai** (F-019); không magic-bytes (F-045); phục vụ công khai (F-020) |
| SSRF | Web Push: allowlist host ✔; `scan-image`: **không** (F-017) |

## 2. Bảng endpoint

### 2.1 Xác thực — `/v1/auth`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET /config` | — | — | — | Lộ cờ phương thức đăng nhập (chấp nhận được) | INFO |
| `POST /otp/request` | — | — | SĐT `^0\d{9}$` | production trả 501 (SMS tắt) ✔ | — |
| `POST /otp/verify` | — | — | có | `111111` chỉ khi `ALLOW_DEV_OTP=1` & non-prod ✔ | P3 (cấu hình) |
| `POST /email/request` | — | — | regex email | Cooldown 60s DB ✔; OTP plaintext; `console` ⇒ ngõ cụt (F-024) | P2 |
| `POST /email/verify` | — | — | có | Đếm sai/mã; trần yếu, key không `trim` (F-023); TTL lệch (F-011) | P2 |
| `POST /email/verify-link` | — | — | token | 256-bit, 1 lần ✔; TTL (F-011) | P2 |
| `POST /google` | — | — | `verifyIdToken` | `email_verified` khi liên kết ✔ | — |
| `POST /token/refresh` | — | token tự thân | có | Xoay vòng không nguyên tử (F-022) | P2 |
| `GET /me` | U | chính mình | — | — | — |
| `PUT /me/health-sharing` | U | chính mình | boolean/scope | — | — |
| `PUT /profile` | U | chính mình | role whitelist + khoá sau khi vào gia đình ✔ | `avatar_url` URL bất kỳ (F-038) | P3 |
| `POST /logout` | U | chính mình | — | Không thu hồi access token (F-021, F-033) | P2 |
| `DELETE /me` | U | chính mình | `confirm:'DELETE'` | Ẩn danh + xoá dữ liệu trong transaction ✔; chặn admin duy nhất còn thành viên ✔ | — |
| `POST /pair/redeem` | — | token băm | độ dài | Nguyên tử ✔; (F-034) | P3 |

### 2.2 Gia đình — `/v1/families`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `POST /` | U | tự tạo | `name` | Không giới hạn số gia đình/người; subscription mặc định `free` ⇒ **1 thành viên (F-001)** | **P0** |
| `POST /join` | U | mã mời | `invite_code` | Limiter 20/10 phút/IP; mã 36^6; `assertFamilyHasRoom` **chặn mọi join (F-001)**; mã lộ qua group (F-003) | **P0/P1** |
| `GET /` | U | chỉ gia đình của mình | — | Ẩn storage/plan khi `elder` ✔ | — |
| `GET /:id` | U | thành viên ✔ | — | — | — |
| `GET /:id/members` | U | thành viên ✔ | — | Trả SĐT/`contact_phone` cho mọi thành viên (thiết kế); ẩn `last_active_at` theo `share_health` ✔ | INFO |
| `POST /:fid/invite-code/regenerate` | U,M,A | admin ✔ | — | — | — |
| `PUT /:fid/members/:mid` | U,M,A | admin ✔; chặn hạ admin cuối ✔ (không khoá dòng) | role whitelist | Race nhỏ (2 admin cùng hạ nhau) | P3 |
| `DELETE /:fid/members/me` | U,M | tự rời | — | Admin duy nhất rời ⇒ gia đình mồ côi (F-014); không thu hồi `group_members` (F-015) | P2 |
| `DELETE /:fid/members/:mid` | U,M,A | admin ✔ | — | Không thu hồi `group_members` (F-015) | P2 |
| `GET /:fid/engagement-insight` | U,M,A | admin ✔ | — | — | — |
| `GET /:fid/dashboard` | U (kiểm tra thành viên trong handler) | thành viên ✔ | — | **Lộ sự kiện riêng tư; bỏ `share_health` (F-007)**; UTC/CURDATE (F-008); 1 ông bà tuỳ ý + không lặp (F-009); không trả `missed` (F-005) | **P2** |
| `POST /:fid/elders` | U,M,A | admin ✔ | tên ≤100, SĐT | Giới hạn 20/giờ ✔; bị F-001 chặn | P0 |
| `POST /:fid/elders/:uid/pairing` | U,M,A | admin ✔ (đúng `fid`+`is_managed`) | — | — | — |
| `GET /:fid/members/:uid/today` | U,M | `uid` thuộc `fid` + `share_health` ✔ | `date` YYYY-MM-DD ✔ | `date` tuỳ ý ⇒ **ghi** log ngày bất kỳ (F-031) | P3 |
| `GET /:fid/subscription`, `/transactions`, `/transactions/:txid` | U,M | chặn `elder` ✔ | — | — | — |
| `GET /:fid/widget` | U,M | thành viên ✔ | — | — | — |
| `GET /:fid/year-in-review` | U,M | thành viên ✔ | `year` ✔ | — | — |
| `GET /:fid/search` | U,M | thành viên ✔; lọc riêng tư ✔; lời chúc chỉ của mình ✔ | LIKE escape ✔ | — | — |
| `GET /:fid/voice-reminder/today` | U,M | thành viên ✔; `publicOnly` ✔ | `refresh` giới hạn 5/10 phút ✔ | — | — |

### 2.3 Dòng họ — `/v1/family-groups`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `POST /` | U | tự tạo | `name` | — | — |
| `GET /:gid` | U,G | thành viên bất kỳ nhánh hoặc có `group_members` | — | Quyền không thu hồi (F-015) | P2 |
| `GET /:gid/families` | U,G | **mọi thành viên** | page/limit ✔ | **Trả `invite_code` mọi nhánh (F-003)** | **P1** |
| `GET /:gid/stats` | U,G,GA | group_admin ✔ | — | — | — |
| `POST /:gid/families` | U,G,GA | group_admin ✔ | `name` | subscription `free` (F-001) | P0 |
| `GET /:gid/elders/today` | U,G | chỉ ông bà `share_health=1` & (cùng nhánh hoặc `scope='group'`) ✔ | `date` ✔ | N×6 truy vấn (F-043) | P3 |

### 2.4 Kỷ niệm / ảnh / âm thanh — `/v1/families/:fid/memories…`, `/v1/upload`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET …/memories`, `/calendar-dots`, `/on-this-day` | U,M | thành viên + phạm vi `group` ✔ | page/limit chặn ✔ | — | — |
| `GET …/memories/search` | U,M | ✔ | LIKE escape | **Truy vấn cột `m.photo_count` không tồn tại ⇒ 500 (F-012)** | P2 |
| `POST …/memories` | U,M | ✔ | `title`; `event_id` đối chiếu `family_id` ✔ | Idempotency 60s ✔ | — |
| `GET …/memories/:mid` | U,M | ép `family_id` ⇒ **404 cho kỷ niệm `group` nhánh khác (F-013)** | — | — | P2 |
| `GET/POST/DELETE …/:mid/comments` | U,M | ép `family_id`; chỉ chủ xoá ✔; `elder` không bình luận ✔ | độ dài 1000 ✔ | — | — |
| `POST …/:mid/reaction` | U,M | ✔ | whitelist | — | — |
| `DELETE …/memories/:mid` | U,M | **chỉ kiểm tra `fid`, không kiểm tra `mid` thuộc `fid` trước khi xoá file** | — | **F-002** (xoá file gia đình khác, trừ quota); mọi thành viên xoá được mọi kỷ niệm (F-016) | **P1** |
| `POST …/:mid/photos` | U,M | `mid` thuộc `fid` ✔ | `file_size_bytes>=0` ✔ | URL ảnh tự khai, quota tin client (F-018, F-019) | P2 |
| `DELETE …/photos/:pid` | U,M | JOIN `memories.family_id` ✔ | — | Không kiểm tra chủ ảnh (F-016); unlink theo `basename(url)` (F-018) | P2 |
| `POST/PATCH/DELETE …/:mid/audio…` | U,M | ✔ (xoá: chủ/admin) | URL **bắt buộc** `${BASE_URL}/static/` ✔, độ dài/size/giây ✔ | Quota tin client (F-019) | P2 |
| `POST /upload/presigned` | U | — | đuôi whitelist | 120/10 phút/IP (F-032) | P3 |
| `PUT /upload/:filename` | U | token **thuộc người tạo** ✔ | Content-Type ↔ đuôi ✔, 15MB ✔ | Không magic bytes, file dở (F-045); TTL token (F-011) | P3 |
| `GET /static/*` | — | **công khai** | — | UUID capability, không thu hồi (F-020) | P2 |

### 2.5 Lịch — `/v1/families/:fid/events…`, `/categories`, `/calendar.ics`, `/medications/calendar-dots`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET …/events`, `/upcoming`, `/search`, `/:eid`, `/:eid/ics`, `/calendar.ics` | U,M | ✔; **lọc `is_private` đúng**; `group` hiển thị ✔ | `days` chặn ✔ | `.ics` không thoát `\r` (F-035) | P3 |
| `POST …/events` | U,M | ✔ | lunar/recurrence ✔ | Giới hạn **3 sự kiện/tháng ở gói free** (F-001); `title` rỗng chặn, độ dài do DB | P0 |
| `PUT/DELETE …/events/:eid` | U,M | `family_id` + `is_private=0 OR created_by` ✔ | partial update ✔ | Mọi thành viên sửa/xoá sự kiện công khai của người khác (F-016) | P2 |
| `…/categories*` | U,M | `family_id` ✔ | — | Xoá không phân quyền (F-016) | P3 |
| `…/events/:eid/todos*`, `/invitees*` | U,M + `requireEventInFamily` (lọc riêng tư ✔) | ✔ | status whitelist ✔ | — | — |
| `GET …/medications/calendar-dots` | U,M | thuốc của thành viên gia đình (**không lọc `share_health`**) | `start/end` bắt buộc | `JSON.parse` thuốc hỏng ⇒ 500 (F-004) | P2 |

### 2.6 Sức khoẻ — `/v1/health`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET /records`, `/records/:date` | U | `sameFamilyOrSharedGroup` (+`share_health`) ✔ | `from/to` bắt buộc (không kiểm định dạng) | — | — |
| `PUT /records/:date` | U | chỉ chính mình ✔ | khoảng giá trị ✔ | — | — |
| `GET /medications`, `/today`, `/logs`, `/adherence` | U | ✔ (như trên) | `date` không validate ở `/today`, `/logs` | **GET có ghi log ngày tuỳ ý (F-031)**; `JSON.parse` (F-004) | P2/P3 |
| `POST /medications` | U | `sameFamily` (mọi thành viên, kể cả ông bà khác) | `validateMedicationInput` ✔ | `photo_url` tự khai (F-018) | P2 |
| `PUT/DELETE /medications/:id` | U | `sameFamily` | validate ✔ | **Mọi người cùng gia đình sửa/xoá thuốc** (F-016); xoá file theo URL (F-018) | **P2** |
| `PUT /medications/logs/:logId` | U | **chỉ chủ log** ✔ (`FOR UPDATE`, trừ tồn nguyên tử ✔) | status whitelist ✔ | Sửa lịch sử mọi ngày (F-031) | P3 |
| `GET /medications/logs/:logId/voice` | U | chủ log ✔ | — | Cache audio không vô hiệu (F-025) | P2 |
| `GET/POST /bmi-records`, `POST /calculate` | U | chính mình | `bmi-records` không kiểm khoảng giá trị | Dữ liệu BMI tuỳ ý ghi vào snapshot user | P3 |
| `POST /checkin` | U | thành viên `family_id` ✔ | status lạ ⇒ `healthy` (F-010) | `sent:true` luôn; không rate-limit (F-010) | **P2** |
| `POST /prescriptions/scan` | U | `sameFamily` | `raw_text` | — | — |
| `POST /prescriptions/:scanId/confirm` | U | `sameFamily` | **không validate `reminder_times`/ngày (F-004)** | Trùng khi bấm đúp (F-047) | **P1** |
| `POST /prescriptions/scan-image` | U | `sameFamily` | `image_url` bất kỳ | **SSRF mù + dữ liệu sang bên thứ ba (F-017)**; 5/phút ✔ | P2 |
| `DELETE /prescriptions/:scanId` | U | `sameFamily` | — | — | — |

### 2.7 Lời chúc / thông báo / push / trợ lý / theo dõi
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET /greetings/received|sent|calendar-dots|templates`, `POST /mark-all-read`, `PUT /:gid/react` | U | chỉ của mình (`receiver_id/sender_id=?`) ✔ | reaction whitelist ✔ | — | — |
| `GET /families/:fid/members/:uid/greetings` | U,M | `uid` thuộc `fid`; chỉ lời chúc 2 chiều giữa mình và `uid` ✔ | — | — | — |
| `GET /families/:fid/greetings/by-event/:eid` | U,M | `family_id` ✔ | — | **Trả lời chúc của người khác** (F-046) | P3 |
| `POST /families/:fid/greetings` | U,M | người nhận thuộc `fid` ✔; `event_id` ✔ | `content` | `photo_url` tự khai (F-038); không rate-limit | P3 |
| `/notifications*` | U | `user_id=?` ✔ | page/limit ✔ | — | — |
| `GET /push/public-key` | — | — | — | — | — |
| `POST/DELETE /push/subscribe` | U | chỉ của mình ✔ | allowlist host https ✔ (SSRF) | Payload thiếu `tag`/`requireInteraction` (F-006) | P1 (client) |
| `POST /assistant/ask`, `/forward` | U | gia đình của mình ✔ | ≤300 ký tự ✔ | 40/10 phút, 10/10 phút ✔; câu trả lời "đủ thuốc" sai (F-005) | P1 |
| `POST /track/visit` | — | — | `path` ≤255 | 200/10 phút/IP; chèn dòng vào `visit_logs` | P3 |

### 2.8 Thanh toán — `/v1/subscriptions`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `GET /plans` | U | — | — | — | — |
| `POST /checkout` | U | thành viên, **không `elder`** ✔ (mọi thành viên không phải admin cũng mua được) | `plan` whitelist ✔ | Chặn khi tắt thanh toán (503) ✔; mock bị chặn ở production ✔; idempotency 30s ✔; PAYMENTS tắt ⇒ F-001 | P0 (gián tiếp) |
| `POST /payos/webhook` | — | **chữ ký PayOS** ✔ | `verifyPaymentWebhookData` | `UPDATE … WHERE status='pending'` nguyên tử ✔; lỗi DB trả HTTP 200 `{error:-1}` ⇒ PayOS không retry (mất đồng bộ tiền/gói) | P3 |

### 2.9 Quản trị — `/v1/admin`
| Endpoint | Auth | Authorization | Validation | Security | Severity |
|---|---|---|---|---|---|
| `POST /auth/login` | — | email+scrypt | độ dài ✔ | Giới hạn kép + audit ✔; có thể tạm khoá admin (chấp nhận) | — |
| `GET /auth/me`, `POST /auth/logout`, `GET /overview|timeseries|users|families`, `PATCH /users/:id` | ADM | 1 admin cố định ✔ | `is_locked` boolean ✔; LIKE escape ✔ | Khoá ⇒ xoá refresh token + invalidate cache ✔; token ≤60 phút, thu hồi `jti` in-RAM (mất khi restart — chấp nhận) | — |

## 3. Tổng hợp lỗ hổng API theo mức
- **P0:** `POST /families` + `/join` + `/elders` + `/events` (F-001).
- **P1:** `DELETE …/memories/:mid` (F-002); `GET /family-groups/:gid/families` (F-003); `POST /health/prescriptions/:scanId/confirm` (F-004); `/assistant/ask` + dashboard + màn ông bà (F-005); push payload/SW (F-006).
- **P2:** dashboard (F-007/8/9), check-in (F-010), search (F-012), memory detail group (F-013), rời gia đình (F-014), quyền group (F-015), xoá/sửa không phân quyền (F-016), SSRF (F-017), URL tự khai (F-018), quota (F-019), `/static` công khai (F-020), refresh (F-022), OTP (F-023), voice cache (F-025).
- **P3:** xem `06_FINDINGS.md`.

## 4. Điểm số Authorization: **38/100**
Nền tảng đúng (membership trên hầu hết route, `sameFamily`, `share_health`, chủ log). Trừ điểm nặng cho: rò rỉ mã mời xuyên nhánh (F-003), ghi/xoá xuyên gia đình (F-002), dashboard không theo `share_health`/riêng tư (F-007), thiếu phân quyền theo vai trò/chủ sở hữu cho thao tác phá huỷ (F-016), quyền cấp dòng họ không thu hồi (F-015), gia đình mồ côi (F-014). Không phát hiện **đọc** chéo gia đình trực tiếp bằng đoán UUID.
