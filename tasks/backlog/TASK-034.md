# TASK-034

## Title

Web: thẻ "Dòng họ" ở Trang chủ âm thầm biến mất với cache `currentFamily` cũ

## Goal

Phát hiện khi rà soát tiếp theo TASK-033 (cùng lớp bug): comment ở `GrandchildHomePage.tsx` khai "tự kiểm tra vì cache cũ có thể thiếu field, cùng lý do đã vá ở FamilyGroupPage.tsx" nhưng **code không hề có phần tự làm mới đó** — code tự mâu thuẫn với chú thích của chính nó. Tài khoản có cache `currentFamily` từ trước ADR-0011 (thiếu `family_group_id`) sẽ thấy thẻ "Dòng họ" biến mất khỏi Trang chủ hoàn toàn im lặng — không lỗi, không thông báo, chỉ đơn giản không có. Đây đúng kiểu "rời rạc" người dùng phản ánh mà không có dấu vết gì để biết vì sao.

## Scope

- `web/src/pages/home/GrandchildHomePage.tsx`: thêm đúng phần tự làm mới cache đã hứa trong comment cũ — cùng pattern `familyService.getDetail` + `setCurrentFamily` đã dùng ở `FamilyGroupPage.tsx`/`GroupEldersTodayPage.tsx`/`CreateFamilyBranchPage.tsx` (TASK-033).

## Dependencies

Tiếp nối TASK-033 (cùng lớp bug, cùng cách fix).

## Affected Modules

`web/src/pages/home/GrandchildHomePage.tsx`.

## Acceptance Criteria

- Tài khoản có cache cũ thiếu `family_group_id` → thẻ "Dòng họ" tự làm mới và hiện đúng ở Trang chủ, không còn âm thầm biến mất.
- Tài khoản có cache mới (đã có `family_group_id`) không đổi hành vi.
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch.

## Testing

Cùng giới hạn như TASK-033 — chưa test được qua Chrome thật (không có tài khoản cache cũ). Cùng pattern đã verify ở 2 chỗ khác nên rủi ro thấp.

## Documentation

Cập nhật `tasks/state/current-state.md`.

## Status

**Deploy production thành công** (commit `5a1d156`, xác nhận qua `autodeploy.log`: "THÀNH CÔNG: đang chạy 5a1d156"). Chưa verify qua Chrome thật (cùng giới hạn TASK-033 — cần tài khoản cache cũ).
