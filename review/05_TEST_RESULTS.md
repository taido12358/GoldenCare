# 05 — TEST RESULTS (GoldenCare audit, 2026-10-05)

> **Kết luận ngắn: KHÔNG CÓ test/build/lint/typecheck/audit nào được chạy. Không có dòng nào dưới đây là PASS.**
> Máy audit (Windows 10, PowerShell 5.1) **không cài Node.js, npm, git, MySQL, Docker**. Đã dò: `PATH`, `C:\Program Files\nodejs`, `Program Files (x86)`, `%LOCALAPPDATA%\Programs`, `%APPDATA%\nvm`, scoop, volta, fnm, Laragon (`C:\laragon`, `D:\laragon`), tìm đệ quy `node.exe` — không có. Không cài đặt phần mềm lên máy người dùng vì ngoài phạm vi "chỉ đọc/phân tích" của nhiệm vụ.

## 1. Lệnh cần chạy (đã xác định từ `package.json` / CI) và kết quả

| # | Phạm vi | Lệnh | Kết quả | Ghi chú |
|---|---|---|---|---|
| 1 | server | `cd server && npm ci` | **NOT RUN** | Không có Node/npm |
| 2 | server | `npx tsc --noEmit` (typecheck) | **NOT RUN** | CI chạy lệnh này |
| 3 | server | `npm run build` (`tsc`) | **NOT RUN** | |
| 4 | server | `npm test` (`node --test`, 16 file, **137 test case** đếm bằng đọc) | **NOT RUN** | DB được **giả** (`require.cache`), không cần MySQL |
| 5 | server | `npm audit --omit=dev` | **NOT RUN** | |
| 6 | web | `cd web && npm ci` | **NOT RUN** | |
| 7 | web | `npm run lint` (`eslint src --ext ts,tsx`) | **NOT RUN** | |
| 8 | web | `npm run build` (`tsc && vite build`) | **NOT RUN** | |
| 9 | web | `npm audit --omit=dev` | **NOT RUN** | Không có test framework ở web (0 test) |
| 10 | mobile (gốc) | `npm run tsc` / `npm run lint` / `npm test` (jest, 4 file/26 case) | **NOT RUN** | |
| 11 | mobile (gốc) | `npm audit --omit=dev` | **NOT RUN** | |
| 12 | E2E / integration với MySQL thật | — | **NOT RUN / không tồn tại** | Repo không có bộ E2E; bộ test hiện có dùng DB giả |
| 13 | API smoke test (curl) | — | **NOT RUN** | Không có server/DB để gọi; **không** gọi API production (không được phép gây tác động lên người dùng thật) |
| 14 | Docker build / compose | `docker compose -f docker-compose.cloudflared.yml build` | **NOT RUN** | Không có Docker |

Trạng thái các artifact có sẵn trong thư mục (**không** phải bằng chứng build sạch): `web/dist/`, `web/dist-admin/`, `server/dist/` tồn tại (do phiên làm việc trước tạo); không xác định được chúng khớp với source hiện tại.

## 2. Bộ test hiện có (đọc, không chạy)

| File | Số test | Phạm vi |
|---|---|---|
| `adminAuth.test.ts` | 11 | scrypt, token admin, aud/iss, revoke |
| `adminLoginGuard.test.ts` | 5 | khoá IP/toàn cục |
| `adminRoutes.test.ts` | 6 | route admin yêu cầu token |
| `assistantRoute.test.ts` | 13 | `/assistant/ask|forward` |
| `assistantSafety.test.ts` | 7 | phát hiện dấu hiệu nguy hiểm |
| `auth.test.ts` | 15 | refresh, OTP bypass, user bị khoá (DB giả) |
| `careLoop.test.ts` | 11 | thông báo uống/bỏ lỡ/lâu không mở |
| `env.test.ts` | 15 | `validateProductionEnv` |
| `healthConsent.test.ts` | 5 | `share_health` |
| `medicationLogs.test.ts` | 2 | mốc "bỏ lỡ" |
| `memoryAudio.test.ts` | 9 | `memory/audio` |
| `otp.test.ts` | 3 | `checkOtpCode` |
| `pairing.test.ts` | 14 | ghép ông bà |
| `subscription.test.ts` | 12 | checkout/webhook |
| `today.test.ts` | 8 | màn Hôm nay |
| `voiceCleanup.test.ts` | 1 | dọn file giọng |
| **Tổng** | **137** | |
| `__tests__/*.test.ts` (mobile) | 26 | tuổi, ngày, âm lịch, hàng đợi upload |
| web | **0** | không có framework |

