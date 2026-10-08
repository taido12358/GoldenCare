# TASK-028

## Title

Web: hiện "Nhiệm vụ hôm nay" (thuốc Ông/Bà) ở Trang chủ trên mọi độ rộng màn hình

## Goal

Bug thật phát hiện khi rà soát Trang chủ theo góp ý ChatGPT (Giai đoạn E, `docs/project/ui-ux-upgrade-plan.md` mục 11): `RightPanel` (chứa "Nhiệm vụ hôm nay" — nhắc thuốc Ông/Bà chưa uống, "Thành tích hôm nay", "Dung lượng") chỉ hiển thị từ breakpoint `xl` (1280px) trở lên theo `Layout.tsx`/`RightPanel.tsx`. Dưới ngưỡng đó (laptop 13"-14" phổ biến, tablet, mobile) — toàn bộ nội dung panel phải **biến mất hoàn toàn, không có bất kỳ dấu hiệu nào**. "Nhiệm vụ hôm nay" là thông tin quan trọng nhất trên Trang chủ (nhắc Con cháu gọi điện/nhắc Ông bà uống thuốc) nhưng lại tuỳ thuộc độ rộng cửa sổ trình duyệt — đúng kiểu "không ổn định" người dùng phản ánh.

## Scope

- `web/src/pages/home/GrandchildHomePage.tsx`: thêm 1 `Card` mới ngay dưới banner chào/nhắc giọng nói, class `xl:hidden` (chỉ hiện dưới `xl`, tránh trùng lặp với bản đã có trong `RightPanel` ở màn rộng) — tái dùng đúng `pendingTasks`/`elderMember`/`elderUserId` đã có sẵn trong component, không gọi API mới, không đổi logic.
- Không đụng `RightPanel.tsx`/`Layout.tsx` — giữ nguyên hành vi panel ở màn rộng.
- Không làm cho "Thành tích hôm nay"/"Dung lượng" xuất hiện thêm ở màn hẹp (phạm vi đợt này chỉ "Nhiệm vụ" — thông tin có tính hành động/nhắc nhở cao nhất; 2 mục còn lại ít khẩn cấp hơn, có thể làm task riêng sau nếu cần).

## Dependencies

Không phụ thuộc task nào.

## Affected Modules

`web/src/pages/home/GrandchildHomePage.tsx`.

## Acceptance Criteria

- Thu hẹp cửa sổ trình duyệt xuống dưới 1280px với tài khoản có Ông/Bà còn thuốc chưa uống hôm nay → vẫn thấy "Nhiệm vụ hôm nay" ở Trang chủ (không còn biến mất).
- Ở màn rộng (≥1280px) không hiện trùng lặp 2 lần (card mới `xl:hidden`, card cũ trong `RightPanel` chỉ hiện `xl` trở lên — loại trừ nhau đúng).
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Verify qua Chrome trên production sau khi deploy — thu hẹp cửa sổ trình duyệt qua ngưỡng 1280px, xác nhận card xuất hiện/biến mất đúng lúc.

## Documentation

Cập nhật `tasks/state/current-state.md` sau khi verify.

## Status

**Deploy production thành công** (`master`→`autodeploy`, người dùng đồng ý qua câu hỏi xác nhận). Verify qua Chrome thật (thu hẹp cửa sổ còn 1100px, tài khoản Cháu TEST cross-nhánh): trang Trang chủ vẫn render đúng, không lỗi console, không crash — đúng hành vi mong đợi khi `pendingTasks` rỗng (nhánh test này không có Ông/Bà nào, nên card "Nhiệm vụ hôm nay" đúng ra KHÔNG hiện, không phải bug). **Chưa verify được trực tiếp cảnh "có card hiện ra"** vì tài khoản test hiện có không thuộc gia đình nào có Ông/Bà còn thuốc chưa uống hôm nay (nhánh "Gia đình nhà tôi" có 2 ông bà nhưng tài khoản test không phải thành viên nhánh đó — chưa có family switcher, TASK-021). Logic tái dùng y hệt phần đã VERIFIED trước đó trong `RightPanel` cùng file (cùng state, cùng điều kiện `pendingTasks.length > 0`) nên rủi ro sai lệch thấp, nhưng nên xác nhận thêm lần tới khi có tài khoản/gia đình phù hợp.
