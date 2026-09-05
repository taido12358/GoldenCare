# TASK-010

## Title

Onboarding tour lần đầu (coachmark 4 tính năng lõi) — Giai đoạn D, mục 12 của kế hoạch nâng cấp UI/UX

## Goal

Dẫn dắt người dùng lần đầu mở app qua 4 tính năng lõi (Timeline, Lịch Âm, Lời chúc & Sức khỏe) — trước đây vào thẳng trang chủ, không có giới thiệu. Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P2) và mục 6 Giai đoạn D, mục 12.

## Scope

- **App di động**: `src/components/OnboardingTour.tsx` — overlay toàn màn 4 bước (icon lớn + tiêu đề + mô tả), nút Tiếp theo/Bỏ qua, chấm chỉ số bước. Cờ "đã xem" lưu qua MMKV (`storage` đã có sẵn ở `src/store/storage.ts`, key `onboarding_tour_seen_v1`) — đọc bằng lazy initializer `useState(() => !hasSeenOnboardingTour())` nên không "nháy" màn hình trước khi tour hiện. Gắn vào `GrandchildHomeScreen.tsx` (overlay `zIndex: 999`, hiện trước cả `SafeAreaView` chính của màn).
- **Web**: `web/src/components/OnboardingTour.tsx` — cùng nội dung 4 bước, cờ `localStorage` (riêng theo trình duyệt/thiết bị, không đồng bộ qua tài khoản — chấp nhận được vì đây chỉ là tiện ích UX nhỏ, không phải dữ liệu nghiệp vụ). Gắn vào `GrandchildHomePage.tsx`.
- **CHỈ giao diện Con cháu** — Ông bà **không** cần tour chung này vì đã có luồng riêng phù hợp hơn: `ElderSetupScreen`/`PermissionScreen` giải thích trực tiếp bằng ngôn ngữ ấm áp, xưng hô "Ông/Bà", đúng tinh thần Rule 05 (khác coachmark chung chung của tour này).

## Dependencies

Không thêm dependency mới.

## Affected Modules

`src/` (app di động), `web/` (web app). Không đụng `server/`.

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở root (`src/`) và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` (app) trên file mới/sửa: không có lỗi/warning mới.
- Lần đầu mở Trang chủ Con cháu → tour hiện; bấm "Bắt đầu"/"Bỏ qua" → tour biến mất và **không hiện lại** ở lần mở sau (cờ đã lưu).
- Không hiện ở bất kỳ đâu thuộc giao diện Ông bà.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 2 nền tảng, `npm run build` (web) thành công, `eslint` (app) không có lỗi/warning mới. **Chưa** chạy thử thật trên thiết bị/trình duyệt (xác nhận tour hiện đúng lần đầu, cờ lưu đúng, không hiện lại).

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P2 mục 5 + Giai đoạn D mục 12 → IMPLEMENTED, chỉ Con cháu) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa chạy thử thật trên thiết bị/trình duyệt).
