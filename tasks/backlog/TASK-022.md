# TASK-022

## Title

Backend: thống kê theo nhánh + gắn `family_name` cho nội dung cross-nhánh

## Goal

Mở rộng API dòng họ để mỗi nhánh có số liệu (thành viên, ông bà, kỷ niệm, sự kiện) và thêm endpoint tổng hợp so sánh nhánh cho Trưởng họ. Gắn thêm tên nhánh (`family_name`) vào response của kỷ niệm/sự kiện/lời chúc để frontend gắn nhãn được nội dung cross-nhánh.

Quyết định kiến trúc đầy đủ: [ADR-0013](../../docs/decisions/ADR-0013-hien-thi-nhanh-thong-ke.md).

## Scope

- `server/src/routes/familyGroups.ts`:
  - `GET /:gid/families`: thêm subquery `elder_count`, `memory_count`, `event_count` vào SELECT mỗi nhánh.
  - Route mới `GET /:gid/stats` (`requireAuth, requireGroupAccess, requireGroupRole('group_admin')`): trả tổng cả dòng họ + mảng breakdown từng nhánh (không phân trang, cap `LIMIT 200`).
- `server/src/routes/memory.ts`: `LEFT JOIN families f ON m.family_id=f.id`, thêm `f.name AS family_name` vào `GET /:fid/memories`, `_memoryRow()`, `on-this-day`.
- `server/src/routes/calendar.ts`: thêm `family_name` vào `toOccurrence()`/`getOccurrences()` (dùng chung month/upcoming/search/ics) + `GET /:fid/events/:eid`.
- `server/src/routes/greeting.ts`: thêm `family_name` vào `GET /received`, `GET /sent` (JOIN qua `family_id` đã có sẵn trên row).
- `docs/api/openapi/openapi.yaml`: cập nhật response schema các endpoint trên + `GET /family-groups/{gid}/stats`.

## Dependencies

Không phụ thuộc task nào trước đó (thuần backend, dùng bảng/cột đã có). **Chặn** TASK-023, TASK-024.

## Affected Modules

`server/src/routes/familyGroups.ts`, `server/src/routes/memory.ts`, `server/src/routes/calendar.ts`, `server/src/routes/greeting.ts`, `docs/api/openapi/openapi.yaml`.

## Acceptance Criteria

- `GET /:gid/families` trả thêm `elder_count`/`memory_count`/`event_count` mỗi nhánh, không đổi field cũ.
- `GET /:gid/stats` trả đúng tổng + breakdown, 403 với người không phải `group_admin`.
- `family_name` xuất hiện đúng trên kỷ niệm/sự kiện/lời chúc tạo ở nhánh khác (cross-nhánh, `visibility_scope='group'`), không đổi hành vi lọc quyền xem hiện có.
- `npx tsc --noEmit` sạch, test hiện có (`memory.test.ts`, `calendar.test.ts` nếu có) không đổi kết quả.

## Testing

Test tay qua `curl`/`fetch` với session thật (dòng họ "Gia đình nhà tôi" có 2 nhánh đã tạo trong phiên verify TASK-018/019 trước đó).

## Documentation

Cập nhật `tasks/state/current-state.md`, `docs/project/family-hierarchy-plan.md` mục 5.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong (`master`→`autodeploy`), test tay qua `fetch` với session thật (dòng họ "Gia đình nhà tôi", 2 nhánh):
- `GET /:gid/families` trả đúng `elder_count`/`memory_count`/`event_count` mỗi nhánh (`2 ông bà · 10 kỷ niệm · 9 sự kiện` / `0 ông bà · 1 kỷ niệm · 0 sự kiện`).
- `GET /:gid/stats` với tài khoản elder (không phải group_admin) → đúng 403. Với tài khoản group_admin thật (Nguyễn Thanh Nga) → 200, tổng đúng bằng cộng dồn 2 nhánh (`family_count:2, member_count:4, elder_count:2, memory_count:10, event_count:9`).
- Tạo 1 kỷ niệm `visibility_scope='group'` thật ở nhánh test → xuất hiện đúng trong danh sách nhánh khác cùng dòng họ với `family_name` đúng tên nhánh đã tạo.
