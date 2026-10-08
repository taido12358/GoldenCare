# TASK-058

## Title

"Nhiệm vụ hôm nay" ở Trang chủ web: chuyển từ danh sách chỉ-xem thành nhiệm vụ thật, tích được, dùng chung cả gia đình

## Goal

Con cháu mở Trang chủ thấy đúng những việc hôm nay còn phải làm cho ông bà, bấm được để ghi nhận, và cả nhà không nhắc trùng nhau.

## Hiện trạng trước khi sửa (đã đọc code)

- Thẻ chỉ liệt kê **thuốc chưa uống của một ông bà đầu tiên**; ô vuông chỉ là hình trang trí (không bấm/ghi được gì); không có việc nào khác.
- Hai bản sao JSX riêng (thẻ dưới `xl` và panel phải) cùng đọc state cục bộ; nạp một lần khi vào trang, không tự làm mới.

## Đã làm

**Server** — `server/src/services/homeTasks.ts`, `server/src/routes/homeTasks.ts`, migration `046_task_acks.sql`
1. `GET /v1/families/:fid/tasks/today`: nhiệm vụ **tính từ dữ liệu thật** mỗi lần gọi (không lưu danh sách):
   - `medication`: liều hôm nay còn `pending`/`missed` của **mọi** ông bà đang chia sẻ sức khỏe;
   - `checkin`: ông bà báo "Gọi cho tôi"/"mệt" trong 24 giờ qua (so sánh bằng SQL cùng múi giờ lúc ghi, tránh lệch 7 giờ);
   - `todo`: việc cần làm chưa xong (`event_todos`) của sự kiện 14 ngày tới người xem thấy được (sự kiện riêng tư người khác không lộ; ngày lễ và nhánh khác bị loại).
2. `PUT|DELETE /v1/families/:fid/tasks/:key/ack`: dấu "đã nhắc / đã gọi" **dùng chung cả gia đình theo ngày** (bảng `task_acks`); chỉ nhận khoá của nhiệm vụ đang tồn tại (404 nếu ông bà đã tự làm xong), khoá `todo:` bị từ chối, giới hạn 60 lần/phút, dọn dấu cũ > 14 ngày, xoá khi người dùng xoá tài khoản.
3. Ông bà (vai trò gia đình hoặc tài khoản) nhận 403; người ngoài gia đình 403.
4. Không gửi thông báo/email/push nào mới.

**Web** — `useHomeTasks` (hook, một lần gọi API cho cả hai bố cục, tự làm mới 60 giây và khi quay lại tab, tích lạc quan + hoàn tác khi lỗi), `components/TodayTasks.tsx`, `services/homeTaskService.ts`, `GrandchildHomePage.tsx`.
- Ô vuông tích **thật**: thuốc/báo mệt ⇒ "Đã nhắc · <tên>" (người khác thấy ngay khi làm mới, bấm lại để bỏ); việc cần làm ⇒ `PUT /events/:eid/todos/:tid` (hoàn thành thật).
- **Giữ nguyên luật cũ:** con cháu **không** tích "đã uống" hộ ông bà (server vẫn 403 ở `PUT /health/medications/logs/:id`); thuốc tự biến khỏi danh sách khi ông bà tự bấm "đã uống".
- Có trạng thái đang tải, lỗi + nút thử lại, rỗng (giải thích việc sẽ hiện ở đâu); tiêu đề dài tự xuống dòng thay vì cắt; màu đỏ chỉ cho việc sức khỏe ông bà.

## Kiểm tra

- `tsc` server + web sạch; web `build` + `eslint` sạch; **444/444 test** (10 test mới `tests/homeTasks.test.ts`: quyền, ông bà tắt chia sẻ, lọc sự kiện, sắp xếp, ack/unack, khoá sai, 404).
- MySQL 8 thật (container tạm, 127.0.0.1): migration 046 chạy 2 lần sạch; API trả đúng cho 4 vai trò; Edge headless: hiển thị đủ loại nhiệm vụ trên desktop 1440 và điện thoại 390; tích "đã nhắc" ⇒ lưu thật, người khác thấy "Đã nhắc · <tên>"; bỏ tích; tích việc cần làm ⇒ `is_done` thật; ông bà vào `/home` bị chuyển `/elder-home`. Rig đã dọn.
- Test thủ công theo vai trò: `docs/workflow/test-flows-by-role.md` HOME-09…HOME-16.

## Chưa làm / ghi chú

- Chỉ **một** gia đình đang chọn (chưa có family switcher — TASK-021).
- Việc cần làm của sự kiện **lặp lại** hiện theo lần xảy ra gần nhất trong 14 ngày; todo gắn vào sự kiện (không theo từng lần lặp).
- Chưa gợi ý "gửi lời chúc" cho sinh nhật sắp tới (có thể thêm sau).
- Cần deploy (có migration 046) — **chờ chủ dự án cho phép**.

## Status

IMPLEMENTED + verified trên MySQL thật và trình duyệt (2026-10-08, nhánh `feat/home-tasks-real`). **Chưa deploy.**
