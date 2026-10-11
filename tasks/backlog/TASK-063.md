# TASK-063

## Title

W7 — Lịch: bỏ giao diện tuần, tối giản form thêm sự kiện, hiện tên sự kiện trên ô ngày

## Goal

Đơn giản hóa lịch theo feedback: chỉ còn Năm/Tháng (bỏ Tuần), form thêm sự kiện 3 trường, hiện tên sự kiện trực tiếp trên ô ngày lịch.

## Bối cảnh / Lý do

Feedback: *"Bỏ giao diện lịch theo tuần đi."*, *"Phần thêm sự kiện quá rắc rối, quá nhiều thao tác - hãy tối giản lại => Chỉ cần tên sự kiện, lặp lại, nhắc nhở trước"*

Deploy 15c đã thêm giao diện Năm mặc định. W7 hoàn tất 3 hạng mục còn lại.

## Yêu cầu chi tiết

### A. Bỏ tab "Tuần"
- Xoá tab "Tuần" khỏi CalendarPage, chỉ còn **Năm** (mặc định) và **Tháng**
- Xoá code render lịch tuần (WeekView component) nếu không dùng ở nơi khác

### B. Form thêm sự kiện tối giản
- **3 trường mặc định**: Tên sự kiện, Lặp lại (hàng năm/không lặp), Nhắc trước (1 ngày/3 ngày/1 tuần/không)
- Tất cả trường khác (màu, mô tả, địa điểm...) thu gọn vào accordion "Nâng cao" (đóng mặc định)
- Không xoá field — chỉ ẩn vào "Nâng cao"

### C. Hiện tên sự kiện trên ô ngày
- Mỗi ô ngày trong giao diện Tháng: hiện tên sự kiện (truncate nếu dài) thay vì chỉ chấm màu
- Giữ chấm màu cho ngày đặc biệt VN (đã có từ 15c)
- Giao diện Năm: giữ chấm màu (ô quá nhỏ cho text)

## Status

PLANNED · Tuần 7 · Deadline 17/10/2026
