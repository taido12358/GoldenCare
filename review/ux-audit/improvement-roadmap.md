# Lộ trình cải tiến — Golden Memories Web

> Ước tính công sức: **S** = dưới 1 ngày · **M** = 1–3 ngày · **L** = 1–2 tuần · **XL** = 2+ tuần  
> Không bao gồm thay đổi backend trừ khi ghi rõ.  
> Thứ tự ưu tiên: P1 → P2 → P3.

---

## Quick Wins (Tuần 1–2)

### QW-1 · Thêm copy giải thích đăng ký ẩn trong LoginPage
**Vấn đề:** F-002  
**Thay đổi:** Thêm 1 dòng text dưới input email: *"Chưa có tài khoản? Nhập email — tài khoản sẽ được tạo tự động, không cần mật khẩu."*  
**File:** `web/src/pages/auth/LoginPage.tsx`  
**Công sức:** S · Chi phí: Thấp · Tác động: Giảm rào cản với Persona A, C  
**Đo lường:** Tỷ lệ hoàn thành đăng ký (cần analytics)

### QW-2 · Ẩn widget Dung lượng khi dùng < 20%
**Vấn đề:** F-004  
**Thay đổi:** Thêm điều kiện `storagePercent >= 20` để hiện widget. Dưới 20% thay bằng link nhỏ "Quản lý dung lượng".  
**File:** `web/src/pages/home/GrandchildHomePage.tsx` dòng 487–509  
**Công sức:** S · Chi phí: Thấp · Tác động: Giảm upsell sớm, trang chủ gọn hơn  
**Rủi ro:** Người dùng không biết gói của mình là gì — cần giữ ít nhất 1 indicator nhỏ

### QW-3 · Auto-scroll calendar đến tháng hiện tại
**Vấn đề:** F-006  
**Thay đổi:** Khi vào `/calendar`, auto-scroll đến tháng hiện tại (dùng `scrollIntoView` với `behavior: 'smooth'`).  
**File:** `web/src/pages/calendar/CalendarPage.tsx`  
**Công sức:** S · Chi phí: Thấp · Tác động: Người dùng không bị lạc trong lịch năm  
**Đo lường:** Giảm số lần click "Hôm nay" button

### QW-4 · Thêm 3 bước hướng dẫn inline trong AddElderPage
**Vấn đề:** F-003  
**Thay đổi:** Phần đầu trang AddElderPage thêm 3 bước dạng stepper đơn giản: "① Nhận mã → ② Gửi qua Zalo/SMS → ③ Người thân nhập mã". Mỗi bước 1 dòng, không cần modal.  
**File:** `web/src/pages/settings/AddElderPage.tsx`  
**Công sức:** S · Chi phí: Thấp · Tác động: Giảm nhầm lẫn với Persona A, C  
**Không cần:** Sửa backend

### QW-5 · Ẩn widget Home khi không có dữ liệu
**Vấn đề:** F-001 (partial)  
**Thay đổi:** 3 widget sau chỉ render khi có dữ liệu thật — hiện đã có check nhưng xem xét thêm:  
- "Ngày này năm xưa" → ẩn nếu chưa có kỷ niệm nào từ năm trước  
- "Lời chúc mới" → đã check `recentGreeting` — ổn  
- "Gia đình lớn" → đã check `groupSummary` — ổn  
**File:** `web/src/pages/home/GrandchildHomePage.tsx`  
**Công sức:** S · Chi phí: Thấp

### QW-6 · Nút "+ Thêm ngày đặc biệt" trong Calendar nổi bật hơn
**Vấn đề:** F-006  
**Thay đổi:** Đổi từ outline button góc phải trên thành FAB (floating action button) tròn ở góc dưới phải khi mobile.  
**File:** `web/src/pages/calendar/CalendarPage.tsx`  
**Công sức:** S · Chi phí: Thấp

---

## Cải tiến Trung hạn (Tháng 1)

### M-1 · Cấu trúc lại Home: ưu tiên rõ hành động vs. thông tin
**Vấn đề:** F-001  
**Thay đổi:**
1. Giữ: Banner chào + 4 Quick Actions + "Hôm nay" + "Việc hôm nay" + "Sắp tới" (trên fold).
2. Chia phần dưới thành 2 tab: "Gia đình" (members, elder care, dashboard) và "Kỷ niệm" (ảnh mới, ngày này năm xưa, lời chúc).
3. Checklist "Bắt đầu" chuyển vào tab riêng hoặc collapsible.
**Công sức:** L · Chi phí: Trung bình · Tác động cao cho Persona A, B, C  
**Rủi ro:** Persona H đã quen layout cũ có thể bị lạc. Cần gradual rollout.  
**Đo lường:** Thời gian trung bình để đến Quick Action từ Home (giảm cuộn)

