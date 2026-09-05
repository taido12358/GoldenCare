# TASK-004

## Title

"Ngày này năm xưa" (On this day) — Giai đoạn B, mục 4 của kế hoạch nâng cấp UI/UX

## Goal

Gợi lại kỷ niệm gia đình cùng ngày-tháng hôm nay ở các năm trước, hiện ngay ở Trang chủ và Timeline — đúng lõi cảm xúc của "Golden Memories", theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P0) và mục 4.2.

## Scope

- **Backend**: `GET /v1/families/:fid/memories/on-this-day` (`server/src/routes/memory.ts`) — trả về kỷ niệm có `event_date` cùng ngày/tháng hôm nay ở năm trước (không tính năm hiện tại), kèm `years_ago`. Dùng `todayISO()`/`parseISO()` (giờ VN, đã có sẵn ở `server/src/utils/dateUtils.ts`) thay vì `CURDATE()` của MySQL — tránh lệch timezone server DB. Đăng ký route **trước** `GET /:fid/memories/:mid` (cùng shape path, Express khớp theo thứ tự khai báo).
- **App di động**: `memoryService.getOnThisDay()` (`src/services/memoryService.ts`), component `src/components/OnThisDayCard.tsx` (tự fetch, ẩn nếu rỗng, nhận `onPressMemory` callback thay vì tự điều hướng — tách khỏi kiểu navigation cụ thể của từng màn). Gắn vào `GrandchildHomeScreen.tsx` (sau thẻ nhắc giọng nói) và `TimelineScreen.tsx` (làm `ListHeaderComponent` của `FlatList`, chỉ khi `!isElderMode`).
- **Web**: `memoryService.getOnThisDay()` (`web/src/services/memoryService.ts`), component `web/src/components/OnThisDayCard.tsx` (cùng pattern tự fetch với `VoiceReminderCard`). Gắn vào `GrandchildHomePage.tsx` và `TimelinePage.tsx` (ngay dưới `PageHeader`).
- **KHÔNG gắn vào Ông bà** (`ElderHomeScreen`/`ElderHomePage`) — đúng nguyên tắc mục 3.3 của kế hoạch UI/UX và Rule 05 ("không thêm hero/animation rườm rà vào trang elder").

## Dependencies

Không thêm dependency mới, không cần bảng mới (chỉ query `memories` đã có sẵn).

## Affected Modules

`server/` (route mới), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` trên file mới/sửa: không có lỗi/warning mới.
- Route `on-this-day` không bị route `:mid` "nuốt" (đăng ký đúng thứ tự trước).
- Card ẩn hoàn toàn (không render khoảng trống) khi không có kỷ niệm nào trùng ngày-tháng.
- Không hiện ở bất kỳ màn hình/trang Ông bà nào.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần (server/app/web), `npm run build` (web) thành công, `eslint` trên file mới/sửa không có lỗi/warning. **Chưa** kiểm thử với dữ liệu thật (cần kỷ niệm có `event_date` đúng ngày-tháng hôm nay ở năm trước trong DB để thấy card xuất hiện) và **chưa** chạy thử trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (đánh dấu P0 mục 5 và Giai đoạn B mục 4 là IMPLEMENTED) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa test với dữ liệu thật, chưa chạy trên thiết bị/trình duyệt).
