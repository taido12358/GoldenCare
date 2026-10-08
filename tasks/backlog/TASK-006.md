# TASK-006

## Title

Nâng cấp Photo Viewer: pinch-to-zoom, vuốt xuống để đóng, double-tap thả tim — Giai đoạn B, mục 6 của kế hoạch nâng cấp UI/UX

## Goal

Nâng `PhotoViewerScreen` (app di động) từ ảnh tĩnh + double-tap dò bằng timestamp thủ công lên gesture thật (pinch-zoom, pan khi zoom, vuốt xuống để đóng có hiệu ứng thu nhỏ), theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 3.1 và mục 6 Giai đoạn B, mục 6. Dùng `react-native-gesture-handler` (2.21.2) + `react-native-reanimated` (^3.16.7) — **cả 2 đã có sẵn trong `package.json` và đã cấu hình babel plugin, đã được dùng ở `Skeleton.tsx`/`FadeInView.tsx`/`ListReveal.tsx`** — không thêm dependency mới.

## Scope

- `src/components/ZoomableImage.tsx` (mới): ảnh toàn màn với:
  - `Gesture.Pinch()` — zoom 1×–4×, bật lại spring về 1× khi thả tay gần 1×.
  - `Gesture.Pan()` — khi đã zoom: pan để xem các góc ảnh; khi chưa zoom: chỉ nhận vuốt dọc (`activeOffsetY`/`failOffsetX`) để nhường vuốt ngang cho `FlatList` lật ảnh, dùng để **vuốt xuống đóng** (ảnh dịch xuống + thu nhỏ dần + mờ dần theo khoảng vuốt — hiệu ứng "parallax" nhẹ; đóng khi vuốt đủ xa `120px` hoặc đủ nhanh `800px/s`, ngược lại bật lò xo về vị trí cũ).
  - `Gesture.Exclusive(doubleTap, singleTap)` — double-tap thả tim (thay hoàn toàn cách dò double-tap bằng `Date.now()` thủ công trước đây), single-tap bật/tắt header.
  - Gesture object cho Pan được **rebuild qua `useMemo([isZoomed])`** — khi đang zoom thì bỏ giới hạn hướng (vì `FlatList` cha đã tự tắt `scrollEnabled` qua `onZoomChange`, hết tranh chấp gesture).
- `src/screens/timeline/PhotoViewerScreen.tsx`: thay `Image`/`TouchableOpacity` bằng `ZoomableImage`; gom logic thả tim (double-tap + nút tim) vào 1 hàm `spawnHeart()` dùng chung; `FlatList` nhận `scrollEnabled={!isZoomed}`.

## Dependencies

Không thêm dependency mới (đã kiểm tra `package.json` trước khi làm).

## Affected Modules

App di động (`src/`) — dùng chung cho cả Con cháu và Ông bà (màn hình vốn đã hỗ trợ cả 2 vai qua `isElderMode`, không phải màn hình elder-only theo nghĩa của Rule 05, nên KHÔNG áp nguyên tắc loại trừ ở mục 3.3).

## Chưa làm (để lại cho lượt sau)

- **Shared-element transition** (thumbnail Timeline → ảnh toàn màn phóng to mượt) — cần thêm thư viện mới (`react-native-shared-element` hoặc tương đương của React Navigation), phải đánh giá kỹ giá trị/kích thước bundle trước khi thêm — theo đúng nguyên tắc "không thêm dependency tuỳ tiện" của kế hoạch UI/UX. Tên mục trong plan ghi "gesture, shared element" — phần "gesture" coi như xong ở task này, phần "shared element" tách task riêng khi được duyệt.
- Web chưa có "photo viewer" toàn màn tương đương để nâng cấp song song (kiểm tra `MemoryDetailPage.tsx`/`LazyImage` — hiện dùng `Modal` xem ảnh đơn giản, không phải ưu tiên P0/P1 trong kế hoạch).

## Acceptance Criteria

- `npx tsc --noEmit` sạch.
- `npx eslint` trên file mới/sửa: không có lỗi/warning mới.
- Pinch để zoom hoạt động, thả tay gần 1× tự bật lại về đúng kích thước gốc.
- Vuốt ngang khi chưa zoom vẫn lật được ảnh (không bị `ZoomableImage` giành gesture).
- Vuốt dọc xuống đủ xa/đủ nhanh khi chưa zoom → đóng màn hình; vuốt nhẹ → bật lò xo về vị trí cũ, không đóng nhầm.
- Double-tap → thả tim đúng vị trí bấm; nút tim vẫn hoạt động như cũ.

## Testing

Đã chạy: `tsc --noEmit` sạch, `eslint` trên file mới/sửa không có lỗi/warning mới. **Chưa** chạy thử thật trên thiết bị/emulator — gesture (pinch/pan/double-tap) bắt buộc phải verify bằng tay thật trên máy thật, không thể xác nhận chỉ bằng đọc code hay type-check. Đây là rủi ro chính cần người dùng xác nhận trước khi coi VERIFIED.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (Giai đoạn B mục 6 → IMPLEMENTED một phần) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint sạch. **Chưa VERIFIED** — bắt buộc cần chạy thử tay trên thiết bị/emulator thật trước khi coi là hoàn tất (gesture không thể verify qua tsc/eslint).
