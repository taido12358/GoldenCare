# TASK-027

## Title

Web: Trang Hồ sơ thành viên (E1 — điểm giao giữa Sức khỏe/Lời chúc/Kỷ niệm cho 1 người)

## Goal

Theo `docs/project/ui-ux-upgrade-plan.md` mục 11 "Giai đoạn E" (tư vấn ChatGPT/Gemini về hướng nâng cấp tổng thể sau phản hồi người dùng "chức năng rời rạc, không ổn định"): thêm 1 trang tổng hợp cho ĐÚNG 1 thành viên — thay vì Sức khỏe/Lời chúc/Kỷ niệm mỗi thứ nằm 1 nơi không liên kết với nhau, đây là "dây nối" giữa các tính năng theo từng người, đúng khuyến nghị quan trọng nhất từ ChatGPT ("Hồ sơ 1 thành viên = điểm giao của mọi tính năng").

## Scope

- Trang mới `web/src/pages/family/MemberProfilePage.tsx`, route `/family-group/members/:userId` (`web/src/App.tsx`).
- Tái dùng 100% API đã có, không phình backend trừ 2 chỗ nhỏ thật sự thiếu:
  - Backend: `GET /v1/families/:fid/members/:uid/greetings` mới (`server/src/routes/greeting.ts`) — lời chúc 2 chiều giữa người xem và 1 thành viên khác (API cũ `/greetings/received`/`/sent` chỉ lọc theo chính người gọi, không lọc theo 1 người khác cụ thể).
  - Backend: thêm query param `uploaded_by` cho `GET /v1/families/:fid/memories` (`server/src/routes/memory.ts`) — lọc kỷ niệm do 1 người cụ thể đăng.
  - Tái dùng nguyên vẹn `GET /families/:fid/members/:uid/today` (health, đã có sẵn từ `today.ts`/`ElderCarePage.tsx`) cho phần sức khỏe — không viết lại logic quyền `share_health`.
  - Tái dùng `GET /families/:fid/members` (đã có) để lấy thông tin cơ bản 1 thành viên — không thêm endpoint "get 1 member" riêng.
- `FamilyGroupPage.tsx`: mỗi thẻ thành viên giờ bấm được, dẫn thẳng vào hồ sơ (đúng khuyến nghị ChatGPT "mỗi card dẫn thẳng vào hành động").
- `SendGreetingPage.tsx`: đọc query param `?to=<uid>` để chọn sẵn người nhận khi đến từ nút "Gửi lời chúc" ở hồ sơ — không phá luồng chọn tay nhiều người cũ.

## Dependencies

Không phụ thuộc task nào khác. Không có migration mới (tái dùng schema đã có: `greetings.sender_id/receiver_id`, `memories.created_by`).

## Affected Modules

`web/src/pages/family/`, `web/src/pages/greetings/SendGreetingPage.tsx`, `web/src/services/{greetingService,memoryService}.ts`, `web/src/App.tsx`, `server/src/routes/{greeting,memory}.ts`.

## Acceptance Criteria

- Vào hồ sơ 1 thành viên cùng nhánh từ `/family-group` → thấy đủ: thông tin cơ bản, sức khỏe hôm nay (hoặc thông báo đã tắt chia sẻ), lời chúc qua lại, kỷ niệm đã đăng.
- Không mở rộng quyền xem cross-nhánh (giữ đúng giới hạn ADR-0014) — chỉ xem được thành viên CÙNG nhánh.
- Ông bà xem hồ sơ chính mình vẫn không thấy phần thanh toán/dung lượng (không đụng tới, trang này vốn không hiển thị 2 thứ đó).
- `npx tsc --noEmit` (root + server + web), `npm run build` (web), `npm run lint` (web) sạch.

## Testing

Môi trường dev cục bộ (Docker MySQL + server local) không ổn định trong phiên này (lỗi 503 không rõ nguyên nhân khi gọi `/auth/email/request`, nghi ngờ hạ tầng SMTP cục bộ — chưa kịp điều tra sâu do ưu tiên thời gian) — **chưa verify được qua trình duyệt cục bộ**. Theo đúng tiền lệ đã có của dự án khi local không lên được (xem log session sức khỏe cross-nhánh 2026-09-22), sẽ verify trực tiếp qua Chrome trên production sau khi deploy.

## Documentation

Cập nhật `tasks/state/current-state.md` sau khi deploy + verify.

## Status

**IMPLEMENTED** — `tsc`/`build`/`lint` sạch. Chưa test với dữ liệu thật/trình duyệt (xem mục Testing). Chờ deploy + verify production.