### M-2 · Server-side tracking checklist "Bắt đầu cùng nhau"
**Vấn đề:** F-011  
**Thay đổi:** Thêm cột `onboarding_dismissed_at` vào bảng `users` hoặc `family_members`. Gọi API khi dismiss, đọc lại khi mount.  
**File:** `web/src/components/GettingStartedChecklist.tsx` + server endpoint mới  
**Công sức:** M · Chi phí: Trung bình (cần backend)  
**Tác động:** Returning user không bị lại checklist khi xóa cache

### M-3 · Đưa trạng thái thuốc lên đầu Health Dashboard
**Vấn đề:** F-007  
**Thay đổi:** Reorder sections trong HealthDashboardPage: Thuốc lên đầu, Steps/Water/BMI gộp vào "Theo dõi thêm" accordion.  
**File:** `web/src/pages/health/HealthDashboardPage.tsx`  
**Công sức:** S-M · Chi phí: Thấp  
**Tác động:** Persona F tìm thuốc nhanh hơn 1–2 thao tác

### M-4 · Giải thích vai trò khi đăng ký lần đầu
**Vấn đề:** F-003 (liên quan)  
**Thay đổi:** Trong WelcomePage hoặc CreateFamilyPage, thêm 1 màn hình giải thích: "Bạn là Quản trị gia đình. Bạn có thể mời người thân và thêm ông bà với mã mời riêng."  
**Công sức:** S · Chi phí: Thấp

### M-5 · Cân nhắc đưa "Sức khỏe" vào bottom nav mobile
**Vấn đề:** F-005  
**Thay đổi:** Thay slot thứ 5 (hiện là "Gia đình") bằng "Sức khỏe". Gia đình vẫn trong drawer.  
**Hoặc:** Thêm 1 slot tùy chỉnh (người dùng chọn).  
**Công sức:** S (hoán đổi cố định) / L (tùy chỉnh)  
**Rủi ro:** Hoán đổi cố định sẽ làm Persona H bị lạc. Tùy chỉnh phức tạp hơn nhiều.

---

## Cải tiến Dài hạn (Quý 2–3)

### L-1 · Trang Home tùy chỉnh widget
**Vấn đề:** F-001  
**Mô tả:** Cho phép người dùng bật/tắt và sắp xếp các widget trên Home qua Settings.  
**Công sức:** XL · Chi phí: Cao · Tác động: Cá nhân hóa cao  
**Rủi ro:** Thêm độ phức tạp UI và state management. Có thể không cần nếu M-1 đủ tốt.

### L-2 · Onboarding có hướng dẫn từng bước cho Elder
**Vấn đề:** F-003, F-008  
**Mô tả:** Flow riêng cho người được mời với vai Elder: sau khi nhập mã → màn hình giải thích "Ứng dụng của bạn đơn giản hơn: chỉ có Ảnh, Thuốc và Lời chúc" → tour 3 bước.  
**Công sức:** L · Chi phí: Trung bình  
**Ghi chú:** Cần hợp tác với mobile team (Elder chủ yếu dùng app mobile)

### L-3 · Deep link từ lời chúc đến sự kiện calendar
**Vấn đề:** UX phân tán giữa Greetings và Calendar  
**Mô tả:** Khi nhận lời chúc sinh nhật, có thể click xem luôn sự kiện đó trên Calendar.  
**Công sức:** M · Chi phí: Thấp  
**Tác động:** Trải nghiệm liền mạch hơn giữa các tính năng

---

## Chỉ số theo dõi sau triển khai

| Chỉ số | Công cụ | Baseline cần đo trước |
|---|---|---|
| Tỷ lệ hoàn thành đăng ký (email → vào Home) | Analytics funnel | Chưa có |
| % người dùng mới dismiss checklist trong 24h | Server analytics | Chưa có |
| Số thao tác trung bình để thêm sự kiện | Session recording | Chưa có |
| % người dùng vào Health > 1 lần/tuần | Analytics | Chưa có |
| Tỷ lệ hoàn thành flow thêm Elder | Analytics funnel | Chưa có |
| Bounce rate trang /login | Analytics | Chưa có |

> **Lưu ý:** Không có analytics hiện tại trong codebase được phát hiện (ngoài `trackWebVisit` gọi internal API). Cần thêm event tracking để đo lường hiệu quả cải tiến.
