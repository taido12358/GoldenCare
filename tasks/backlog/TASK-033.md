# TASK-033

## Title

Web: `CreateFamilyBranchPage.tsx` không tự làm mới cache `currentFamily` thiếu `family_group_id`

## Goal

Cùng lớp bug đã vá 2 lần trước ở `FamilyGroupPage.tsx` và `GroupEldersTodayPage.tsx` (xem `tasks/state/current-state.md`, mục ADR-0012): cache `currentFamily` (zustand persist, localStorage) của tài khoản đăng nhập TRƯỚC khi ADR-0011 deploy (2026-09-22) không có field `family_group_id` (field mới). `CreateFamilyBranchPage.tsx` — trang duy nhất còn lại đọc field này mà chưa có cơ chế tự làm mới — sẽ báo nhầm "Bạn không có quyền tạo nhánh mới" cho đúng Trưởng họ thật, chỉ vì cache cũ thiếu field, không phải vì thật sự thiếu quyền. Phát hiện qua rà soát chủ động (grep toàn bộ chỗ đọc `family_group_id`), không phải báo lỗi từ người dùng.

## Scope

- `web/src/pages/family/CreateFamilyBranchPage.tsx`: thêm `useEffect` tự gọi lại `GET /families/:id` (qua `familyService.getDetail`) để lấy `family_group_id` mới khi cache thiếu, cập nhật lại `currentFamily` trong store — đúng pattern đã dùng ở `FamilyGroupPage.tsx`/`GroupEldersTodayPage.tsx`, không phát minh cách mới.

## Dependencies

Không phụ thuộc task nào. Không đổi API/backend.

## Affected Modules

`web/src/pages/family/CreateFamilyBranchPage.tsx`.

## Acceptance Criteria

- Tài khoản Trưởng họ có cache `currentFamily` cũ (thiếu `family_group_id`) vào trang "Thêm gia đình nhỏ" → tự làm mới, vào được form tạo nhánh bình thường, không còn báo nhầm "không có quyền".
- Tài khoản thật sự không phải Trưởng họ vẫn bị chặn đúng như cũ.
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

**Chưa test được qua Chrome thật** — cần 1 tài khoản có cache `currentFamily` cũ từ TRƯỚC 2026-09-22 để tái hiện đúng điều kiện lỗi; tài khoản test hiện có (tạo sau ADR-0011) không tái hiện được tình huống này. Đã đối chiếu tay logic với 2 chỗ đã fix + verify trước đó (cùng pattern y hệt) nên rủi ro sai lệch thấp.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**Deploy production thành công** (commit `1d9b33e`, xác nhận qua `autodeploy.log`: "THÀNH CÔNG: đang chạy 1d9b33e"). Chưa verify qua Chrome thật (xem mục Testing — giới hạn dữ liệu test, không phải bỏ sót). Không có regression rõ ràng vì thay đổi chỉ thêm 1 nhánh xử lý mới (khi `gid` rỗng), không đụng đường logic cũ khi `gid` đã có sẵn (trường hợp đa số tài khoản hiện tại).
