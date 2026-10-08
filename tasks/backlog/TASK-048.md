# TASK-048

## Title

Mobile (React Native): xem cây dòng họ + hồ sơ người (chỉ xem ở bản đầu)

## Goal

Người dùng app di động xem được cây và hồ sơ, tìm một người, xem xưng hô và ngày giỗ — tương đương TASK-043/044 nhưng **chỉ đọc** (chỉnh sửa vẫn ở web) để giữ phạm vi vừa phải.

## Scope

- Màn `FamilyTreeScreen` + `PersonProfileScreen` (trong `src/screens/family/` hoặc thư mục tương đương) và điều hướng từ màn Dòng họ (`FamilyGroupScreen`); đăng ký trong `AppNavigator`.
- Vẽ cây theo quyết định ở TASK-037 (thêm `react-native-svg`; dùng `react-native-gesture-handler` + `react-native-reanimated` đã có để kéo/thu phóng); chế độ tập trung (tổ tiên/hậu duệ n đời), tìm kiếm, thu gọn nhánh, chế độ ông bà chữ to.
- Dùng cùng API (TASK-039/040/041) qua `apiClient`; cờ `family_tree` từ `/auth/config`; ẩn mọi nút sửa.
- Lưu cache cây gần nhất để xem ngoại tuyến (MMKV hiện **chưa mã hoá** — chỉ cache dữ liệu đã được phép hiển thị, không cache liên lạc người sống).

## Dependencies

**Chặn bởi** TASK-037, 040, 041, 043 (để thống nhất hành vi). Build/chạy thật cần máy đủ RAM (xem ghi chú TASK-016: người dùng từng dừng ở mức IMPLEMENTED vì máy không đủ RAM).

## Affected Modules

`src/screens/family/*` (mới), `src/navigation/AppNavigator.tsx`, `src/services/familyTreeService.ts`, `package.json` (thêm `react-native-svg`), `android/`/`ios/` (liên kết native).

## Acceptance Criteria

- Hiển thị đúng cây dữ liệu mẫu 60 người; kéo/thu phóng mượt trên Android tầm trung (≥ 30 FPS với 200 nút).
- Mọi dữ liệu người sống tuân thủ cùng quy tắc ẩn như web (server đã che; app không tự suy ra).
- `npm run tsc`, `npm run lint`, `npm test` (gốc) xanh.

## Testing

Build + cài thật lên thiết bị/giả lập nếu máy cho phép; nếu không, ghi rõ trạng thái **IMPLEMENTED chưa verify trên thiết bị** như các task mobile trước.

## Documentation

`docs/project/family-tree-plan.md`.

## Status

PLANNED
