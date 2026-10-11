# Function List & Roadmap Tuần 7–10 — Golden Memories

> **Lập bởi:** Đỗ Tiến Tài · **Ngày:** 2026-10-11  
> **Nguồn:** Feedback người dùng thực tế + trạng thái production tại commit `869e46d`  
> **Quy ước:** ✅ Đã LIVE · 🔄 Trong W7 · 🧪 W8 · 🎨 W9 · 🚀 W10

---

## 0. Tóm tắt điều hành

| Tuần | Trọng tâm | Deliverable chính |
|---|---|---|
| **W7** (12–19/10) | Hoàn thiện UX từ feedback — ngôn ngữ, sidebar, lịch, tích hợp kỷ niệm | 7 tính năng mới/sửa trên production |
| **W8** (20–27/10) | AI-assist giảm thao tác + quick-actions | Smart form, batch upload, 1-tap actions |
| **W9** (28/10–4/11) | Animation & micro-interaction thân thiện | Page transitions, empty states, success animations |
| **W10** (5–12/11) | Performance, testing thật, demo-ready | Lighthouse 90+, 100 users, pitch deck |

---

## 1. Tuần 7 — Hoàn thiện UX dựa trên feedback (12–19/10/2026)

### Bối cảnh
Deploy lớn ngày 2026-10-10 (`4e88f3e`) đã xong: trang Chào mừng, header ảnh theo người dùng, lịch Năm mặc định, lời chúc kiểu chat, cây gia đình cải tiến. **W7 tiếp tục các hạng mục còn lại chưa được triển khai.**

### 1.1 Softening ngôn ngữ — bỏ "ông bà", "GD" (TASK-060)
**Vấn đề (feedback):** *"Bỏ những chữ ông bà vì quá cứng - thay bằng những từ ấm áp hơn"*, *"Thay những chữ GD thành gia đình"*

| Thay thế | Cũ | Mới |
|---|---|---|
| Vai trò hiển thị | "Ông bà", "Con cháu" | "Người thân", "Thành viên" |
| Button | "Thêm kỷ niệm", "Thêm ảnh ông bà" | "Kỷ niệm", "Ảnh gia đình" |
| Notification | "Ông bà chưa uống thuốc" | "[Tên người] chưa uống thuốc" |
| Abbreviation | "GD" | "Gia đình" |
| Placeholder | "Kể về ông bà..." | "Kể về người thân..." |

**Deadline:** 14/10/2026 · **File ảnh hưởng:** ~30 file TSX web, strings constants

### 1.2 Sidebar phải — ảnh background + info người dùng + thay ảnh đại diện (TASK-061)
**Vấn đề (feedback):** *"Thanh taskbar bên phải cần ảnh background. Và thanh taskbar bên phải mặc định là thông tin người dùng. Và cần tiện dụng hơn để thay ảnh đại diện"*

- Thêm ảnh nền gradient/mờ phía sau sidebar phải
- Mặc định mở sidebar = thẻ Profile (avatar, tên, vai trò, gia đình)
- Nút thay ảnh đại diện ngay trên đầu sidebar (1 tap mở picker)
- Section "Cài đặt nhanh" trong sidebar: chế độ hiển thị, thông báo

**Deadline:** 15/10/2026

### 1.3 Header các trang — nút chọn ảnh nền (TASK-062)
**Vấn đề (feedback):** *"Header của các trang sẽ thay ảnh của user - sẽ có nút ở trang chủ có lựa chọn thay đổi ảnh của các header các trang thay đổi theo ảnh kỉ niệm / và lựa chọn ảnh mặc định của web"*

- Trang chủ: nút ⚙ nhỏ ở góc header → modal chọn ảnh bìa
- 3 nguồn ảnh: ảnh kỷ niệm trong gia đình / ảnh mặc định của web / upload ảnh mới
- Lưu preference `header_theme` vào DB (đã có migration `048_user_header_theme`)

**Deadline:** 16/10/2026

### 1.4 Lịch — bỏ giao diện tuần, tối giản thêm sự kiện (TASK-063)
**Vấn đề (feedback):** *"Bỏ giao diện lịch theo tuần đi."*, *"Phần thêm sự kiện quá rắc rối, quá nhiều thao tác - hãy tối giản lại => Chỉ cần tên sự kiện, lặp lại, nhắc nhở trước (Còn lại bỏ hết)"*

- Xoá tab "Tuần" khỏi CalendarPage — chỉ còn Năm / Tháng
- Form thêm sự kiện mới: **3 trường bắt buộc** (tên, lặp lại, nhắc trước), ẩn tất cả trường còn lại vào "Nâng cao"
- Trên ô ngày lịch: hiện tên sự kiện trực tiếp (hiện chỉ có chấm màu)
- Các ngày đặc biệt VN đã có 11 mục từ 15c — không cần thêm

