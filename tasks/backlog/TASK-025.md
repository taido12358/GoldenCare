# TASK-025

## Title

Web: gộp trang Dòng họ + Thành viên thành 1 trang, đưa lên sidebar chính

## Goal

Gộp `FamilyGroupPage.tsx` (tổng quan dòng họ + danh sách nhánh) và `MemberManagementPage.tsx` (thành viên nhánh đang xem) thành 1 trang duy nhất, đưa lên mục điều hướng chính (sidebar) thay vì lồng trong Cài đặt.

Quyết định kiến trúc đầy đủ: [ADR-0014](../../docs/decisions/ADR-0014-gop-trang-dong-ho-thanh-vien.md).

## Scope

- Viết lại `web/src/pages/family/FamilyGroupPage.tsx`: gộp logic 2 trang cũ — card tổng quan dòng họ, danh sách nhánh (chỉ hiện khi `family_count > 1`), section Thành viên (thành viên nhánh của mình, đổi vai trò/xoá/mời/`EngagementInsightCard`/elder pairing reissue — y hệt `MemberManagementPage.tsx` cũ).
- Xoá `web/src/pages/settings/MemberManagementPage.tsx`.
- `web/src/App.tsx`: route `/settings/family-group` → `/family-group` (bỏ tiền tố `/settings`), xoá route `/settings/members`, đổi route con `create-branch`/`stats`/`elders-today` theo `/family-group/*`, `/settings/members/add-elder` → `/family-group/add-elder`.
- Cập nhật `backTo`/`navigate` ở `GroupStatsPage.tsx`, `GroupEldersTodayPage.tsx`, `CreateFamilyBranchPage.tsx`, `AddElderPage.tsx`.
- `web/src/components/Layout.tsx`: thêm `{ to: '/family-group', icon: 'users', label: 'Dòng họ' }` vào `NAV_ITEMS`, sau "Trang chủ".
- `web/src/pages/settings/SettingsPage.tsx`: gộp 2 dòng menu cũ thành 1 dòng trỏ `/family-group`.

## Dependencies

Không phụ thuộc task nào. Độc lập với TASK-026 (mobile), làm song song được.

## Affected Modules

`web/src/pages/family/`, `web/src/pages/settings/MemberManagementPage.tsx` (xoá), `web/src/pages/settings/SettingsPage.tsx`, `web/src/pages/settings/AddElderPage.tsx`, `web/src/components/Layout.tsx`, `web/src/App.tsx`.

## Acceptance Criteria

- 1 trang duy nhất ở `/family-group` hiện đủ: tổng quan dòng họ, danh sách nhánh (có điều kiện), thành viên nhánh mình.
- Không còn link/route chết nào trỏ tới `/settings/family-group`/`/settings/members` cũ.
- Rule bất biến #2 giữ nguyên (Ông bà không thấy thanh toán/dung lượng).
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Verify thật qua Chrome (2 tài khoản thật sẵn có: group_admin Nguyễn Thanh Nga dòng họ 2 nhánh, elder Ông Nguyễn Văn Bình).

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong, xác nhận qua Chrome thật (tài khoản Cháu TEST cross-nhánh, thành viên nhánh test):
- Sidebar chính hiện đúng mục "Dòng họ" ngay sau "Trang chủ", vào đúng `/family-group`.
- Trang gộp hiện đủ: tổng quan dòng họ (2 nhánh, 4 thành viên), danh sách nhánh (đúng vì `family_count=2 > 1`, mỗi card đúng số liệu), section "Thành viên · Nhánh TEST cross-nhánh" chỉ hiện đúng 2 thành viên của ĐÚNG nhánh mình (không lộ thành viên nhánh khác), không có nút quản trị nào (đúng vì viewer không phải admin nhánh).
- Cài đặt chỉ còn 1 dòng "Dòng họ" duy nhất (dòng "Thành viên" cũ đã gộp mất, không còn trùng lặp).
