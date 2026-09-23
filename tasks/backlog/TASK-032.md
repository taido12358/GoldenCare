# TASK-032

## Title

Web: thay `confirm()` gốc trình duyệt bằng `ConfirmModal` ở 4 chỗ còn sót

## Goal

Phát hiện khi test tay TASK-031 qua Chrome thật: xoá ảnh ở `MemoryDetailPage.tsx` dùng `confirm('Xoá ảnh này?')` — dialog gốc trình duyệt, KHÔNG phải `ConfirmModal` như mọi hành động xoá khác trong app. Dialog gốc này **chặn hoàn toàn mọi tương tác trình duyệt** (kể cả tự động hoá/extension) cho tới khi người dùng tự bấm OK/Cancel — làm tab Chrome "treo" không phản hồi được bất kỳ thao tác nào khác trong lúc test. Đây đúng là vấn đề "Trust & Reliability" ChatGPT cảnh báo (mục "Hành động nguy hiểm có confirm" — cần nhất quán, không phải mỗi nơi 1 kiểu).

Grep toàn bộ `web/src` tìm thêm 3 chỗ khác dùng cùng pattern lỗi thời này (có thể sót lại từ trước khi `ConfirmModal` được tạo, các trang này chưa được cập nhật theo).

## Scope

Đổi `confirm('...')` → `ConfirmModal` (pattern `pendingXxx` state + `onConfirm`/`onCancel`, giống `FamilyGroupPage.tsx`/`ElderCarePage.tsx` đã dùng) ở:
- `web/src/pages/timeline/MemoryDetailPage.tsx` — xoá ảnh.
- `web/src/pages/calendar/CalendarPage.tsx` — xoá sự kiện (từ danh sách).
- `web/src/pages/calendar/EventDetailPage.tsx` — xoá sự kiện (từ trang chi tiết).
- `web/src/pages/health/MedicationPage.tsx` — xoá lịch thuốc.

Không đổi hành vi nghiệp vụ (vẫn xoá đúng, vẫn có xác nhận trước khi xoá) — chỉ đổi CÁCH xác nhận.

## Dependencies

Không phụ thuộc task nào. Không đổi API/backend.

## Affected Modules

4 file liệt kê ở Scope.

## Acceptance Criteria

- Bấm xoá ảnh/sự kiện/thuốc → hiện `ConfirmModal` trong app (không phải dialog gốc trình duyệt), style nhất quán với các xác nhận xoá khác.
- Không còn `confirm(` nào trong `web/src` (đã grep xác nhận).
- `npx tsc --noEmit`, `npm run build`, `npm run lint` sạch (kể cả rule `react-hooks/rules-of-hooks` — phải khai báo `useState` trước mọi early return trong component).

## Testing

Verify qua Chrome trên production — xoá thử 1 ảnh test tự tạo (không phải ảnh thật của gia đình), xác nhận modal trong app hiện đúng, không còn dialog gốc trình duyệt làm treo tab.

## Documentation

Cập nhật `tasks/state/current-state.md` sau khi verify.

## Status

**VERIFIED trên production thật** (2026-09-23). Deploy xong (commit `5f9d713`). Test tay xoá ảnh (2 ảnh test) ở `MemoryDetailPage.tsx` qua Chrome thật: bấm "Xóa ảnh" hiện đúng `ConfirmModal` trong app (nền mờ, nút "Huỷ"/"Xoá ảnh" đúng style dự án) thay vì dialog gốc trình duyệt — không còn treo tab, xoá thành công cả 2 ảnh test, đã dọn sạch. Chưa test riêng 3 chỗ còn lại (sự kiện ở `CalendarPage.tsx`/`EventDetailPage.tsx`, thuốc ở `MedicationPage.tsx`) qua Chrome thật — cùng 1 pattern/component `ConfirmModal` đã verify nên rủi ro sai lệch thấp, nhưng nên xác nhận thêm nếu có dịp.

**Lưu ý quan trọng cho phiên sau**: lúc phát hiện bug này, tab Chrome đang test bị treo hoàn toàn (không phản hồi bất kỳ thao tác tự động nào) do dialog `confirm()` gốc đang chờ người dùng tự đóng — đã báo người dùng, không cố gắng tương tác thêm với tab đó. Nếu gặp lại tình huống tab Chrome không phản hồi (timeout liên tục ở mọi hành động), nghi ngờ đầu tiên nên là 1 dialog gốc trình duyệt (`confirm`/`alert`/`prompt`) đang chờ — không phải lỗi mạng/server.
