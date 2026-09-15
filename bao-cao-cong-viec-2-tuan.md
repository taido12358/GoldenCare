# Báo cáo công việc — 2 tuần (03/09 – 13/09/2026)

Tổng hợp từ lịch sử commit Git của dự án GoldenCare (tác giả: `taido12358`).
Tổng cộng **160 commit** trong khoảng 03/09–13/09/2026 (không có commit trong các ngày 07–10/09 và 14–15/09).

## 3. Kế hoạch công việc & phân công trách nhiệm

| STT | Nhiệm vụ | Người phụ trách | Ngày hoàn thành | Ghi chú |
|---|---|---|---|---|
| 1 | Lập kế hoạch nâng cấp UI/UX + liệt kê chức năng còn thiếu | Taido | 03/09/2026 | Đã hoàn thành |
| 2 | Thêm Toast/Snackbar thay Alert, token chuyển động (app), token dark mode (web), tính năng "Ngày này năm xưa" | Taido | 03/09/2026 | Đã hoàn thành |
| 3 | Trung tâm thông báo, nâng cấp Photo Viewer (pinch-zoom/swipe/double-tap), Tìm kiếm toàn cục | Taido | 04/09/2026 | Đã hoàn thành |
| 4 | Bình luận + thả tim trên kỷ niệm, xuất lịch .ics, Onboarding tour, Insight gắn kết gia đình, "Năm nhìn lại" | Taido | 04/09/2026 | Đã hoàn thành |
| 5 | Vá 2 lỗi bảo mật backend (IDOR, JWT fallback) + sửa ảnh giả ở lời chúc | Taido | 05/09/2026 | Đã hoàn thành |
| 6 | Viết ADR-0005 hợp nhất màu 2 frontend + đồng bộ tài liệu | Taido | 05/09/2026 | Đã hoàn thành |
| 7 | Dọn code (logger wrapper, hardcode màu/rgba, token hoá gradient), viết test, viết OpenAPI spec | Taido | 05/09/2026 | Đã hoàn thành |
| 8 | Chặn upload vượt quota, đồng bộ giá/dung lượng gói web-server, sửa lỗi xoá ảnh web | Taido | 05/09/2026 | Đã hoàn thành |
| 9 | Rà soát bảo mật + sửa lỗi toàn hệ thống (~40 lỗi): IDOR, XSS upload SVG, race condition (quota/OTP/widget), chặn admin duy nhất tự xoá, validate dữ liệu (sức khoẻ/âm lịch/thuốc), chặn file size âm, rate limit, khoá tài khoản, CORS production... | Taido | 06/09/2026 | Đã hoàn thành |
| 10 | Thông điệp lỗi thân thiện tiếng Việt cho toàn bộ 21 màn hình, tự động downgrade gói hết hạn | Taido | 06/09/2026 | Đã hoàn thành |
| 11 | Redesign giao diện web theo Figma + chuẩn hoá bộ icon toàn app | Taido | 11/09/2026 | Đã hoàn thành |
| 12 | Sửa lệch ngày 0h-7h giờ VN (web + app), animate progress ring/count-up trang Quản trị, page transition (framer-motion), dark mode Con cháu (web) | Taido | 11/09/2026 | Đã hoàn thành |
| 13 | Sửa 7 lỗi mở rộng: dung lượng gia đình, StepCounter, widget khi đăng xuất, parallax vuốt đóng, Ông bà lộ thông tin thanh toán (rule bất biến #2), rollback sự kiện, thẻ sự kiện không bấm được | Taido | 11/09/2026 | Đã hoàn thành |
| 14 | Nâng cấp giao diện 14/14 màn hình app theo Figma (Trang chủ, đăng nhập/OTP, hồ sơ, thanh toán, chi tiết kỷ niệm, chính sách bảo mật...) | Taido | 12/09/2026 | Đã hoàn thành |
| 15 | Đồng bộ thương hiệu Golden Memories, đổi icon emoji → Ionicons cam thương hiệu, redesign Cài đặt | Taido | 12/09/2026 | Đã hoàn thành |
| 16 | Sửa lỗi luồng "Thiết lập cho Ông Bà", nút quay lại 8 màn SettingsStack, nhấp nháy "0đ" màn thanh toán | Taido | 12/09/2026 | Đã hoàn thành |
| 17 | Đổi trang Kỷ niệm sang lưới ảnh kiểu app Ảnh điện thoại | Taido | 12/09/2026 | Đã hoàn thành |
| 18 | Đổi toàn bộ FlatList → FlashList (@shopify/flash-list v2) cho app di động | Taido | 13/09/2026 | Đã hoàn thành |
| 19 | Tối ưu hiệu ứng động web + sửa animation chạy JS thread, thêm trợ năng giảm chuyển động (mobile) | Taido | 13/09/2026 | Đã hoàn thành |
| 20 | Giới hạn phạm vi root eslint + gitignore state file seed fake users | Taido | 13/09/2026 | Đã hoàn thành |

## Ghi chú

- Ngày 06/09 là một đợt review bảo mật + fix lỗi lớn (~40 commit riêng lẻ), đã gộp thành 2 dòng cho gọn. Có thể tách chi tiết từng lỗi nếu cần báo cáo sâu hơn.
- Không tìm thấy log ghi nhận công việc "Thiết kế giao diện" (Figma) hay "Kế hoạch truyền thông" như mẫu tham khảo — các phần này có thể do thành viên khác phụ trách và nằm ngoài repo code (Figma/tài liệu ngoài Git).
- Nguồn dữ liệu: `git log --since="2026-09-01" --no-merges` trong `F:\EXE\__Project__\GoldenCare`.