**Deadline:** 17/10/2026

### 1.5 Tích hợp kỷ niệm vào lịch — bỏ trang Timeline riêng (TASK-064)
**Vấn đề (feedback):** *"Phần kỷ niệm: Bỏ hẳn - tích hợp chung vào phần lịch sẽ hiện trên lịch luôn. Thay bằng những danh sách ảnh từ phần lịch"*

- Kỷ niệm gắn với ngày sự kiện → hiện trên lịch dưới dạng ảnh thumbnail
- Trang `/timeline` → redirect sang `/calendar?view=memories`
- Điều hướng chính: xoá "Kỷ niệm", thêm tab "Ảnh" (danh sách ảnh từ các sự kiện)
- Trang `/photos` mới: gallery grid, lọc theo tháng/sự kiện

**Deadline:** 18/10/2026

### 1.6 Onboarding guide sau đăng nhập (TASK-065)
**Vấn đề (feedback):** *"Sau khi đến trang chủ phải có hướng dẫn làm gì, đăng ảnh gì. Phải có hướng dẫn tận tình"*

- Tooltip tour 4 bước khi user đăng nhập lần đầu vào trang chủ (dùng lại cơ chế TASK-010)
- Bước 1: "Đây là trang chủ gia đình — nơi xem tất cả" (highlight Nhiệm vụ hôm nay)
- Bước 2: "Thêm người thân vào gia đình" (highlight sidebar)
- Bước 3: "Ghi lại kỷ niệm đầu tiên" (highlight nút Kỷ niệm)
- Bước 4: "Đặt nhắc nhở cho những ngày đặc biệt" (highlight Lịch)
- Flag `onboarding_done` lưu localStorage; bỏ qua được

**Deadline:** 19/10/2026

---

## 2. Tuần 8 — AI-assist giảm thao tác (20–27/10/2026)

### Bối cảnh
Feedback: *"Vì web quá nhiều thao tác hãy làm thế nào ổn nhất"* — W8 tập trung vào AI gợi ý thông minh và quick-actions giảm số bước.

### 2.1 Smart suggest tên sự kiện & kỷ niệm (TASK-066)
- Khi gõ tên sự kiện: gợi ý từ danh sách ngày đặc biệt + lịch sử sự kiện gia đình
- Khi thêm kỷ niệm: nhận diện ngày lịch gần nhất → gợi ý gán vào sự kiện
- Rule-based (không dùng LLM): tìm kiếm fuzzy + matching với dữ liệu gia đình
- **Không phụ thuộc AI cloud** — tất cả tính toán tại server, không gọi OpenRouter

### 2.2 Batch photo upload + auto-group (TASK-067)
- Chọn nhiều ảnh cùng lúc (hiện chỉ upload từng ảnh)
- Gom ảnh cùng ngày vào 1 kỷ niệm tự động (gợi ý, người dùng xác nhận)
- Progress bar hiển thị tiến độ upload batch

### 2.3 Quick-add từ trang chủ (không cần task riêng — nhỏ)
- FAB (Floating Action Button) ở trang chủ: nhấn 1 lần → bottom sheet chọn: Thêm kỷ niệm / Thêm sự kiện / Ghi chú sức khỏe
- Thay thế việc phải vào từng trang riêng

### 2.4 Smart medication summary
- Tổng hợp sức khỏe người thân: "Hôm nay [Tên] đã uống 2/3 loại thuốc"
- Rule-based từ `medication_logs`, hiển thị ở widget trang chủ
- Không gọi AI — dùng dữ liệu thật từ DB

---

## 3. Tuần 9 — Animation & giao diện thân thiện hơn (28/10–4/11/2026)

### 3.1 Page transitions
- Slide-in khi mở detail (kỷ niệm, sự kiện, profile)
- Fade khi chuyển tab điều hướng chính
- Dùng Framer Motion (đã có trong deps) — không thêm lib mới

### 3.2 Micro-interactions
- Heart animation khi thả tim kỷ niệm (scale + float)
- Button press feedback (scale 0.96 → 1.0)
- Confetti nhỏ khi tạo kỷ niệm đầu tiên của gia đình

### 3.3 Empty states có hình ảnh
- Trang Kỷ niệm/Ảnh trống: illustration + CTA "Thêm kỷ niệm đầu tiên"
- Trang Sức khỏe trống: illustration + CTA "Ghi nhận sức khỏe hôm nay"
- Trang Lịch trống: illustration + CTA "Thêm ngày đặc biệt"

### 3.4 Loading skeleton đẹp hơn
- Card skeleton cho gallery ảnh (hiện shimmer đơn giản)
- Timeline skeleton với animated wave
- Cải thiện CLS (hiện 0.17 desktop, 0.59+ mobile — vượt ngưỡng)

