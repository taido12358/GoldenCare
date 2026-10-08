# TASK-003

## Title

Mở rộng token thiết kế: `motion.ts` (app) + dark token chuẩn bị (web) — Giai đoạn A, mục 3 của kế hoạch nâng cấp UI/UX

## Goal

Chuẩn hoá token chuyển động cho app di động và chuẩn bị (chưa bật) token dark mode cho web, làm nền cho các bước sau (page transition, dark mode thật) mà **không đổi hành vi/giao diện hiện tại** — theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 3 "Design System 2.0" và mục 6 Giai đoạn A, mục 3.

## Scope

- **App**: `src/theme/motion.ts` mới — `Duration` (fast/base/slow), `Curve` (standard/decelerate/accelerate, dùng cho `Animated.timing`), `Spring` (press/release/gentle, dùng cho `Animated.spring`). Áp dụng ngay vào `src/components/Button.tsx` và `src/components/Toast.tsx` (thay số `speed`/`bounciness`/`duration` rời rạc bằng token — **giữ nguyên giá trị số**, không đổi cảm giác chuyển động hiện có). Ghi chú dùng token vào [`../../Rule/01-mau-sac-app.md`](../../Rule/01-mau-sac-app.md).
- **Web**: thêm nhóm `dark` vào `palette` (`web/src/config/theme.ts`) — nền/chữ tối tông ấm (`bg/surface/surfaceAlt/border/ink/inkSoft/inkFaint`) + bản sáng hơn của `primary/secondary/sage` để đủ tương phản khi dùng làm chữ/link trên nền tối. Bật `darkMode: 'class'` ở `web/tailwind.config.ts` (chỉ mở khoá cơ chế — **chưa** có trang nào gắn class `.dark` hay dùng `dark:` variant). Ghi chú token vào [`../../Rule/02-mau-sac-web.md`](../../Rule/02-mau-sac-web.md).

## Dependencies

Không thêm dependency mới. Không phụ thuộc TASK-002 (Toast) nhưng cùng nằm trong Giai đoạn A của kế hoạch UI/UX.

## Affected Modules

`src/` (app di động), `web/` (web app). Không đụng `server/`.

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở cả root (`src/`) và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` trên file đã sửa: không phát sinh lỗi/warning mới.
- Giao diện hiện tại (light mode, animation nút/toast) **không đổi** — token mới chỉ tái cấu trúc số đã có, chưa bật dark mode UI ở bất kỳ trang nào.

## Testing

Đã chạy: `tsc --noEmit` (app + web) sạch, `npm run build` (web) thành công, `eslint` trên file sửa không có lỗi/warning mới. **Chưa** chạy thử thật trên thiết bị/trình duyệt để xác nhận cảm giác animation nút/toast không đổi bằng mắt thường — nên rủi ro thấp vì giá trị số giữ nguyên y hệt trước khi refactor.

## Documentation

Đã cập nhật `Rule/01-mau-sac-app.md` (mục Bóng đổ) và `Rule/02-mau-sac-web.md` (mục Dark mode mới) để trỏ tới token mới.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Rủi ro hồi quy thấp (giá trị animation giữ nguyên, dark token chưa được dùng ở đâu). Chưa xác nhận bằng mắt trên thiết bị/trình duyệt thật.
