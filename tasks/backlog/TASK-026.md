# TASK-026

## Title

Mobile: gộp màn Dòng họ + Thành viên thành 1 màn, gộp menu Cài đặt

## Goal

Tương đương TASK-025 cho mobile: gộp `FamilyGroupScreen.tsx` + `MemberManagementScreen.tsx` thành 1 màn. Không thêm tab điều hướng dưới mới (đã đủ 5 tab) — chỉ gộp 2 dòng menu Cài đặt thành 1 dòng nổi bật hơn.

Quyết định kiến trúc đầy đủ: [ADR-0014](../../docs/decisions/ADR-0014-gop-trang-dong-ho-thanh-vien.md).

## Scope

- Viết lại `src/screens/settings/FamilyGroupScreen.tsx`: gộp logic hiện tại (group overview, nhánh list có điều kiện `family_count > 1`) + logic `MemberManagementScreen.tsx` (section Thành viên).
- Xoá `src/screens/settings/MemberManagementScreen.tsx`.
- `src/navigation/AppNavigator.tsx`: `SettingsStackParamList` bỏ `MemberManagement: undefined`, bỏ `<SettingsStack.Screen name="MemberManagement" .../>`.
- `src/screens/settings/SettingsScreen.tsx`: gộp 2 dòng `GRANDCHILD_MENU` cũ thành 1 dòng "Dòng họ" → navigate `FamilyGroup`. `ELDER_MENU` không đổi.

## Dependencies

Không phụ thuộc task nào. Độc lập với TASK-025 (web), làm song song được.

## Affected Modules

`src/screens/settings/FamilyGroupScreen.tsx`, `src/screens/settings/MemberManagementScreen.tsx` (xoá), `src/screens/settings/SettingsScreen.tsx`, `src/navigation/AppNavigator.tsx`.

## Acceptance Criteria

- 1 màn duy nhất hiện đủ: tổng quan dòng họ, danh sách nhánh (có điều kiện), thành viên nhánh mình.
- Không còn navigate nào tới route `MemberManagement` đã xoá.
- Ông bà vẫn không truy cập được (không đổi `ELDER_MENU`).
- `npx tsc --noEmit` (root), `eslint` sạch.

## Testing

`tsc`/`eslint`; build/test thiết bị thật bị chặn bởi RAM máy (như các task mobile trước) — ghi rõ trong Status.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**IMPLEMENTED** (2026-09-23) — `npx tsc --noEmit` (root) sạch, `eslint` 0 lỗi (chỉ warning tồn tại từ trước không liên quan). Chưa build/test trên thiết bị thật (giới hạn RAM máy, như các task mobile trước).
