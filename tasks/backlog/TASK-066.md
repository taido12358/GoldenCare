# TASK-066

## Title

W8 — Smart suggest tên sự kiện & kỷ niệm (rule-based, không cần LLM)

## Goal

Khi người dùng gõ tên sự kiện hoặc kỷ niệm, gợi ý thông minh từ danh sách ngày đặc biệt VN + lịch sử gia đình — giảm thao tác nhập liệu.

## Bối cảnh / Lý do

Feedback: *"Vì web quá nhiều thao tác hãy làm thế nào ổn nhất"* — W8 tập trung giảm số bước. Smart suggest là một trong những cách hiệu quả nhất.

## Yêu cầu chi tiết

### A. Suggest khi thêm sự kiện lịch
- Khi gõ vào ô "Tên sự kiện": dropdown gợi ý từ:
  1. Danh sách 11 ngày đặc biệt VN (đã có trong codebase từ 15c)
  2. Tên sự kiện gia đình đã tạo trước (fuzzy match)
  3. Các ngày giỗ trong hồ sơ sức khỏe (nếu có)
- Chọn gợi ý → tự điền ngày + lặp lại tương ứng (ví dụ: chọn "Tết Nguyên Đán" → lặp hàng năm)

### B. Suggest khi thêm kỷ niệm
- Sau khi chọn ngày kỷ niệm: gợi ý "Gán vào sự kiện?" nếu có sự kiện lịch trùng ±3 ngày
- Hiện dưới dạng chip nhỏ bên dưới date picker — không bắt buộc, người dùng bỏ qua được

### C. Kỹ thuật (KHÔNG dùng LLM)
- Tất cả tính toán tại server (API endpoint mới `GET /suggestions/events?q=<term>&family_id=<id>`)
- Fuzzy match: so sánh Levenshtein distance hoặc prefix match đơn giản — không cần lib nặng
- Cache gợi ý theo family_id (TTL 60s) để tránh query DB mỗi keystroke

## Kiểm tra

- Gõ "Tết" → gợi ý "Tết Nguyên Đán", "Tết Trung Thu"
- Gõ "Giỗ" → gợi ý sự kiện giỗ trong gia đình (nếu có)
- Gõ chuỗi không khớp gì → dropdown trống (không lỗi)
- Debounce 300ms để không gọi API mỗi phím

## Status

PLANNED · Tuần 8 · Deadline 24/10/2026
