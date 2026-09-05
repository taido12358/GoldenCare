# TASK-009

## Title

Xuất lịch ra `.ics` (web) — Giai đoạn C, mục 9 của kế hoạch nâng cấp UI/UX

## Goal

Con cháu bận rộn nhận nhắc giỗ/lễ ở app lịch quen thuộc (Google/Outlook/Apple Calendar) mà không phụ thuộc mở Golden Memories, theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P1) và mục 6 Giai đoạn C, mục 9.

## Scope

- **Backend**:
  - `server/src/utils/ics.ts` — sinh nội dung `.ics` chuẩn RFC 5545 (bọc dòng 75 octet, escape ký tự đặc biệt) từ danh sách occurrence **đã khai triển sẵn** (mỗi lần xảy ra = 1 `VEVENT` ngày cụ thể, `DTSTART`/`DTEND` dạng `VALUE=DATE` cả ngày). **Cố tình KHÔNG** cố ánh xạ engine lặp lại tự viết (đặc biệt `lunar_yearly` — Âm lịch không có `RRULE` chuẩn tương đương) sang `RRULE` — khai triển sẵn ra ngày cụ thể luôn đúng và đơn giản hơn nhiều, đúng gợi ý "chỉ cần sinh file `.ics` từ occurrence đã khai triển sẵn" trong kế hoạch.
  - `server/src/routes/calendar.ts` — 2 route mới, tái dùng `getOccurrences()` đã có sẵn (đã lọc riêng tư đúng luật hiện có):
    - `GET /:fid/events/:eid/ics` — xuất 1 sự kiện (hoạt động cả với ngày lễ tự động, vì `getOccurrences()` gộp cả `holidaysInRange()` với id dạng `holiday:<year>:<key>`).
    - `GET /:fid/calendar.ics` — xuất toàn bộ sự kiện sắp tới (cửa sổ 2 năm, khớp cửa sổ "xa" đã dùng ở `UpcomingEvents`) trong 1 file.
- **Web**: `calendarService.exportEventIcs()`/`exportCalendarIcs()` (dùng `responseType: 'blob'` — nội dung không phải JSON), `web/src/utils/downloadBlob.ts` (tiện ích tải blob về máy qua thẻ `<a download>` tạm, không thêm dependency, dùng lại được cho các file tải về khác sau này). Nút "📆 Thêm vào lịch (.ics)" ở `EventDetailPage.tsx` (cả sự kiện thường lẫn ngày lễ tự động), nút "📆 Xuất lịch (.ics)" ở `UpcomingEventsPage.tsx`.

## Chưa làm (để lại cho lượt sau)

- **App di động**: chưa làm. Tải `.ics` cần gọi API có xác thực (Bearer token, axios) rồi lưu file cục bộ/mở bằng app lịch — app hiện **không có** thư viện file system hay share sheet (`react-native-fs`, `react-native-share` đều chưa cài). Web dùng được `Blob` + `<a download>` thuần trình duyệt (không cần dependency); app thì không có tương đương. Cần thêm dependency mới → phải đánh giá kỹ trước khi thêm, đúng nguyên tắc "không thêm dependency tuỳ tiện" của kế hoạch UI/UX.
- **Feed đăng ký (`webcal://`, tự làm mới)**: chưa làm. Khác với export tải về (nhập 1 lần), feed đăng ký cần 1 URL không yêu cầu Bearer token (Google Calendar tự fetch định kỳ, không gửi header xác thực) — nghĩa là phải thêm token công khai riêng cho gia đình (vd cột `families.ics_token`), một **quyết định thay đổi bề mặt bảo mật** (URL lộ ra là ai cũng xem được toàn bộ lịch gia đình dù token có khó đoán) nên cần xác nhận rõ ràng trước khi làm, không tự quyết định ngầm.

## Dependencies

Không thêm dependency mới (phần web đã làm). Phần app (nếu làm) sẽ cần dependency mới — xem mục "Chưa làm".

## Affected Modules

`server/` (route mới + util mới), `web/` (web app). Không đụng `src/` (app di động) trong lượt này.

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/` và `web/`.
- `npm run build` (web) chạy sạch.
- File `.ics` tải về mở được bằng Google Calendar/Outlook/Apple Calendar (import thủ công) mà không báo lỗi định dạng.
- Sự kiện riêng tư (`is_private=1`) của người khác → không xuất hiện trong file xuất toàn bộ lịch (khớp luật đã có ở `GET /:fid/events`).
- Ngày lễ tự động (`holiday:...`) xuất được qua `GET /:fid/events/:eid/ics` như sự kiện thường.

## Testing

Đã chạy: `tsc --noEmit` sạch cả `server/` và `web/`, `npm run build` (web) thành công. **Chưa** mở thử file `.ics` tải về bằng ứng dụng lịch thật (Google/Outlook/Apple Calendar) để xác nhận định dạng đúng chuẩn — đây là bước verify quan trọng nhất, chỉ đọc code không đảm bảo file hợp lệ 100% theo RFC 5545 dù đã cố tuân thủ (escape, bọc dòng, `DTEND` exclusive).

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P1 mục 5 + Giai đoạn C mục 9 → IMPLEMENTED một phần) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED một phần (chỉ web) — code đã viết, type-check/build sạch. Chưa VERIFIED (chưa mở thử file `.ics` bằng ứng dụng lịch thật). App di động và feed đăng ký webcal CHƯA làm — xem mục "Chưa làm".
