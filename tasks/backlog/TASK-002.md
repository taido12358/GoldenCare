# TASK-002

## Title

Toast/Snackbar dùng chung 2 nền tảng — thay `Alert.alert`/`alert()` cho thông báo không cần xác nhận (Giai đoạn A, mục 1 của kế hoạch nâng cấp UI/UX)

## Goal

Thêm hệ thống Toast/Snackbar không chặn màn hình cho cả app di động và web, rồi thay các lời gọi `Alert.alert`/`alert()` vốn chỉ dùng để **thông báo** (thành công/lỗi/cảnh báo, không có lựa chọn thật) bằng toast — theo đúng định hướng ở [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 3 "Design System 2.0" và mục 5 (P0: "Thay `Alert.alert`/`alert()` bằng Toast hệ thống").

## Scope

- **App di động**: `src/store/useToastStore.ts` (Zustand, không Context — gọi được từ ngoài component), `src/components/Toast.tsx` (`ToastHost`, mount 1 lần ở `App.tsx`). Export qua `src/components/index.ts`.
- **Web**: `web/src/store/useToastStore.ts`, `web/src/components/Toast.tsx` (`ToastHost`, mount ở `web/src/App.tsx` trong `<BrowserRouter>`).
- Thay **41 lời gọi `Alert.alert` 2 tham số** (title, message — không có lựa chọn) và **~10 lời gọi 3 tham số chỉ có 1 nút "OK"** (thực chất vẫn là thông báo, có thể kèm 1 hành động theo sau như `navigation.goBack()`) trên app, trải trên ~20 file `src/screens/**`.
- Thay toàn bộ **9 lời gọi `alert()`** trên web (`web/src/pages/**`), đều là thông báo lỗi đơn giản.
- **KHÔNG đụng** đến các `Alert.alert` là action-sheet nhiều lựa chọn (chụp ảnh/chọn thư viện) hoặc dialog xác nhận hành động phá huỷ (xoá thành viên, xoá sự kiện, xoá thuốc, đăng xuất) — giữ nguyên theo đúng nguyên tắc trong kế hoạch UI/UX ("giữ `Alert.alert` cho hành động phá huỷ cần xác nhận").
- **KHÔNG đụng** đến `src/screens/greetings/ElderGreetingsScreen.tsx` và `src/screens/setup/PermissionScreen.tsx` — 2 màn hình đọc trực tiếp bởi Ông bà (văn bản xưng hô "Ông/Bà" là người đọc) — toast chữ nhỏ (14px), tự biến mất, không đạt yêu cầu Rule 05 (cỡ chữ ≥18sp, phản hồi rõ ràng cho người lớn tuổi). Cũng giữ nguyên 2 chỗ ở `CalendarScreen.tsx`/`PlansScreen.tsx` vì đó là **nội dung cần đọc kỹ** (danh sách sự kiện trong ngày, giải thích business rule hạ cấp gói) chứ không phải thông báo thoáng qua.

## Dependencies

Không thêm dependency mới — dùng lại Zustand (đã có sẵn cả 2 nền tảng) và `Animated`/Tailwind animation có sẵn, đúng nguyên tắc "không thêm dependency trừ khi thật cần".

## Affected Modules

`src/` (app di động) và `web/` (web app). Không đụng `server/`.

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở cả root (`src/`) và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` trên các file đã sửa: không phát sinh lỗi mới (chỉ còn warning đã tồn tại từ trước).
- Không còn `Alert.alert` 2 tham số/1-nút OK thuần thông báo nào sót lại trong `src/screens/**` (đã rà bằng script đếm tham số), trừ 2 file elder-facing nêu trên.
- Không còn `alert()` nào trong `web/src/pages/**`, `web/src/components/**`.
- Dialog xác nhận/action-sheet nhiều lựa chọn vẫn dùng `Alert.alert`/`confirm()` như cũ — không bị thay nhầm.

## Testing

- Đã chạy: `tsc --noEmit` (app + web) sạch; `npm run build` (web) thành công; `eslint` trên toàn bộ file đã sửa — không có lỗi mới.
- **Chưa làm**: chạy thử thật trên emulator/thiết bị Android (xem toast hiện đúng vị trí, tự biến mất, không đè lên tab bar) và chạy thử trên trình duyệt (toast xếp chồng khi bắn nhiều lỗi liên tiếp, dark/light theme). Cần verify thủ công trước khi coi là `VERIFIED`.

## Documentation

Đã cập nhật: không cần thêm — quy tắc dùng Toast (khi nào dùng toast vs. khi nào giữ `Alert.alert`/`confirm()`) đã nằm trong comment đầu file `useToastStore.ts` ở cả 2 nền tảng.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. **Chưa VERIFIED** (chưa chạy thử thật trên thiết bị/trình duyệt) — xem mục Testing.
