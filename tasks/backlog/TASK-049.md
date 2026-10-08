# TASK-049

## Title

Cây dòng họ — riêng tư, phân quyền, kiểm thử IDOR, nhật ký và chính sách

## Goal

Cây chứa dữ liệu cá nhân của **cả người không dùng app** (còn sống) và quan hệ gia đình nhạy cảm. Task này chạy **xuyên suốt** (mỗi API mới phải qua rà soát) và chốt lại trước khi mở cho người dùng thật.

## Scope

- Ma trận quyền (xem/sửa/xoá/duyệt/xuất/nhập) × vai trò (`group_admin`, quản trị nhánh, thành viên, ông bà, chính chủ, người ngoài dòng họ, admin hệ thống chỉ-xem) — viết thành bảng trong tài liệu và thành test.
- Bộ test **A-vs-B** tự động cho **mọi** route cây: dòng họ A/B, nhánh X/Y; kiểm đọc/ghi/xoá/khôi phục/xuất qua id của bên kia → 403/404, không rò qua thông báo lỗi hay thứ tự sắp xếp.
- Rà soát lộ dữ liệu: ngày sinh đầy đủ/liên lạc/địa chỉ của người sống bị che đúng ở **mọi** đầu ra (danh sách, hồ sơ, cây, xuất PDF/GEDCOM, thông báo, nhật ký); kiểm cả đường `search`.
- Nhật ký chỉnh sửa (`person_audit_log`): ai xem được (quản trị dòng họ), thời hạn giữ, khôi phục từ nhật ký; không ghi dữ liệu nhạy cảm vào log ứng dụng.
- Giới hạn tốc độ cho thao tác ghi/xuất/nhập; giới hạn kích thước/số lượng (chống nhập hàng loạt gây tràn).
- Quyền xoá dữ liệu: người sống có thể yêu cầu ẩn/xoá nút của mình (qua quản trị), và khi tài khoản bị xoá thì dữ liệu liên lạc bị xoá nhưng nút giữ tên (đã quy định ở TASK-042) — ghi rõ trong chính sách.
- Cập nhật **Chính sách quyền riêng tư** (`PublicPrivacyPage`, `PrivacyPolicyPage`): mục "Cây dòng họ" (dữ liệu về người thân, người đã mất, quyền yêu cầu ẩn/xoá).
- Admin hệ thống chỉ-xem: xác nhận không có route cây nào lộ trong `/v1/admin/*` (thống kê tổng hợp thì được, chi tiết người thì không).

## Dependencies

Bắt đầu cùng TASK-039; hoàn tất sau TASK-047/048. **Chặn** TASK-051 (mở beta).

## Affected Modules

`server/tests/familyTreeAccess.test.ts` (mới), `server/src/services/familyTree/redact.ts`, `web/src/pages/public/PublicPrivacyPage.tsx`, `web/src/pages/settings/PrivacyPolicyPage.tsx`, `docs/project/family-tree-plan.md`.

## Acceptance Criteria

- Toàn bộ ma trận quyền có test xanh; không có route cây nào thiếu test A-vs-B (kiểm bằng danh sách route tự động quét `router.*` trong `familyTree.ts`).
- Không còn trường nhạy cảm của người sống trong bất kỳ phản hồi nào dành cho người ngoài nhánh/không phải chính chủ.
- Chính sách quyền riêng tư đã cập nhật; có quy trình yêu cầu ẩn/xoá được ghi rõ.

## Testing

Test tự động như trên + rà soát thủ công bằng 3 tài khoản thật (admin dòng họ, thành viên nhánh khác, người ngoài) trên môi trường thử.

## Documentation

Ma trận quyền; chính sách quyền riêng tư.

## Status

IN PROGRESS (2026-10-06) — đã xong: ma trận quyền (docs/project/family-tree-permissions.md), test quét tự động mọi route, giới hạn tốc độ ghi, kiểm tra che dữ liệu ở mọi đầu ra, chính sách quyền riêng tư. Còn: rà soát thủ công 3 tài khoản, thời hạn giữ xoá mềm, áp dụng cho xuất/nhập (TASK-045/047)
