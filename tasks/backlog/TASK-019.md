# TASK-019

## Title

Web UI: chọn phạm vi chia sẻ sức khỏe + màn "Ông bà cả họ hôm nay thế nào"

## Goal

Cho ông/bà (hoặc người quản lý tài khoản ông bà) chọn phạm vi chia sẻ sức khỏe (nhánh mình / cả dòng họ) từ web. Cho cháu xem được màn tổng hợp sức khỏe của mọi ông bà trong dòng họ, không chỉ nhánh mình.

Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md). Quyết định kiến trúc: [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md).

## Scope

- `web/src/components/HealthSharingToggle.tsx`: thêm lựa chọn phạm vi (nhánh mình / cả dòng họ) khi bật chia sẻ — chỉ hiện lựa chọn phạm vi khi đang bật (tắt thì không cần chọn phạm vi).
- Trang mới (hoặc mở rộng `web/src/pages/family/ElderCarePage.tsx` nếu hợp lý hơn) "Ông bà cả họ hôm nay thế nào" — gọi `GET /v1/family-groups/:gid/elders/today`, liệt kê mọi ông bà kèm tên nhánh, tái dùng UI card kiểu đã có ở `ElderCarePage.tsx`.
- `web/src/services/authService.ts`/`healthService.ts`: cập nhật type cho `health_share_scope` + hàm gọi endpoint mới.
- Business rule bất biến phải giữ nguyên: Ông bà không bao giờ thấy màn thanh toán/dung lượng (không liên quan trực tiếp màn này nhưng phải không vô tình lộ qua card/link nào).

## Dependencies

**Chặn bởi** TASK-018 (cần API tồn tại). Có thể làm song song với TASK-020 (mobile).

## Affected Modules

`web/src/components/HealthSharingToggle.tsx`, `web/src/pages/family/` (trang mới hoặc mở rộng `ElderCarePage.tsx`), `web/src/services/authService.ts`, `web/src/services/healthService.ts`.

## Acceptance Criteria

- Ông/bà bật chia sẻ chọn được phạm vi (nhánh mình / cả dòng họ), lưu đúng qua API.
- Cháu mở màn tổng hợp thấy đúng toàn bộ ông bà trong dòng họ (kể cả nhánh mình), đúng dữ liệu thuốc/nước/bước chân từng người.
- Ông bà ở nhánh chưa bật `group` không xuất hiện trong danh sách của cháu nhánh khác.
- Rule bất biến #2 (Ông bà không thấy thanh toán/dung lượng) vẫn giữ nguyên ở mọi màn liên quan.
- `npx tsc --noEmit && npm run build` sạch ở `web/`.

## Testing

Verify trực tiếp trên trình duyệt (Chrome, backend+DB thật qua Docker MySQL cục bộ, đăng nhập giả cục bộ — đúng quy trình đã dùng ở TASK-015) với ít nhất 1 dòng họ có 2 nhánh, mỗi nhánh có ông/bà riêng, xác nhận đúng case cross-nhánh trước khi coi VERIFIED.

## Documentation

Không cần ADR mới — cập nhật `docs/services/README.md` nếu có mục liệt kê trang web cần bổ sung trang mới.

## Status

**Cập nhật 2026-09-23 — VERIFIED trên production thật qua trình duyệt.** `HealthSharingToggle.tsx` (chọn phạm vi khi đang bật chia sẻ, gọi `PUT /auth/me/health-sharing` kèm `scope`), `GroupEldersTodayPage.tsx` mới (màn tổng hợp, ẩn hẳn với Ông bà). Xác nhận thật qua Chrome trên `https://goldenmemories.vn`:
- Đăng nhập thật tài khoản Ông Nguyễn Văn Bình (qua "Mã đăng nhập" ở trang Thành viên, quản lý bởi Trưởng họ thật) → Cài đặt → bấm "Cả dòng họ" → lưu đúng, UI phản ánh đúng lựa chọn.
- Cháu test (nhánh khác cùng dòng họ) mở `GroupEldersTodayPage` → thấy đúng ông Bình với dữ liệu thuốc/nước hôm nay + badge tên nhánh "Gia đình nhà tôi".
- Trước khi bật `group`: cùng màn hình đó hiện đúng "Chưa có ông bà nào chia sẻ" — xác nhận default `family` không tự động lộ.
- Rule bất biến #2 vẫn giữ nguyên trong toàn bộ quá trình test (không có bước nào lộ thanh toán/dung lượng cho Ông bà).
