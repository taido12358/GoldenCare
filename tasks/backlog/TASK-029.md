# TASK-029

## Title

Web: sửa nhãn "Liều kế tiếp" hiện sai "Đã uống đủ" khi thật ra có liều bị bỏ lỡ

## Goal

Bug thật phát hiện lúc verify TASK-027 (xem mục Status của [TASK-027](TASK-027.md)): `Stat` "Liều kế tiếp" ở 3 trang chỉ kiểm tra `meds.next` (liều đang chờ) — khi không còn liều nào đang chờ (ví dụ 1 liều duy nhất trong ngày đã bị đánh dấu "bỏ lỡ" thay vì "đã uống"), nhãn hiện nhầm "Đã uống đủ" dù thực tế có liều bị bỏ lỡ chưa xử lý. Số liệu chính ("Thuốc hôm nay: 0/1 · bỏ lỡ 1") vẫn đúng — chỉ dòng phụ "Liều kế tiếp" gây hiểu nhầm.

## Scope

Sửa cùng 1 biểu thức ở cả 3 nơi dùng chung logic `TodayData.medications` (không có helper dùng chung sẵn — theo đúng mức độ trùng lặp nhỏ đã có trong 3 file này từ trước):
- `web/src/pages/family/ElderCarePage.tsx`
- `web/src/pages/family/GroupEldersTodayPage.tsx`
- `web/src/pages/family/MemberProfilePage.tsx`

Đổi: `meds.next ? ... : (meds.total > 0 ? 'Đã uống đủ' : '—')` → thêm nhánh `meds.missed > 0 ? 'Có liều bị bỏ lỡ' : ...` ở giữa; `warn` cũng bật khi rơi vào nhánh này.

## Dependencies

Không phụ thuộc task nào. Không đổi API/schema.

## Affected Modules

3 file liệt kê ở Scope.

## Acceptance Criteria

- 1 liều duy nhất trong ngày ở trạng thái "missed" (không còn liều "pending" nào) → "Liều kế tiếp" hiện "Có liều bị bỏ lỡ" (đỏ/`warn`), không còn hiện "Đã uống đủ".
- Trường hợp thật sự đã uống hết (không có missed) → vẫn hiện "Đã uống đủ" như cũ, không đổi hành vi đúng đã có.
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Verify qua Chrome trên production — cần 1 tài khoản/gia đình có Ông/Bà với đúng 1 liều thuốc hôm nay ở trạng thái "missed" để thấy nhãn mới (chưa có sẵn trong dữ liệu test hiện có — xem mục Status).

## Documentation

Không cần cập nhật tài liệu khác ngoài chính task này + `current-state.md`.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong (`master`→`autodeploy`, commit `112e408`, xác nhận qua `autodeploy.log` trên VPS: "THÀNH CÔNG: đang chạy 112e408"). Verify qua Chrome thật ở đúng hồ sơ Nguyễn Thanh Nga (1 liều "missed" hôm nay) — "Liều kế tiếp" đổi đúng từ "Đã uống đủ" (sai) sang **"Có liều bị bỏ lỡ"** (đúng). Lưu ý kỹ thuật: lần đầu kiểm tra sau deploy vẫn thấy bản cũ dù đã hard-reload (`Ctrl+Shift+R`) — hoá ra do tab Chrome cũ giữ cache riêng của extension, không phải do deploy chưa xong (đã xác nhận qua SSH log + `curl` kiểm tra hash bundle JS khớp bản mới); mở tab mới hoàn toàn mới thấy đúng bản mới. Ghi lại cho phiên sau: khi verify không thấy thay đổi dù deploy log đã "THÀNH CÔNG", thử tab mới thay vì nghi ngờ deploy sai.
