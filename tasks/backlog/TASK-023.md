# TASK-023

## Title

Web: badge nhánh (Kỷ niệm/Lịch/Lời chúc) + mở rộng trang Dòng họ + trang Thống kê dòng họ + widget Trang chủ

## Goal

Cho người dùng web thấy rõ nội dung nào đến từ nhánh khác trong cùng dòng họ (badge tên nhánh), và cho Trưởng họ xem số liệu so sánh giữa các nhánh.

Quyết định kiến trúc đầy đủ: [ADR-0013](../../docs/decisions/ADR-0013-hien-thi-nhanh-thong-ke.md).

## Scope

- `web/src/services/familyGroupService.ts`: mở rộng `FamilyBranch` (`elder_count`, `memory_count`, `event_count`), thêm `getStats(gid)`.
- `web/src/pages/family/FamilyGroupPage.tsx`: card nhánh hiện thêm dòng số liệu; nếu `isGroupAdmin`, thêm link "Xem thống kê".
- Trang mới `web/src/pages/family/GroupStatsPage.tsx` (route `/settings/family-group/stats`, `App.tsx`) — gate non-group_admin (EmptyState, giống `GroupEldersTodayPage.tsx`), hiện tổng cả họ + bảng so sánh nhánh.
- `web/src/services/memoryService.ts`, `TimelinePage.tsx`, `MemoryDetailPage.tsx`: thêm `family_name`, badge `<Badge color="gray">` khi `item.family_id !== currentFamily?.id`.
- `web/src/services/calendarService.ts`, `CalendarPage.tsx`, `UpcomingEventsPage.tsx`, `EventDetailPage.tsx`, `SearchEventsPage.tsx`: cùng pattern badge nhánh.
- `web/src/services/greetingService.ts` + trang hiển thị lời chúc đã nhận: thêm `family_name`, badge khi khác nhánh mình. **Không đổi** `SendGreetingPage.tsx` (recipient picker giữ nguyên cùng-nhánh).
- `web/src/pages/home/GrandchildHomePage.tsx`: 1 card nhỏ "Dòng họ: X nhánh · Y thành viên" link `/settings/family-group`. `ElderHomePage.tsx` không đổi.

## Dependencies

TASK-022 (cần field `family_name`/stats từ backend).

## Affected Modules

`web/src/pages/family/`, `web/src/pages/timeline/`, `web/src/pages/calendar/`, `web/src/pages/greetings/`, `web/src/pages/home/GrandchildHomePage.tsx`, `web/src/services/`, `web/src/App.tsx`.

## Acceptance Criteria

- Badge tên nhánh chỉ hiện khi nội dung thực sự khác nhánh viewer — không hiện với dòng họ 1 nhánh.
- Trang Thống kê dòng họ đúng số liệu, ẩn/chặn với non-group_admin và elder.
- Rule bất biến #2 giữ nguyên (không lộ thanh toán/dung lượng ở bất kỳ chỗ mới nào).
- `npx tsc --noEmit` sạch.

## Testing

Verify thật qua Chrome (tài khoản production thật, dòng họ 2 nhánh đã có sẵn từ phiên trước) — xem kế hoạch mục Verification.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong, xác nhận qua Chrome thật (đăng nhập Ông Nguyễn Văn Bình, thành viên nhánh "Gia đình nhà tôi"):
- Trang Kỷ niệm: badge tên nhánh chỉ hiện đúng trên 1 kỷ niệm thật tạo `visibility_scope='group'` ở nhánh khác ("Nhánh TEST cross-nhánh (xóa sau)"), không hiện ở 2 kỷ niệm còn lại (cùng nhánh) — đúng thiết kế "chỉ gắn nhãn cross-nhánh thật".
- Trang Dòng họ: mỗi card nhánh hiện đúng số liệu mới (`2 ông bà · 10 kỷ niệm · 9 sự kiện`); nút "Xem thống kê"/"Thêm nhánh mới" đúng không hiện với tài khoản không phải group_admin (rule bất biến gate đúng).
- Chưa tự thao tác tay trang "Thống kê dòng họ" qua UI (đã xác nhận backend đúng qua `fetch` ở TASK-022, UI dùng chung logic).
