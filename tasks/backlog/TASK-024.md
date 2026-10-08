# TASK-024

## Title

Mobile: tương đương TASK-023 (badge nhánh + trang thống kê + widget trang chủ)

## Goal

Đồng bộ trải nghiệm mobile với web cho ADR-0013: badge nhánh trên Kỷ niệm/Lịch/Lời chúc, trang Thống kê dòng họ, widget Trang chủ con cháu.

Quyết định kiến trúc đầy đủ: [ADR-0013](../../docs/decisions/ADR-0013-hien-thi-nhanh-thong-ke.md).

## Scope

- `src/services/familyGroupService.ts`, `src/services/memoryService.ts`, `src/services/calendarService.ts`, `src/services/greetingService.ts`: cập nhật type tương ứng web (`family_name`, stats).
- `src/screens/settings/FamilyGroupScreen.tsx`: số liệu mỗi card nhánh + link màn thống kê.
- Màn mới `src/screens/settings/GroupStatsScreen.tsx`.
- `src/screens/timeline/TimelineScreen.tsx`, `CalendarScreen.tsx`, `UpcomingEventsScreen.tsx`, `EventDetailScreen.tsx`, `SearchEventsScreen.tsx`: badge nhánh tương tự web.
- Màn hiển thị lời chúc liên quan (không phải compose): badge nhánh nếu có.
- `src/screens/home/GrandchildHomeScreen.tsx`: card nhỏ tương tự web. `ElderHomeScreen.tsx` không đổi.

## Dependencies

TASK-022. Có thể làm song song TASK-023 (không phụ thuộc lẫn nhau).

## Affected Modules

`src/screens/settings/`, `src/screens/timeline/`, `src/screens/calendar/`, `src/screens/greetings/`, `src/screens/home/GrandchildHomeScreen.tsx`, `src/services/`, `src/navigation/AppNavigator.tsx`.

## Acceptance Criteria

Tương đương TASK-023, áp dụng cho mobile. `ElderHomeScreen.tsx`/màn Ông bà không đổi (Rule/05-ux-ong-ba.md).

## Testing

Build + cài + chạy trên emulator/thiết bị thật nếu máy đủ tài nguyên; nếu không, rà soát code tay theo đúng pattern TASK-016/TASK-020 đã làm trước đó.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**IMPLEMENTED** (2026-09-23) — `npx tsc --noEmit` (root) và `npx eslint` sạch (0 lỗi, chỉ warning tồn tại từ trước ở file không liên quan). Chưa build/cài/chạy trên thiết bị thật.
