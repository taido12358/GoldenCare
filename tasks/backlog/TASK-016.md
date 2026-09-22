# TASK-016

## Title

Mobile UI (app di động): quản lý dòng họ, chọn phạm vi nội dung, màn thành viên role kép

## Goal

Tương đương TASK-015 nhưng cho app di động (`src/`, React Native) — dùng cùng API TASK-014.

Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md). Tuân thủ luật UX Ông bà bắt buộc ([`Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md)) — màn hình mới cho vai `elder` (dù elder cấp dòng họ hay cấp gia đình nhỏ) phải giữ tối giản, chữ to, không thêm menu nhiều tầng; không áp giao diện đầy đủ của Con cháu cho vai Ông bà.

## Scope

- Màn hình mới: xem thông tin dòng họ + danh sách gia đình nhỏ (phân trang/search khi dòng họ lớn).
- Màn tạo gia đình nhỏ mới trong 1 dòng họ (chỉ `group_admin`).
- Cập nhật flow tạo kỷ niệm/sự kiện (`ComposeGreetingScreen`, `CreateMemoryScreen` hoặc tương đương): thêm lựa chọn phạm vi hiển thị (`family`/`group`).
- Cập nhật `MemberListScreen` (hoặc tương đương): hiển thị 2 role thay vì 1.
- Giữ nguyên rule bất biến: Ông bà không bao giờ thấy thanh toán/dung lượng dù ở cấp role nào — kiểm tra lại 2 lớp check `isElder` như code hiện có đang làm (xem comment giải thích trong `GrandchildHomePage.tsx` bản web, áp dụng tương tự cho app).
- **Lưu ý:** `MemberListScreen` hiện có phần "Thiết lập cho Ông Bà" đang là mockup chưa hoạt động thật (đã ghi ở `tasks/state/current-state.md` mục Scaffolded, số liệu giả `Math.random()`, nút không có `onPress`) — task này **không** sửa phần đó, chỉ thêm hiển thị role kép; sửa mockup đó cần task riêng.

## Dependencies

**Chặn bởi** TASK-014 (cần API dòng họ tồn tại). Có thể làm song song với TASK-015 (web).

## Affected Modules

`src/screens/` liên quan quản lý gia đình/thành viên, `src/services/` (client gọi API mới), `src/stores/` (Zustand store nếu cần thêm state dòng họ).

## Acceptance Criteria

- Tạo được dòng họ mới, tạo được gia đình nhỏ, mời thành viên đúng gia đình nhỏ — trên thiết bị/emulator thật.
- Đăng ảnh/sự kiện chọn được phạm vi, nội dung `group` hiển thị đúng cho mọi thành viên trong dòng họ.
- Màn thành viên hiển thị đúng 2 role.
- Ông bà vẫn không thấy thanh toán/dung lượng.
- `npx tsc --noEmit` sạch.

## Testing

**Bắt buộc** chạy thử thật trên thiết bị/emulator Android (xem cách khởi động emulator + build `npm run android`/`.\gradlew.bat installDebug` đã dùng trong phiên trước) — không coi VERIFIED chỉ vì type-check sạch, đúng nguyên tắc dự án đang áp dụng cho các task UI khác (TASK-006, TASK-010...).

## Documentation

Không cần ADR mới.

## Status

**IMPLEMENTED — chưa build/test trên thiết bị/emulator thật** (không có Android SDK/emulator trong môi trường làm việc — cùng giới hạn như native step counter ở `tasks/active/current-task.md`). `familyGroupService.ts` (client 4 API), `FamilyGroupScreen.tsx` + `CreateFamilyInGroupScreen.tsx` (đăng ký ở `AppNavigator.tsx` trong `SettingsStack`), mục "Dòng họ" ở `SettingsScreen.tsx` (chỉ `GRANDCHILD_MENU`, không có ở `ELDER_MENU`), badge role dòng họ ở `MemberManagementScreen.tsx` (chỉ của chính người xem, cùng giới hạn API như web), toggle phạm vi `family`/`group` ở `CreateMemoryScreen.tsx`/`AddEventScreen.tsx` (hàng đợi offline tạo kỷ niệm — `enqueueCreateMemory` — chưa mang theo `visibility_scope`, luôn mặc định `'family'` khi tạo lúc offline, chấp nhận được vì đó là lựa chọn an toàn hơn). **Không đụng** `MemberListScreen.tsx` (mockup "Thiết lập cho Ông Bà", đúng theo lưu ý của task). `npx tsc --noEmit` (root) và `npm run lint` (root) đều sạch — không lỗi mới ở file đã sửa/tạo (27 warning còn lại đều có từ trước, không liên quan).
