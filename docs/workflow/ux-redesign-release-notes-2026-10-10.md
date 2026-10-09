# Làm lại trải nghiệm web theo hướng "gia đình ấm áp" — ghi chú phát hành (2026-10-10)

Trạng thái: **đã merge vào `master`, CHƯA deploy** (`autodeploy` giữ nguyên). Kế hoạch gốc: 5 giai đoạn, mỗi giai đoạn một nhánh `feat/ux-phaseN-*`.

## Việc đã làm

| GĐ | Nội dung chính |
|---|---|
| 1 | Bỏ chọn vai trò lúc đăng ký (chỉ tên + ảnh đại diện tuỳ chọn + cỡ chữ xem trước); trang **Chào mừng** 4 màn có hoạt hình; đổi "ông bà" → "người thân" (giao diện + thông báo; nói trực tiếp với người lớn tuổi dùng "bác"); đổi ảnh đại diện không cần có gia đình |
| 2 | **Ảnh bìa theo từng người** (ảnh có sẵn / xoay theo ảnh gia đình / chọn hoặc tải ảnh); panel phải luôn là **thẻ người dùng** (ảnh nền = ảnh bìa, ảnh đại diện bấm là đổi); menu gọn 7 mục; Trang chủ rút chữ + widget bấm đi thẳng; tour chỉ vào từng chỗ + "Bắt đầu cùng nhau" (hướng dẫn từng bước, gợi ý ảnh nên đăng) |
| 3 | Lịch **"Quản lý những ngày đặc biệt"**: mặc định xem Năm, bỏ xem Tuần, gõ để nhảy ngày, sự kiện + ngày đặc biệt ngay trên ô lịch, ảnh hiện trên ngày; thêm sự kiện chỉ còn **tên / lặp lại / nhắc trước**; trang **Ảnh** thay mục Kỷ niệm; 11 ngày đặc biệt mới; **cron nhắc trước thật** |
| 4 | **Lời chúc kiểu trò chuyện**: danh sách + khung chat, ô soạn cố định, ảnh / ❤ nhanh / gợi ý, mục "Cả nhà", tự cập nhật (8 giây trong chat), thông báo gộp theo người gửi |
| 5 | **Cây gia đình**: thanh "+ Cha mẹ · Vợ/chồng · Con · Anh chị em" ngay dưới thẻ đang chọn; hộp thêm người chỉ cần tên (họ điền sẵn) + "Thêm & nhập tiếp"; thêm xong **không tải lại cả cây** (giữ chỗ đang xem, nháy sáng thẻ mới); mở cây ở mức chữ dễ đọc (85%); thanh công cụ gọn (Tìm · Tôi · Tuỳ chọn · ?); ngăn kéo có tay nắm trên điện thoại; trang hồ sơ: gom "Sửa quan hệ" gọn, nút ≥ 44 px |

## Thay đổi phía server cần biết trước khi deploy

- **Migration mới (đều chỉ thêm, idempotent):** `048_user_header_theme` (3 cột `users`), `049_event_reminder_log` (bảng mới), `050_greetings_batch` (cột `greetings.batch_id` + 2 index). **Chưa thử trên MySQL thật** — theo quy trình đã dùng: chạy 2 lần trên MySQL 8 tạm trong VPS (bind 127.0.0.1), rồi xoá.
- **Nhắc trước bắt đầu hoạt động thật** (cron 08:05 giờ VN): mọi sự kiện hiện có đều có `remind_days_before` mặc định 3 → người dùng sẽ nhận thông báo "Sắp đến: …" khi còn đúng 3 ngày. Không dồn thông báo cũ (so sánh bằng, không phải ≤). Tắt khẩn cấp: `EVENT_REMINDERS_DISABLED=1` trong `.env` rồi tạo lại api. Người lớn tuổi không nhận.
- `PUT /auth/profile` nhận thêm `header_mode/header_preset/header_photo_url` (ảnh phải là ảnh đã tải lên Golden Memories); `role` giờ tuỳ chọn.
- API mới: `GET /families/:fid/photos`, `GET /families/:fid/memories/by-range`, `GET /families/:fid/conversations`, `POST /families/:fid/greetings/broadcast`, `GET|POST /families/:fid/greetings/family-thread[/read]`, `POST /families/:fid/members/:uid/greetings/read`; `GET /members/:uid/greetings` thêm `before_id/after_id`. Không đổi/xoá API cũ (app di động vẫn chạy).
- Giới hạn 2000 ký tự cho một lời nhắn; `remind_days_before` phải là số nguyên 0–30.

## Chưa làm / cần quyết định

- Chữ "ông bà" còn trong **lời nhắc (prompt) AI** của bản tin tuần / soạn lời chúc và trong thuật ngữ họ hàng của cây gia phả (cố ý giữ: đó là quan hệ thật). Đổi prompt AI cần chạy lại bộ kiểm thử chất lượng (các cờ AI đang tắt trên prod).
- Ảnh bìa mặc định là 4 ảnh SVG vẽ sẵn (`web/public/headers/`); thay bằng ảnh thật chỉ cần thay file cùng tên.
- Thông báo cũ dạng "lời chúc" chưa có `sender_id` sẽ mở danh sách trò chuyện thay vì mở đúng người.
- Trang `/memories` (dòng thời gian cũ) chỉ còn mở được khi có `?person=` (lọc theo người trên cây); mặc định chuyển sang `/photos`.
- Giữ nguyên: gói Free = 1 thành viên; số điện thoại/SMS.

## Cách kiểm thử đã dùng

Server: `npx tsc --noEmit` + `npm test` (480 test, thêm: ngày đặc biệt, nhắc trước, ảnh phẳng/by-range, nhảy ngày, trò chuyện, ảnh bìa). Web: `tsc`, `eslint`, `vite build`. Giao diện: Edge headless (CDP) + API giả, kiểm từng luồng ở 1440 px và 390 px (đăng ký → chào mừng → trang chủ + tour; đổi ảnh bìa; lịch năm/tháng/nhảy ngày/thêm sự kiện; ảnh; chat có cập nhật tự động; cây: chọn → thêm liên tiếp → không nhảy khung nhìn).