**Đánh giá độ phủ (dựa trên đọc, không phải đo coverage):**
- Mạnh: xác thực admin, OTP/phiên cơ bản, ghép ông bà, an toàn trợ lý, cấu hình production.
- **Không có test** cho: `routes/family.ts` (join/dashboard/leave/role), `routes/familyGroups.ts`, `routes/memory.ts` (xoá, ảnh, search), `routes/health.ts` (thuốc, log, check-in), `routes/calendar.ts`, `eventExtras`, `greeting`, `prescription`, `upload`, `push`, `notification`, middleware `requireFamilyMember`/`requireGroupAccess`, cron.
- Vì DB là **giả**, các test hiện có **không thể** phát hiện: cột không tồn tại (F-012), JOIN/WHERE thiếu ràng buộc gia đình (F-002, F-003, F-007), lệch múi giờ (F-008, F-011), poison pill dữ liệu (F-004).

## 3. Ma trận test đăng nhập (đã yêu cầu) — **chưa thực thi**

Cột "Dự đoán từ code" là kết luận **đọc code**, không phải kết quả chạy.

### Happy path
| # | Bước | Dự đoán từ code | Đã chạy? |
|---|---|---|---|
| 1 | Xin OTP (`POST /auth/email/request`) | Hợp lệ nếu `EMAIL_PROVIDER=smtp` (F-024 nếu `console`) | ❌ |
| 2 | Nhận OTP | Phụ thuộc SMTP — **NOT VERIFIED** | ❌ |
| 3 | Gửi OTP đúng → xác thực | Trả `access_token`+`refresh_token` | ❌ |
| 4 | Tải lại trang | Phiên khôi phục từ `localStorage` (`gm-auth`), `GET /auth/me` làm mới user | ❌ |
| 5 | Phiên còn hiệu lực | Access 7 ngày (mặc định) | ❌ |
| 6 | Truy cập trang bảo vệ | `RequireAuth`/`RequireFamily` (client) + `requireAuth`/`requireFamilyMember` (server) | ❌ |
| 7 | Đăng xuất | Xoá refresh token server + xoá store client | ❌ |
| 8 | Trang bảo vệ không còn truy cập được | UI: có; **API: access token cũ vẫn dùng được tối đa 7 ngày** (F-021) | ❌ |

### Failure path
| Trường hợp | Dự đoán từ code | Tham chiếu | Đã chạy? |
|---|---|---|---|
| OTP sai | 400; `attempts+1`; khoá mã sau 5 lần | `otpService.ts:24-27` | ❌ |
| OTP hết hạn | Lọc `expires_at > NOW()`; **nếu lệch TZ thì hiệu lực ~7h10p** | F-011 | ❌ |
| OTP dùng lại | `used=1` sau thành công → từ chối; 2 request song song cùng mã có thể cùng thành công (race, P3) | `auth.ts:271` | ❌ |
| OTP rỗng | 400 "email và otp_code là bắt buộc" | `auth.ts:266` | ❌ |
| Email sai định dạng | 400 | `auth.ts:228` | ❌ |
| Xin OTP quá nhiều | 429 (limiter RAM + cooldown 60s DB) | `auth.ts:22-25,233-241` | ❌ |
| Thử OTP quá nhiều | 429 (10/10 phút/bucket) + khoá mã (5 lần) — trần vẫn thấp (F-023) | | ❌ |
| Thiếu session | 401 "Unauthorized" | `middleware/auth.ts:52-56` | ❌ |
| Session không hợp lệ | 401 | `:59-63` | ❌ |
| Session hết hạn | 401 → web tự refresh; refresh hỏng 4xx → đăng xuất (F-022) | `api.ts:32-52` | ❌ |
| Gia đình không thuộc | 403 "Bạn không thuộc gia đình này" | `middleware/auth.ts:86-97` | ❌ |
| Thuốc của người khác (khác gia đình) | 403 (`sameFamily`); **cùng gia đình ⇒ cho phép sửa/xoá** (F-016) | `health.ts:268-279` | ❌ |
| Dashboard gia đình khác | 403 "Không phải thành viên" | `family.ts:322-326` | ❌ |
| Tài khoản bị khoá còn token | 403 trong ≤30s (cache) | `middleware/auth.ts:35-43` | ❌ |

## 4. Kiểm thử thủ công/API an toàn đề xuất cho phiên sau (khi có Node + MySQL cục bộ)
1. Dựng MySQL bằng `db/docker-compose.yml`, `npm run migrate`, `npm run dev` (server) với `EMAIL_PROVIDER=console`, `ALLOW_DEV_OTP=1`.
2. Chạy lại **các Reproduction trong `06_FINDINGS.md`** theo thứ tự: F-001 → F-004 → F-002/F-003 → F-007/F-008 → F-012 → F-011 (kiểm tra TZ).
3. Viết test tích hợp Supertest + MySQL thật cho: tạo gia đình → thêm thành viên → dashboard → check-in; IDOR đa gia đình (A không đọc/ghi/xoá dữ liệu của B qua mọi route `:fid`/`:mid`/`:uid`).
4. `npm audit --omit=dev` ở `server/`, `web/`, gốc; ghi riêng "dev-dependency / không reachable".

## 5. Regression (đặc biệt các tính năng hiện có) — chỉ phân tích tĩnh
Xem bảng ở `02_FULL_CODE_REVIEW.md` §13 (mỗi tính năng: kỳ vọng, rủi ro hồi quy, bằng chứng).
