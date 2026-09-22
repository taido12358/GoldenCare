# TASK-014

## Title

Backend: role resolution 2 cấp + API dòng họ + visibility scope cho nội dung

## Goal

Sau khi có bảng `family_groups`/`group_members` (TASK-013), cập nhật backend để: (1) trả về đúng role cấp dòng họ + role cấp gia đình nhỏ khi client hỏi quyền, (2) thêm API quản lý dòng họ (tạo, mời tạo gia đình nhỏ mới trong dòng họ, liệt kê nhánh có phân trang/search), (3) cho phép nội dung (`memories`, `events`) chọn phạm vi hiển thị `family` (riêng nhánh) hoặc `group` (cả dòng họ) và enforce đúng ở mọi query đọc.

Quyết định kiến trúc: [ADR-0011](../../docs/decisions/ADR-0011-mo-hinh-gia-dinh-2-cap.md). Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md).

## Scope

- `server/src/routes/familyGroups.ts` (mới): `POST /v1/family-groups` (tạo dòng họ), `POST /v1/family-groups/:gid/families` (tạo gia đình nhỏ mới trong dòng họ, người tạo thành `admin` gia đình đó), `GET /v1/family-groups/:gid` (thông tin + liệt kê nhánh), `GET /v1/family-groups/:gid/families?page=&limit=&search=` (**bắt buộc phân trang** — case dòng họ vài trăm người, xem ADR-0011).
- Middleware permission (`server/src/middleware/`): cập nhật hàm resolve quyền hiện có để trả về cả `groupRole` (nếu có) và `familyRole`, không phá logic `sameFamily` đang dùng ở các route cũ.
- `GET /v1/auth/me` (hoặc endpoint tương đương đang trả thông tin family của user) — bổ sung role cấp dòng họ vào response.
- Migration mới `server/migrations/027_content_visibility_scope.sql`: thêm `visibility_scope ENUM('family','group') NOT NULL DEFAULT 'family'` + `family_group_id VARCHAR(36) NULL` vào `memories` và `events`.
- Cập nhật route đọc `memories`/`events` hiện có: khi `visibility_scope='group'`, trả về cho mọi user thuộc bất kỳ `families` nào cùng `family_group_id` (không chỉ family gốc tạo nội dung) — **không** suy quyền qua "cùng 1 user ở 2 family khác nhau".
- OpenAPI: cập nhật `docs/api/openapi/openapi.yaml` cho các endpoint mới.

## Dependencies

**Chặn bởi** TASK-013 (cần bảng `family_groups`/`group_members` tồn tại). **Chặn** TASK-015 và TASK-016 (UI cần API này).

## Affected Modules

`server/src/routes/`, `server/src/middleware/`, `server/migrations/`, `docs/api/openapi/openapi.yaml`.

## Acceptance Criteria

- User thuộc 2 `families` khác nhau trong cùng 1 `family_group`: thấy nội dung `group` của cả hai, nhưng chỉ thấy nội dung `family` của family mình là thành viên.
- User thuộc `families` ở 2 `family_group` khác nhau: **không** thấy chéo nội dung `group` của group kia.
- `GET /v1/family-groups/:gid/families` trả đúng phân trang, không load hết 1 lần khi dòng họ lớn.
- `npx tsc --noEmit` sạch ở `server/`.

## Testing

Backend hiện chưa có test framework (ghi nhận sẵn ở `tasks/state/current-state.md` mục Scaffolded) — nếu vẫn chưa cài Jest/Supertest tới lúc làm task này, **phải hỏi người dùng trước** khi tự thêm dependency test mới, theo đúng quy tắc đã có trong tài liệu dự án. Tối thiểu: test tay bằng `curl`/Postman các case ở Acceptance Criteria trước khi coi IMPLEMENTED.

## Documentation

- Cập nhật `docs/project/requirements.md` mục "Nhóm gia đình" cho khớp model 2 cấp thật (đang mô tả model phẳng cũ) — làm cùng lúc với task này, không tách rời (xem ghi chú ở ADR-0011).
- Cập nhật `docs/api/openapi/openapi.yaml`.

## Status

**VERIFIED** (2026-09-22) — test tay bằng `curl` với server thật (`ts-node-dev`) trỏ vào MySQL test (Docker, dữ liệu backfill từ TASK-013) + JWT tự ký (không qua OTP/email thật, tránh gửi email thật vì `EMAIL_PROVIDER=smtp` trong `.env`). Case đã chạy qua và đúng như Acceptance Criteria:

- `GET /v1/families` trả đúng `family_group_id` + `group_role` (`group_admin` cho người tạo, `null` cho thành viên chưa từng gán).
- `GET /v1/family-groups/:gid` + `GET /v1/family-groups/:gid/families?page=&limit=&search=`: đúng dữ liệu, phân trang/search hoạt động đúng, member khác dòng họ gọi → 403.
- `POST /v1/family-groups/:gid/families`: `group_admin` tạo được (201), member không có role dòng họ → 403 đúng.
- **Case cốt lõi của task**: tạo 1 kỷ niệm `visibility_scope='group'` ở nhánh A → user ở nhánh B (cùng dòng họ, KHÔNG phải thành viên nhánh A) thấy được khi liệt kê kỷ niệm của nhánh B; kỷ niệm `visibility_scope='family'` (mặc định) thì không. Y hệt vậy với sự kiện lịch (`calendar_events`, qua `getOccurrences()` dùng chung). User ở dòng họ khác hẳn không thấy chéo được (test với 1 dòng họ thứ 2 hoàn toàn tách biệt).
- Direct access vào 1 `family_id` không phải thành viên → vẫn 403 (không bị vòng qua nhờ tính năng mới).

**1 bug thật tự phát hiện + đã vá trong lúc test tay** (cùng lớp bug đã từng vá ở `family.ts` — `hideStorageIfElder`): `GET /family-groups/:gid`, `POST /family-groups`, và `POST /family-groups/:gid/families` trả thẳng `subscription_plan`/`storage_quota_bytes`/`subscription_owner_id` cho MỌI vai trò kể cả `elder`, vi phạm rule bất biến #2 — web/mobile chỉ ẩn ở tầng UI, không đủ. Đã thêm `hideGroupBillingIfElder()` (dùng `users.role`, cùng tín hiệu family.ts đã dùng) — verify lại bằng `curl` với token elder: đúng đã ẩn 3 field, non-elder vẫn thấy đủ. `npx tsc --noEmit` sạch + 104/104 test mock vẫn pass sau khi vá.

`docs/project/requirements.md` + `docs/api/openapi/openapi.yaml` đã cập nhật.
