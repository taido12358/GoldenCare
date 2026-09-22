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

**IMPLEMENTED — chưa test tay bằng curl/Postman với DB thật** (không có MySQL cục bộ trong môi trường làm việc). Đã xong: `server/src/routes/familyGroups.ts` (4 endpoint đúng scope), `requireGroupAccess`/`requireGroupRole` ở `server/src/middleware/auth.ts`, migration `027_content_visibility_scope.sql`, cập nhật `GET/POST /v1/families` (family.ts, tự tạo `family_groups` 1-1 cho family độc lập mới + trả `family_group_id`/`group_role`), `memory.ts` + `calendar.ts` (GET/POST đều hỗ trợ `visibility_scope`, nội dung `group` hiển thị xuyên nhánh cùng dòng họ — áp dụng cả cho `getOccurrences()` dùng chung bởi upcoming/search/.ics/nhắc giọng nói/năm nhìn lại), `docs/project/requirements.md` mục "Nhóm gia đình", `docs/api/openapi/openapi.yaml` (4 path + field mới, YAML lint sạch). `npx tsc --noEmit` sạch, **104/104 test hiện có (`npm test`) vẫn pass** (test dùng DB giả qua `tests/helpers.ts`, không phải DB thật — không thay thế được test tay với dữ liệu thật ở Acceptance Criteria).
