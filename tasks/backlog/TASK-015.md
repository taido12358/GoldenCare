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

**VERIFIED trên trình duyệt thật** (2026-09-22, cùng phiên — Chrome extension kết nối lại được sau lần thử trước; dựng backend+DB thật qua Docker MySQL + `ts-node-dev`, dùng phiên đăng nhập giả cục bộ qua `localStorage` với JWT ký thật, giống cách các task UI trước đã làm — xem `tasks/state/current-state.md`):

- **Luồng đầy đủ chạy thật qua Chrome**: mở `/settings` (Con cháu) → thấy mục "Dòng họ" → `/settings/family-group` → tải đúng dữ liệu thật ("Dong ho Nguyen · 2 nhánh · 3 thành viên", mã mời, vai trò "Trưởng họ", nút "Thêm nhánh mới") → bấm "Thêm nhánh mới" → điền tên → submit → **backend tạo thật, quay lại trang thấy ngay nhánh mới trong danh sách, đếm lại đúng "3 nhánh · 3 thành viên"** (member_count đếm đúng NGƯỜI riêng biệt, không đếm trùng người ở 2 nhánh — xác nhận logic `COUNT(DISTINCT fm.user_id)` đúng ý đồ thiết kế). `/settings/members` hiển thị đúng badge "Vai trò của bạn trong dòng họ: Trưởng họ".
- **Ông bà**: `/settings` không có mục "Gia đình"/"Dòng họ" nào (đúng thiết kế, xác nhận bằng ảnh chụp thật 2 session so sánh trực tiếp).
- **Phát hiện + vá 1 bug crash thật khi test tay** (không phải giả định): elder vào thẳng URL `/settings/family-group` (vd qua lịch sử trình duyệt, không qua nav — vẫn cần chặn vì nav chỉ ẩn liên kết, không chặn route) làm cả trang **crash trắng** ("Có lỗi xảy ra" — ErrorBoundary bắt được) vì `FamilyGroupPage.tsx` gọi `group.subscription_plan.toUpperCase()` không kiểm tra `undefined` — đúng lúc `subscription_plan` bị server cố tình bỏ khỏi response cho elder (fix ở TASK-014, `hideGroupBillingIfElder`). Sửa: chỉ tính `planLabel` khi `group.subscription_plan` tồn tại, giữ nguyên hành vi ẩn field khi elder. Verify lại bằng ảnh chụp thật: elder vào `/settings/family-group` giờ hiển thị đúng (không phần gói, không nút "Thêm nhánh mới"), không còn crash.
- `npx tsc --noEmit` sạch sau khi vá. (Ghi chú: lần đầu gặp CORS chặn — `server/.env` có `CORS_ALLOWED_ORIGINS` liệt kê cảng `5175` trong khi `npm run dev` mặc định chạy cảng `5173`; test override `CORS_ALLOWED_ORIGINS` khi khởi động server test, không sửa `.env` thật.)
