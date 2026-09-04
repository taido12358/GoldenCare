# TASK-012

## Title

"Năm nhìn lại" cuối năm (family year-in-review) — Giai đoạn D, mục 13 của kế hoạch nâng cấp UI/UX

## Goal

Tổng hợp 1 năm hoạt động của gia đình thành 1 trang/màn xem lại — giá trị cảm xúc cao, đúng thương hiệu "Golden Memories". Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P2) và mục 6 Giai đoạn D, mục 13.

## Scope

- **Backend**: `server/src/routes/yearInReview.ts` (mount `/v1/families`) — `GET /:fid/year-in-review?year=YYYY`. Tổng hợp song song (`Promise.all`):
  - Số kỷ niệm/ảnh trong năm (`YEAR(memories.event_date)=?`), số lời chúc đã gửi (`YEAR(greetings.created_at)=?`).
  - Người đóng góp nhiều kỷ niệm nhất năm (`top_contributor`, `null` nếu không ai tạo kỷ niệm).
  - 6 kỷ niệm nổi bật (nhiều ảnh nhất, mới nhất khi bằng điểm).
  - Số "sự kiện gia đình đã diễn ra trong năm" — **tái dùng `getOccurrences()` đã export sẵn ở `calendar.ts`** (đã lọc riêng tư đúng luật hiện có), không đếm ngày lễ chung (`includeHolidays=false`).
- **Web**: `yearInReviewService.ts`, `web/src/pages/timeline/YearInReviewPage.tsx` (route `/memories/year-review`, chọn năm bằng nút ‹›, `PageHeader` tone `gold` lễ hội) — nút "🎉 Năm nhìn lại" ở header `TimelinePage.tsx`.
- **App di động**: `yearInReviewService.ts`, `src/screens/timeline/YearInReviewScreen.tsx` — thêm `YearInReview` vào `TimelineStackParamList`. Nút 🎉 ở header `TimelineScreen.tsx`, **chỉ hiện khi `!isElderMode`** (Ông bà không có nút vào, dù stack kỹ thuật vẫn dùng chung giữa 2 vai — giống cách nút "+" tạo kỷ niệm cũng chỉ hiện cho Con cháu trên cùng stack này).

## Chưa làm (để lại cho lượt sau)

- **Xuất PDF/chia sẻ ra ngoài** (phần "viral, chia sẻ ra ngoài" trong mô tả gốc của kế hoạch) — cần thư viện sinh PDF/ảnh export mới ở cả 2 nền tảng, đánh giá riêng trước khi thêm dependency.

## Dependencies

Không thêm dependency mới cho phần đã làm.

## Affected Modules

`server/` (route mới), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` (app) trên file mới/sửa: không có lỗi/warning mới.
- Năm không có kỷ niệm nào → hiện `EmptyState`, không hiện số liệu rỗng gây hiểu lầm.
- Đổi năm (‹›) → tải lại đúng dữ liệu năm đó; không cho chọn quá năm hiện tại.
- Bấm 1 kỷ niệm nổi bật → điều hướng đúng tới chi tiết kỷ niệm đó.
- Không hiện nút vào màn này ở giao diện Ông bà.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần, `npm run build` (web) thành công, `eslint` (app) trên file mới/sửa không có lỗi/warning mới (7 warning còn lại trong `AppNavigator.tsx` đã có từ trước, không liên quan). **Chưa** test với dữ liệu thật nhiều kỷ niệm/năm khác nhau, **chưa** chạy trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P2 mục 5 + Giai đoạn D mục 13 → IMPLEMENTED một phần) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED một phần (chưa xuất PDF/chia sẻ ra ngoài) — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa test với dữ liệu thật, chưa chạy trên thiết bị/trình duyệt).
