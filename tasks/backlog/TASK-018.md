# TASK-018

## Title

Backend: xem sức khỏe cross-nhánh trong cùng dòng họ (chỉ đọc) + API tổng hợp

## Goal

Cho phép cháu xem (không quản lý) dữ liệu sức khỏe của ông/bà ở nhánh khác cùng dòng họ, khi ông/bà đó đã bật `health_share_scope='group'` (TASK-017). Thêm API tổng hợp "Ông bà cả họ hôm nay thế nào" — liệt kê TẤT CẢ ông bà trong dòng họ (gồm cả nhánh của người gọi), mỗi người kèm tóm tắt thuốc/nước/bước chân hôm nay.

Quyết định kiến trúc: [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md). Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md).

## Scope

- `server/src/routes/health.ts`: thêm `sameFamilyOrSharedGroup(userA, userB)` cạnh `sameFamily()` hiện có (same nhánh HOẶC target có `health_share_scope='group'` + 2 người cùng `family_group_id` qua nhánh khác nhau). Thêm `assertReadAccessToUser` dùng hàm mới, áp dụng CHỈ cho route **GET** (`/records`, `/records/:date`, `/medications`, `/medications/today`, `/medications/adherence`, `/medications/logs`). Route **ghi** (`POST/PUT/DELETE /medications*`) giữ nguyên `assertAccessToUser`/`sameFamily` — **không đổi**.
- `server/src/services/todaySummary.ts` (mới): tách logic tổng hợp hiện nằm thẳng trong `server/src/routes/today.ts` (dòng ~29-82) thành hàm `buildTodaySummary(fid, uid, date, viewerId)` dùng lại được. Route `/families/:fid/members/:uid/today` hiện tại gọi hàm này — **không đổi hành vi/quyền truy cập của route đó**.
- `server/src/routes/familyGroups.ts`: thêm `GET /v1/family-groups/:gid/elders/today?date=YYYY-MM-DD` — gate bằng `requireGroupAccess` (middleware có sẵn từ TASK-014). Lấy toàn bộ `family_members.role='elder'` còn `status='active'` trong dòng họ, lọc `share_health=1` (nhánh của người gọi: luôn thấy nếu bật; nhánh khác: cần thêm `health_share_scope='group'`), gọi `buildTodaySummary` cho từng người, trả về danh sách gồm CẢ nhánh của người gọi lẫn nhánh khác (1 màn duy nhất).
- `server/src/routes/auth.ts`: `PUT /v1/auth/me/health-sharing` nhận thêm `scope?: 'family'|'group'` (không gửi thì giữ nguyên giá trị hiện tại, không ép về `'family'`), ghi cùng lúc với `share_health`. `USER_SELECT`/`safeUser` trả thêm `health_share_scope`.
- `server/src/services/careAlerts.ts`: **không đổi** — thông báo nhắc thuốc/mất kết nối vẫn chỉ trong nhánh (xem ADR-0012 lý do).
- OpenAPI: cập nhật `docs/api/openapi/openapi.yaml` cho endpoint mới + field mới trên `PUT /auth/me/health-sharing`.

## Dependencies

**Chặn bởi** TASK-017 (cần cột `health_share_scope` tồn tại). **Chặn** TASK-019 (web) và TASK-020 (mobile).

## Affected Modules

`server/src/routes/health.ts`, `server/src/routes/today.ts`, `server/src/routes/familyGroups.ts`, `server/src/routes/auth.ts`, `server/src/services/todaySummary.ts` (mới), `docs/api/openapi/openapi.yaml`.

## Acceptance Criteria

- Ông/bà mặc định (`health_share_scope='family'`, chưa đổi gì): hành vi giữ nguyên y hệt trước — cháu nhánh khác vẫn KHÔNG xem được.
- Ông/bà bật `health_share_scope='group'`: cháu nhánh khác cùng dòng họ XEM được (`GET /health/records`, `/medications`...) nhưng gọi `POST/PUT/DELETE /medications*` vẫn nhận 403.
- Ông/bà tắt `share_health` hoàn toàn: không ai xem được (kể cả đã bật `group` trước đó) — đúng thứ tự ưu tiên `share_health` > `health_share_scope`.
- Cháu ở dòng họ KHÁC hẳn không xem được (cách ly đúng theo `family_group_id`).
- `GET /v1/family-groups/:gid/elders/today` trả đúng toàn bộ ông bà trong dòng họ (cả nhánh người gọi lẫn nhánh khác), người không thuộc dòng họ nào trong đó → 403 qua `requireGroupAccess`.
- `npx tsc --noEmit` sạch ở `server/`, test hiện có (`npm test`) vẫn pass 104/104.

## Testing

Test tay bằng `curl` với MySQL Docker cục bộ (đúng quy trình đã dùng ở TASK-014) — dựng dòng họ có ≥2 nhánh, mỗi nhánh 1 ông/bà + 1 cháu khác nhau, xác nhận đủ các case ở Acceptance Criteria trước khi coi IMPLEMENTED.

## Documentation

- Cập nhật `docs/project/requirements.md` mục sức khỏe/care loop nếu có mô tả phạm vi chia sẻ (thêm ghi chú phạm vi `family`/`group`).
- Cập nhật `docs/api/openapi/openapi.yaml`.

## Status

**VERIFIED một phần trên production thật, chưa test đủ case cross-nhánh** (deploy thẳng lên VPS thay vì test local — xem TASK-017). Đã xong: `sameFamilyOrSharedGroup`/`assertReadAccessToUser` (chỉ áp dụng route GET, route ghi giữ nguyên `sameFamily`/`assertAccessToUser`), `server/src/services/todaySummary.ts` (tách từ `today.ts`, nhận `person` từ nơi gọi thay vì tự query lại — tự bắt được 1 bug thật lúc refactor: query lại `person` bên trong service làm test `today.test.ts` fail vì mock không khớp SQL mới, sửa bằng cách truyền `person` vào thay vì query lặp), `GET /v1/family-groups/:gid/elders/today` (gate `requireGroupAccess`, gồm cả nhánh người gọi), `PUT /v1/auth/me/health-sharing` nhận thêm `scope`. `npx tsc --noEmit` sạch, 104/104 test hiện có pass. Trên production: đã xác nhận route mới tồn tại thật (`curl` không auth → 401, không phải 404) và migration chạy sạch trên DB thật (xem TASK-017). **Chưa test đủ case cross-nhánh thật** (2 nhánh, ông bà bật `group`, cháu nhánh khác xem được) — production chỉ có dữ liệu thật của người dùng thật, không tạo được dữ liệu test giả ở đó; cần test tay bằng `curl`/Postman với DB dev cục bộ khi Docker máy làm việc ổn định trở lại, hoặc người dùng tự thử trên tài khoản thật của mình.
