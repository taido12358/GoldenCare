# UX Audit — Golden Memories Web App

**Ngày thực hiện:** 2026-10-13  
**Phiên bản kiểm tra:** Branch `minipc` trên `https://goldenmemory.taido.fun`  
**Phương pháp:** Code review tĩnh (web/src/) + quan sát trực tiếp trình duyệt + phân tích luồng API  
**Kiểm thử viên:** Claude Sonnet 4.6 (UX Researcher role)

---

## Tóm tắt điều hành

Golden Memories là ứng dụng web gia đình với **2 loại người dùng cốt lõi** (con cháu vs. ông bà) và **7 nhóm tính năng** chính: Lịch, Ảnh, Lời chúc, Sức khỏe, Gia đình, Cây gia đình, Gói dịch vụ. Giao diện có thiết kế nhất quán, màu sắc ấm, responsive tốt, và phân quyền chặt chẽ theo vai trò.

**Điểm mạnh:** Phân quyền role (elder/grandchild) rõ ràng, error handling per-widget tốt, caching thông minh, navigation mobile (bottom nav + drawer) dễ dùng, luồng đăng nhập OTP gọn.

**Điểm yếu:** Trang chủ con cháu quá tải thông tin (12–14 widget), onboarding checklist chiếm không gian lớn ngay từ đầu, flow đăng ký không phân biệt với đăng nhập, Health có quá nhiều sub-module cho người dùng phổ thông, luồng thêm người thân lớn tuổi thiếu hướng dẫn rõ.

---

## Mức độ sẵn sàng UX

| Khu vực | Điểm (1–5) | Ghi chú |
|---|---|---|
| Đăng nhập / Xác thực | 4/5 | Gọn, OTP tốt; thiếu phân biệt đăng ký vs đăng nhập |
| Onboarding người mới | 3/5 | Checklist hữu ích nhưng chiếm màn hình quá lớn |
| Trang chủ (con cháu) | 3/5 | Quá nhiều widget, cognitive load cao |
| Trang chủ (ông bà) | Chưa đủ dữ liệu | Cần quan sát với tài khoản elder |
| Lịch / Sự kiện | 4/5 | Tốt; calendar năm mặc định hơi bất thường |
| Ảnh / Kỷ niệm | 4/5 | Tốt; cần kiểm tra upload lớn |
| Lời chúc | 3/5 | Tính năng hay nhưng khó khám phá với người mới |
| Sức khỏe | 3/5 | Quá nhiều sub-module, thiếu cổng vào đơn giản |
| Gia đình / Cây gia đình | 3/5 | Phức tạp; thêm người thân lớn tuổi cần cải thiện |
| Gói dịch vụ | 3/5 | Đã vá mock; UX trang danh sách gói ổn |
| Navigation chung | 4/5 | Desktop sidebar + mobile bottom nav phù hợp |

---

## 5 vấn đề quan trọng nhất

### P0 — Không có vấn đề bảo mật/mất dữ liệu mới phát hiện trong audit này.

### P1.1 — Trang chủ con cháu: cognitive overload nghiêm trọng
Người dùng mới vào thấy đồng thời: banner ảnh bìa + checklist "Bắt đầu cùng nhau" (6 item) + 4 nút Làm nhanh + "Việc hôm nay" + "Sắp tới" + "Cả nhà" + "Nhắc bằng giọng nói" + "Ảnh mới" + "Ngày này năm xưa" + "Dung lượng" — ít nhất 10 khu vực thông tin khác nhau trên một màn hình cuộn. Người dùng lớn tuổi (Persona D) và lần đầu (Persona A) rất dễ bị lạc.

**File:** `web/src/pages/home/GrandchildHomePage.tsx`

### P1.2 — Không có màn hình "Đăng ký" tách biệt
Người dùng mới vào `/login` thấy chỉ ô nhập email và nút "Gửi mã qua email" — không có thông tin nào cho biết đây đồng thời là màn hình đăng ký. Người chưa có tài khoản có thể không dám nhập email vì tưởng "đăng nhập sẽ báo sai".

**File:** `web/src/pages/auth/LoginPage.tsx`

### P1.3 — Luồng thêm người thân lớn tuổi (elder) thiếu hướng dẫn
Để mời ông/bà, con cháu phải vào "Gia đình" → "Thêm người thân" → chọn role "Người thân lớn tuổi" → gửi mã khác với mã gia đình thông thường. Không có giải thích tại sao cần mã khác, người thân nhận mã phải làm gì, và ứng dụng khác nhau như thế nào cho họ.

**File:** `web/src/pages/settings/AddElderPage.tsx`

### P2.1 — Tính năng Sức khỏe phân tán, thiếu cổng vào rõ ràng
Health dashboard có 5 sub-trang (Steps, Water, Medication, BMI, tổng quan). Người dùng cần biết mình đang dùng tính năng nào trước khi vào — nhưng dashboard hiển thị tất cả cùng lúc. Người thân lớn tuổi chỉ cần thuốc, nhưng phải qua nhiều tầng menu.

**File:** `web/src/pages/health/HealthDashboardPage.tsx`

### P2.2 — Widget "Dung lượng" hiện thường trực trên trang chủ cho dù người dùng chưa upload gì
Người dùng mới với 0 ảnh thấy "0 / 0.5 GB" và link "Nâng cấp gói →" ngay từ đầu. Đây là upsell quá sớm, không có giá trị thực tế cho người vừa tạo tài khoản.

**File:** `web/src/pages/home/GrandchildHomePage.tsx` dòng 487–509

---

## Giới hạn của audit

1. **Chưa kiểm thử với tài khoản elder thực tế** — trang chủ ông bà (`ElderHomePage.tsx`) chỉ được phân tích qua code, chưa quan sát trực tiếp.
2. **Chưa kiểm thử trên thiết bị di động thật** — mô phỏng dựa trên code responsive; không đo tốc độ tải thực tế trên mạng 4G/5G Việt Nam.
3. **Chưa có dữ liệu người dùng thật** — toàn bộ phát hiện là đánh giá chuyên gia (expert review), chưa được xác nhận bởi người dùng thật (cần usability testing).
4. **Chưa kiểm thử React Native app** — báo cáo này chỉ bao gồm web app (`web/src/`).
5. **Gói dịch vụ đang dùng mock** trên môi trường kiểm thử — không phản ánh trải nghiệm thanh toán thật.
6. **Tính năng AI (assistant, greeting AI, OCR)** chưa được audit sâu do phụ thuộc API bên ngoài.
