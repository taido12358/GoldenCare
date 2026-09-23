# TASK-030

## Title

Web: thẻ "Kết nối" (lời chúc mới) ở Trang chủ — hoàn thiện E2

## Goal

Theo tư vấn ChatGPT (Giai đoạn E, `docs/project/ui-ux-upgrade-plan.md` mục 11): sau khi xong E1 (Hồ sơ thành viên), bước tiếp theo là hoàn thiện E2 — Trang chủ phải trả lời "hôm nay gia đình có gì đáng quan tâm" đầy đủ hơn, gồm cả tín hiệu **kết nối/tương tác** (lời chúc mới), không chỉ kỷ niệm/sự kiện/nhiệm vụ sức khỏe (đã có từ trước). Đây là mảnh cuối cùng ChatGPT liệt kê trong ví dụ "Home duy nhất" (mục "💬 Kết nối") mà Trang chủ hiện tại chưa có.

## Scope

- `web/src/pages/home/GrandchildHomePage.tsx`: thêm 1 card "Kết nối" hiện lời chúc gần nhất nhận được + số lượng chưa đọc trong 10 lời chúc gần nhất, dẫn thẳng tới `/greetings` khi bấm.
- Tái dùng nguyên `greetingService.getReceivedGreetings` đã có (dùng ở `GreetingsPage.tsx`) — không thêm endpoint backend mới.
- Widget phụ (không chặn phần còn lại của trang nếu lỗi) — cùng cách xử lý với `groupSummary`/`OnThisDayCard` đã có, không phải widget bắt buộc trong `Promise.allSettled` chính.

## Dependencies

Không phụ thuộc task nào. Không đổi API/schema.

## Affected Modules

`web/src/pages/home/GrandchildHomePage.tsx`.

## Acceptance Criteria

- Tài khoản có lời chúc mới nhận được → Trang chủ hiện card "Kết nối" với tên người gửi + nội dung rút gọn + số chưa đọc.
- Tài khoản chưa từng nhận lời chúc nào → card không hiện (không có empty state gây rối, đúng tinh thần các card phụ khác trên trang).
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Verify qua Chrome trên production — cần tài khoản đã nhận ít nhất 1 lời chúc để thấy card (chưa chắc tài khoản test hiện có đủ dữ liệu, xem mục Status).

## Documentation

Cập nhật `tasks/state/current-state.md` sau khi verify.

## Status

**Deploy production thành công** (`master`→`autodeploy`, commit `df3f3ba`, xác nhận qua `autodeploy.log`: "THÀNH CÔNG: đang chạy df3f3ba"). Verify qua Chrome thật: Trang chủ render đúng, không lỗi console, không crash. Tài khoản test hiện có chưa từng nhận lời chúc nào ("Lời chúc qua lại: chưa có" đã thấy lúc verify TASK-027) nên đúng ra card KHÔNG hiện — đúng theo Acceptance Criteria, không phải bug. **Chưa verify được cảnh "có card hiện ra"** vì không có tài khoản test nào đã nhận lời chúc thật (cùng giới hạn như TASK-028 — cần tài khoản/dữ liệu phù hợp hơn cho lượt sau). Logic tái dùng đúng `greetingService.getReceivedGreetings` đã dùng ổn định ở `GreetingsPage.tsx` từ trước nên rủi ro sai lệch thấp.

Đây là mục cuối theo lộ trình ChatGPT đề xuất (Giai đoạn E, E1+E2) — theo đúng khuyến nghị, **tạm dừng phát triển tính năng mới** sau task này, chuyển sang theo dõi hành vi/phản hồi người dùng thật trước khi xây thêm.