### 3.5 Scroll to top & smooth transitions
- FAB scroll-to-top khi cuộn xuống > 300px
- Smooth anchor navigation trong trang lịch

---

## 4. Tuần 10 — Buffer, polish & demo-ready (5–12/11/2026)

### 4.1 Performance
- CLS fix: định trước kích thước ảnh header, skeleton đúng dimensions
- LCP mobile < 2.5s (hiện 4.1s trên 4G chậm)
- Code splitting: lazy load các trang ít dùng (Settings, Profile)

### 4.2 PWA + Push notification
- Hiển thị prompt cài PWA đúng lúc (sau lần vào thứ 3, không phải ngay lần đầu)
- Push notification thật: nhắc thuốc, nhắc sự kiện sắp tới (hiện 0 thiết bị đăng ký)
- Service worker cho offline cache ảnh đã tải

### 4.3 User testing round
- Mời 5 người dùng ngoài nhóm nội bộ dùng thử
- Thu thập: thời gian hoàn thành onboarding, tính năng dùng nhiều nhất, điểm đau
- Fix các lỗi phát hiện trong 24h

### 4.4 Analytics setup
- Tích hợp Google Analytics 4 (hoặc Plausible — light, privacy-first)
- Track: page views, funnel đăng ký → tạo gia đình → thêm kỷ niệm đầu
- Dashboard theo dõi DAU/WAU/MAU tự động

### 4.5 Chuẩn bị demo & báo cáo
- Pitch deck: problem → solution → traction → business model → ask
- Demo script: user journey 5 phút (đăng nhập → thêm người thân → ghi kỷ niệm → nhắc thuốc)
- Screenshot deck cho báo cáo môn

---

## 5. Bảng tổng hợp Function List

| # | Tính năng | Tuần | Độ ưu tiên | Effort |
|---|---|:-:|:-:|:-:|
| F-W7-01 | Softening ngôn ngữ (bỏ "ông bà", "GD") | W7 | 🔴 Critical | S |
| F-W7-02 | Sidebar: ảnh background + info + avatar | W7 | 🔴 Critical | M |
| F-W7-03 | Header pages: nút chọn ảnh nền | W7 | 🟡 High | M |
| F-W7-04 | Lịch: bỏ tab tuần, tối giản thêm sự kiện | W7 | 🔴 Critical | M |
| F-W7-05 | Tích hợp kỷ niệm vào lịch, trang Ảnh mới | W7 | 🟡 High | L |
| F-W7-06 | Onboarding guide trang chủ (4 bước) | W7 | 🟡 High | S |
| F-W8-01 | Smart suggest tên sự kiện/kỷ niệm | W8 | 🟡 High | M |
| F-W8-02 | Batch photo upload + auto-group | W8 | 🟡 High | M |
| F-W8-03 | FAB quick-add trang chủ | W8 | 🟢 Medium | S |
| F-W8-04 | Smart medication summary widget | W8 | 🟢 Medium | S |
| F-W9-01 | Page transitions (Framer Motion) | W9 | 🟢 Medium | M |
| F-W9-02 | Micro-interactions (heart, button, confetti) | W9 | 🟢 Medium | S |
| F-W9-03 | Empty states với illustration | W9 | 🟢 Medium | S |
| F-W9-04 | Loading skeleton cải tiến + CLS fix | W9 | 🟡 High | M |
| F-W10-01 | Performance: LCP mobile < 2.5s | W10 | 🟡 High | M |
| F-W10-02 | PWA push notification | W10 | 🟢 Medium | L |
| F-W10-03 | User testing 5 người thật + fix | W10 | 🔴 Critical | M |
| F-W10-04 | Analytics setup (GA4/Plausible) | W10 | 🟢 Medium | S |
| F-W10-05 | Demo script + pitch deck | W10 | 🔴 Critical | M |

**S** = < 4h · **M** = 4–8h · **L** = 8–16h

---

## 6. Rủi ro & phương án dự phòng

| Rủi ro | Xác suất | Phương án dự phòng |
|---|:-:|---|
| Tích hợp kỷ niệm vào lịch phá vỡ dữ liệu cũ | Thấp | Giữ table `memories`, chỉ thêm link calendar_event_id; bỏ điều hướng cũ |
| CLS vẫn cao sau W9 | Trung bình | Tập trung trang đăng nhập (CLS 2.7–3.6) trước, phần còn lại để W10 |
| User testing W10 phát hiện lỗi lớn | Thấp | Buffer 2 ngày cuối W10 cho hotfix |
| Analytics không kịp cấu hình | Thấp | Dùng visit_logs hiện có (đã có) làm fallback |
