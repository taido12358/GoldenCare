# TASK-015

## Title

Web UI: quản lý dòng họ, chọn phạm vi nội dung, màn thành viên role kép

## Goal

Cho web (`web/`) dùng được API dòng họ mới từ TASK-014: xem/tạo dòng họ, xem danh sách gia đình nhỏ trong dòng họ, chọn phạm vi (`family`/`group`) khi đăng ảnh/sự kiện, màn quản lý thành viên hiển thị đúng role cấp dòng họ lẫn role cấp gia đình nhỏ.

Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md). Tham khảo cách UI web đã làm cho tính năng nhiều-cấp tương tự (giỗ tổ/họp mặt gần với "Hôm nay" ở [ADR-0010](../../docs/decisions/ADR-0010-elder-first-pairing-today.md)) và pattern component/token hiện có (`web/tailwind.config.ts`, `Rule/02-mau-sac-web.md`) — không tạo hệ màu/token mới riêng cho tính năng này.

## Scope

- Trang mới: xem thông tin dòng họ + danh sách gia đình nhỏ (có phân trang/search khi dòng họ lớn, khớp API TASK-014).
- Trang tạo gia đình nhỏ mới trong 1 dòng họ (chỉ `group_admin`).
- Cập nhật màn tạo/đăng ảnh, tạo sự kiện: thêm lựa chọn phạm vi hiển thị (mặc định `family`, tuỳ chọn `group` nếu user thuộc 1 `family_group`).
- Cập nhật màn quản lý thành viên (`MemberList`/tương đương ở `web/`): hiển thị rõ 2 role (badge riêng "vai trò dòng họ" và "vai trò gia đình") thay vì 1 role duy nhất như hiện tại.
- Business rule bất biến phải giữ nguyên: Ông bà (`elder` ở bất kỳ cấp nào) không bao giờ thấy màn thanh toán/dung lượng (xem `docs/project/requirements.md` mục Thanh toán) — kiểm tra lại điều kiện `isElder` ở các màn mới/sửa cho đúng với 2 cấp role.

## Dependencies

**Chặn bởi** TASK-014 (cần API dòng họ tồn tại). Có thể làm song song với TASK-016 (mobile).

## Affected Modules

`web/src/pages/`, `web/src/components/` liên quan quản lý gia đình/thành viên, `web/src/api/` (client gọi API mới).

## Acceptance Criteria

- Tạo được dòng họ mới, tạo được gia đình nhỏ trong dòng họ, mời thành viên vào đúng gia đình nhỏ.
- Đăng ảnh/sự kiện chọn được phạm vi, nội dung `group` hiển thị đúng cho mọi thành viên trong dòng họ (không chỉ family gốc).
- Màn thành viên hiển thị đúng 2 role, không nhầm lẫn.
- Ông bà (elder cấp bất kỳ) vẫn không thấy thanh toán/dung lượng — verify lại rule bất biến #2.
- `npx tsc --noEmit && npm run build` sạch ở `web/`.

## Testing

Verify trực tiếp trên trình duyệt (Chrome, có thể dùng phiên đăng nhập giả cục bộ như các task UI trước — xem cách đã làm ở dark mode/TASK-010) với ít nhất 1 dòng họ có 2+ gia đình nhỏ và 1 user thuộc 2 gia đình nhỏ khác nhau để test đúng case "role kép".

## Documentation

Không cần ADR mới — cập nhật `docs/services/README.md` nếu có mục liệt kê trang/route web cần bổ sung trang mới.

## Status

**IMPLEMENTED — chưa verify trên trình duyệt thật (không có backend+DB chạy trong môi trường làm việc).** `familyGroupService.ts` (client 4 API), `FamilyGroupPage.tsx` (thông tin dòng họ + danh sách nhánh phân trang/search, ẩn gói/dung lượng với Ông bà), `CreateFamilyBranchPage.tsx` (chỉ `group_admin`, tự kiểm tra trước khi hiện form + server vẫn chặn 403), badge role dòng họ ở `MemberManagementPage.tsx` (chỉ của chính người xem — `GET /families/:id/members` chưa trả role dòng họ theo từng người, xem comment trong code), toggle phạm vi `family`/`group` ở `CreateMemoryPage.tsx`/`AddEventPage.tsx`, mục "Dòng họ" mới ở `SettingsPage.tsx` (chỉ nhánh không phải Ông bà). `npx tsc --noEmit`, `npm run build`, `npm run build:admin`, `npm run lint` đều sạch (tự chạy lại xác nhận, không chỉ tin báo cáo).
