# TASK-001

## Title

Bước chân từ cảm biến thật (native Android step counter)

## Goal

Thay dữ liệu bước chân nhập tay bằng dữ liệu đọc thật từ cảm biến bước chân Android (`TYPE_STEP_COUNTER`), qua native module tự viết (không dùng `react-native-google-fit`).

## Scope

- Native module Android mới: `StepCounterModule.kt`, `StepCounterPackage.kt`.
- Service phía JS: `src/services/stepSensorService.ts`.
- UI: `StepCounterScreen`, `HealthDashboardScreen`, `ElderHomeScreen`, `MedicationManagerScreen` (cập nhật liên quan).
- Component mới `src/components/FadeInView.tsx` (animation dùng ở Elder Home).
- Cấu hình native: `AndroidManifest.xml` (quyền cảm biến), `MainApplication.kt` (đăng ký package), `android/build.gradle`.
- Theme: `src/theme/colors.ts` (token liên quan màn hình sức khỏe/elder home).

## Dependencies

Không phụ thuộc backend mới — dữ liệu bước chân vẫn ghi qua API health hiện có (`server/src/routes/health.ts`).

## Affected Modules

App di động (`src/`, `android/`) — không đụng `web/`, `server/` schema.

## Acceptance Criteria

- Cảm biến đọc được số bước thật trên thiết bị Android có `TYPE_STEP_COUNTER`.
- Không crash trên thiết bị/emulator thiếu cảm biến (fallback nhập tay vẫn hoạt động).
- `npx tsc --noEmit` sạch.
- Build native thành công (`gradlew clean && npm run android`) — **chưa verify**, cần chạy trên máy thật/emulator.

## Testing

Chưa có test tự động cho native module (khó unit-test cảm biến thật). Verify thủ công trên thiết bị/emulator là bắt buộc trước khi coi VERIFIED.

## Documentation

Cập nhật [`../../docs/architecture/overview.md`](../../docs/architecture/overview.md) mục "Chưa cài" khi hoàn tất (xoá `react-native-google-fit` khỏi TODO, thêm ghi chú dùng native module tự viết).

## Status

**Code đã commit** (nằm trong lịch sử git — `git status` sạch tại thời điểm 2026-09-05, kiểm tra lại phát hiện mục "chưa commit" trước đó đã lỗi thời). Vẫn **chưa build/test thật trên thiết bị/emulator** — đây là phần còn lại duy nhất trước khi coi task này là VERIFIED. Người dùng cần tự chạy `gradlew clean && npm run android` trên máy/emulator có cảm biến bước chân để xác nhận.
