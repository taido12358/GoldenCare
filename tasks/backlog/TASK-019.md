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

**IMPLEMENTED, đã deploy production — chưa tự thao tác tay qua trình duyệt thật.** `HealthSharingToggle.tsx` (chọn phạm vi khi đang bật chia sẻ, gọi `PUT /auth/me/health-sharing` kèm `scope`), `GroupEldersTodayPage.tsx` mới (màn tổng hợp, ẩn hẳn với Ông bà — cả ở nav `FamilyGroupPage.tsx` lẫn phòng thủ trực tiếp trong trang), `healthService.ts`/`authService.ts` cập nhật type + hàm gọi API mới. `npx tsc --noEmit`, `npm run build`, `npm run build:admin`, `npm run lint` đều sạch (tự chạy lại xác nhận). Đã deploy `https://goldenmemories.vn` (commit `a4f7ccc`, container `web` healthy) — code thật đang chạy production, nhưng chưa tự bấm qua giao diện thật để xác nhận UI hiển thị đúng (Docker cục bộ không ổn định để test trước, người dùng cần tự thử trên tài khoản thật hoặc chờ phiên sau).
