# TASK-020

## Title

Mobile UI (app di động): màn đồng ý chia sẻ sức khỏe (mới) + chọn phạm vi + màn "Ông bà cả họ hôm nay thế nào"

## Goal

Tương đương TASK-019 nhưng cho app di động (`src/`, React Native) — **cộng thêm vá 1 lỗ hổng có sẵn từ trước**: mobile hiện hoàn toàn chưa có màn đồng ý/tắt chia sẻ sức khỏe (web đã có `HealthConsentCard.tsx`/`HealthSharingToggle.tsx` từ ADR-0010 giai đoạn 2). Làm luôn trong task này vì đang code đúng khu vực, tránh nợ kỹ thuật kéo dài.

Kế hoạch tổng: [`family-hierarchy-plan.md`](../../docs/project/family-hierarchy-plan.md). Quyết định kiến trúc: [ADR-0012](../../docs/decisions/ADR-0012-suc-khoe-cross-nhanh.md). Tuân thủ luật UX Ông bà bắt buộc ([`Rule/05-ux-ong-ba.md`](../../Rule/05-ux-ong-ba.md)) — màn đồng ý mới cho vai `elder` phải tối giản, chữ to, không nhiều tầng menu.

## Scope

- **Màn hình mới hoàn toàn**: đồng ý/tắt chia sẻ sức khỏe cơ bản (mobile chưa từng có) — tương đương `HealthConsentCard.tsx` (lần đầu) + `HealthSharingToggle.tsx` (đổi ý sau) bên web, gọi `PUT /v1/auth/me/health-sharing`. Cộng luôn lựa chọn phạm vi (nhánh mình / cả dòng họ) trong cùng màn — không tách 2 lần.
- `src/services/healthService.ts`: thêm `getToday`/gọi `GET /v1/family-groups/:gid/elders/today` (mobile hiện chưa từng dùng `/today` — xác nhận từ research trước khi lập plan).
- Màn tổng hợp "Ông bà cả họ hôm nay thế nào" tương đương web — có thể mở rộng `ElderHomeScreen.tsx`/`GrandchildHomeScreen.tsx` hoặc màn riêng, tùy hợp lý khi code.
- Giữ nguyên rule bất biến: Ông bà không bao giờ thấy thanh toán/dung lượng dù ở màn mới nào.

## Dependencies

**Chặn bởi** TASK-018 (cần API tồn tại). Có thể làm song song TASK-019 (web).

## Affected Modules

`src/screens/` (màn đồng ý mới + màn tổng hợp), `src/services/healthService.ts`, `src/navigation/AppNavigator.tsx` (đăng ký màn mới nếu cần).

## Acceptance Criteria

- Ông/bà (hoặc người quản lý tài khoản ông bà, `is_managed`) đồng ý/tắt chia sẻ được lần đầu, đổi ý được sau — hành vi tương đương web, có trên mobile lần đầu tiên.
- Chọn được phạm vi (nhánh mình / cả dòng họ) cùng lúc.
- Cháu mở màn tổng hợp thấy đúng toàn bộ ông bà trong dòng họ, đúng dữ liệu.
- Ông bà vẫn không thấy thanh toán/dung lượng.
- `npx tsc --noEmit` sạch (root).

## Testing

**Bắt buộc** chạy thử thật trên thiết bị/emulator Android trước khi coi VERIFIED (xem cách đã làm ở TASK-016: tách build/install, dùng release build để giảm RAM nếu máy hạn chế) — không coi VERIFIED chỉ vì type-check sạch.

## Documentation

Không cần ADR mới.

## Status

**IMPLEMENTED — chưa build/test trên thiết bị/emulator thật** (RAM máy không đủ khi code task này — cùng giới hạn đã ghi nhận ở TASK-016). `HealthSharingScreen.tsx` (mới hoàn toàn — mobile chưa từng có màn đồng ý/tắt chia sẻ sức khỏe, thêm cùng lúc lựa chọn phạm vi, UI thích ứng cho Ông bà: chữ to hơn, nút lớn hơn theo `Rule/05-ux-ong-ba.md`), `EldersTodayScreen.tsx` mới (màn tổng hợp, chỉ ở `GRANDCHILD_MENU` không có ở `ELDER_MENU`), `familyGroupService.ts`/`authService.ts`/`useAuthStore.ts` cập nhật type + hàm gọi API mới, đăng ký 2 màn ở `AppNavigator.tsx`. Tự chạy lại xác nhận (không chỉ tin báo cáo): `npx tsc --noEmit` (root) sạch, `npx eslint` trên toàn bộ file đã sửa/tạo — 0 lỗi, chỉ còn cảnh báo có từ trước không liên quan.
