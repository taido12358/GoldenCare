# Usability Findings — Golden Memories Web

> Phương pháp: Code review tĩnh + quan sát browser (https://goldenmemory.taido.fun)  
> Phân loại: P0=Critical, P1=High, P2=Medium, P3=Low  
> Tất cả điểm số là đánh giá chuyên gia, chưa có dữ liệu người dùng thật.

---

## P1 — High Priority

### F-001 · Trang chủ con cháu: Quá nhiều thông tin cùng lúc (Cognitive Overload)

**Trang:** `/home` — `web/src/pages/home/GrandchildHomePage.tsx`  
**Mô tả:** Người dùng mới vào Home thấy 12–14 khu vực thông tin liên tiếp trong một màn hình cuộn dài:
1. Banner ảnh bìa + lời chào
2. Checklist "Bắt đầu cùng nhau" (6 mục)
3. 4 nút Làm nhanh
4. Cảnh báo elder offline (conditional)
5. "Hôm nay" (sự kiện + lời chúc)
6. Widget "Người thân hôm nay"
7. "Việc hôm nay"
8. "Sắp tới" (tối đa 4 sự kiện)
9. "Cả nhà" (3 thành viên)
10. "Nhắc bằng giọng nói"
11. "Ảnh mới"
12. "Ngày này năm xưa"
13. "Lời chúc mới"
14. Widget dòng họ
15. Widget Dung lượng

**Điểm số:**
| Tiêu chí | Điểm | Lý do |
|---|---|---|
| Clarity | 3/5 | Từng widget riêng lẻ rõ, nhưng tổng thể gây lạc hướng |
| Discoverability | 4/5 | Chức năng chính dễ tìm nếu biết cuộn |
| Efficiency | 2/5 | Quá nhiều thứ cần xử lý trước khi đến mục đích |
| Error Prevention | 4/5 | Không có rủi ro nhầm lẫn thao tác |
| Feedback | 5/5 | Per-widget error + retry rất tốt |
| Accessibility | 3/5 | Chưa kiểm tra screen reader; font đủ lớn |
| Perceived Value | 4/5 | Dashboard tổng hợp có giá trị cao nếu đã setup |

**Tác động:** Persona A (lạc hướng), Persona B (mất thời gian tìm chức năng), Persona C (không biết bắt đầu từ đâu), Persona D (overwhelming).

**Đề xuất quick win:** Ẩn widget "Dung lượng" cho đến khi storage > 50%. Ẩn "Ngày này năm xưa" và "Lời chúc mới" nếu không có dữ liệu.

**Đề xuất dài hạn:** Cho phép người dùng tùy chỉnh widget nào hiển thị trên Home (mức phức tạp: cao). Hoặc tạo 2 chế độ Home: "Compact" (chỉ Làm nhanh + Sắp tới) và "Full".

---

### F-002 · Màn hình đăng nhập không phân biệt đăng ký vs. đăng nhập

**Trang:** `/login` — `web/src/pages/auth/LoginPage.tsx`  
**Mô tả:** Người dùng lần đầu thấy màn hình với tiêu đề "Xin chào! 👋", ô nhập email và nút "Gửi mã qua email". Không có thông tin nào cho biết:
- Người chưa có tài khoản có thể nhập email và tài khoản sẽ được tạo tự động.
- Điều gì xảy ra nếu nhập email chưa đăng ký.

Người dùng lần đầu (Persona A, C) có thể không dám nhập email vì tưởng "sẽ báo lỗi vì chưa đăng ký".

**Điểm số:**
| Tiêu chí | Điểm | Lý do |
|---|---|---|
| Clarity | 3/5 | "Gửi mã qua email" không nói rõ sẽ tạo tài khoản hay đăng nhập |
| Discoverability | 4/5 | Một trường duy nhất — dễ thấy |
| Efficiency | 4/5 | 2 bước (email → OTP) là tối thiểu |
| Error Prevention | 4/5 | Validate email trước khi submit |
| Feedback | 4/5 | Cooldown OTP hiển thị đếm ngược |
| Accessibility | 3/5 | Chữ terms nhỏ (text-sm nhưng có thể nhỏ) |
| Perceived Value | 3/5 | Người mới chưa hiểu tại sao nên đăng ký |

**Tác động:** Persona A, Persona C.

**Đề xuất quick win:** Thêm dòng phụ dưới ô email: *"Chưa có tài khoản? Nhập email để tạo ngay — không cần mật khẩu."*

---

### F-003 · Luồng thêm người thân lớn tuổi thiếu hướng dẫn end-to-end

**Trang:** `/family-group/add-elder` — `web/src/pages/settings/AddElderPage.tsx`  
**Mô tả:** Khi con cháu muốn thêm ông bà vào ứng dụng:
1. Phải biết vào "Gia đình" → "Thêm người thân" → chọn "Người thân lớn tuổi".
2. Nhận được mã mời khác với mã gia đình thường — nhưng không giải thích tại sao cần mã riêng.
3. Không có hướng dẫn rõ ràng người thân nhận mã phải làm gì (cần cài app mobile?).
4. Giao diện Elder sẽ khác hoàn toàn — không có preview hoặc mô tả.

**Điểm số:**
| Tiêu chí | Điểm | Lý do |
|---|---|---|
| Clarity | 2/5 | Mã riêng cho elder không được giải thích |
| Discoverability | 2/5 | Chức năng nằm sâu trong menu |
| Efficiency | 2/5 | Nhiều bước, không rõ kết quả cuối |
| Error Prevention | 3/5 | — |
| Feedback | 3/5 | — |
| Accessibility | Chưa đủ dữ liệu | Chưa quan sát trang này |
| Perceived Value | 3/5 | Tính năng quan trọng nhưng khó dùng |

**Tác động:** Persona A, Persona C.

**Đề xuất quick win:** Thêm 3 bước hướng dẫn ngay trong trang AddElderPage: "1. Sao chép mã → 2. Gửi cho người thân qua Zalo/SMS → 3. Người thân mở ứng dụng và nhập mã".

---

## P2 — Medium Priority

### F-004 · Widget "Dung lượng" hiển thị quá sớm với người dùng mới

**Trang:** `/home` dòng 487–509  
**Mô tả:** Ngay từ ngày đầu, trang chủ luôn hiện widget "Dung lượng: 0 / 0.5 GB — Nâng cấp gói →". Người dùng mới chưa upload gì không cần thấy thông tin này — nó chỉ gây cảm giác bị push upsell.

**Điểm số (Perceived Value):** 1/5 với người mới; 3/5 với người đang gần đầy.

**Đề xuất quick win:** Ẩn widget nếu `storage_used_bytes < storage_limit_bytes * 0.2`. Chỉ hiện khi đã dùng >20%.

---

### F-005 · Navigation mobile thiếu Health và Settings trong bottom nav

**Trang:** `web/src/components/Layout.tsx` — BottomNav  
**Mô tả:** Bottom nav mobile chỉ có 5 mục: Trang chủ, Lịch, Ảnh, Lời chúc, Gia đình. Health và Settings phải mở drawer. Với Persona F (chỉ check thuốc), mỗi lần vào app phải mở drawer → chọn Sức khỏe.

**Điểm số (Efficiency):** 2/5 cho use case Health-first.

**Đề xuất:** Cân nhắc cho phép người dùng tùy chỉnh 1 slot trong bottom nav (mức phức tạp: trung bình). Quick win: xem xét thay "Gia đình" bằng "Sức khỏe" vì Sức khỏe là use case daily hơn.

**Rủi ro:** Đổi thứ tự bottom nav sẽ làm Persona H (returning user) bị lạc ban đầu.

---

### F-006 · Calendar mặc định hiển thị năm, không phải tháng

**Trang:** `/calendar` — CalendarPage  
**Mô tả:** Khi vào Lịch, người dùng thấy "Năm 2026" với danh sách sự kiện theo tháng (dạng timeline). Đây là cách hiển thị độc đáo nhưng khác với calendar thông thường (Google Calendar, iOS Calendar) mà người dùng quen. Persona B muốn thêm sự kiện nhanh — không cần thấy cả năm.

**Điểm số:**
| Tiêu chí | Điểm | Lý do |
|---|---|---|
| Clarity | 4/5 | Rõ khi đã hiểu; layout sự kiện theo tháng dễ đọc |
| Discoverability | 3/5 | Nút "+ Thêm ngày đặc biệt" ở góc phải trên — không nổi bật |
| Efficiency | 3/5 | Phải cuộn để xem tháng hiện tại nếu đầu năm |

**Đề xuất quick win:** Auto-scroll đến tháng hiện tại khi vào calendar. Nút "Thêm" làm nổi bật hơn (FAB kiểu di động).

---

### F-007 · Tính năng Sức khỏe phân tán, thiếu cổng vào theo use case

**Trang:** `/health` — HealthDashboardPage  
**Mô tả:** Dashboard Sức khỏe hiện 5 sub-module cùng lúc (Steps, Water, Medication, BMI, Overview). Cho người dùng phổ thông, nhiều module trong số đó chỉ dùng 1 lần thiết lập. Người thân lớn tuổi chỉ cần Thuốc — nhưng ông/bà không vào được `/health` trực tiếp (navigation Elder khác).

**Điểm số (Efficiency):** 2/5 cho use case "check thuốc".

**Đề xuất quick win:** Đưa widget "Thuốc hôm nay" lên đầu trang dashboard cho mọi người. Ẩn Steps, Water, BMI vào một tab "Theo dõi thêm" cho người có nhu cầu.

---

### F-008 · Luồng onboarding bắt buộc (create/join family) có thể chặn người dùng khám phá

**Trang:** `web/src/App.tsx` — RequireFamily guard  
**Mô tả:** Sau khi tạo tài khoản, người dùng **bắt buộc** phải tạo hoặc tham gia gia đình trước khi xem bất cứ thứ gì. Nếu người dùng muốn khám phá app trước, họ bị chặn ở `/create-family`. Không có option "Bỏ qua / Thử trước".

**Điểm số (Efficiency cho new user):** 2/5 — bắt buộc ngay bước đầu.

**Đề xuất:** Cân nhắc cho phép vào demo/preview mode không cần gia đình (khó, ảnh hưởng nhiều), hoặc thêm context giải thích tại sao cần tạo gia đình ngay.

---

### F-009 · Tính năng "Cây gia đình" ẩn sau feature flag không nhất quán với UX

**Trang:** `web/src/components/Layout.tsx` — NAV_ITEMS  
**Mô tả:** "Cây gia đình" chỉ hiện trong nav nếu `appConfig.family_tree === true`. Người dùng đã quen với app có thể vào settings của một account khác và không thấy mục này — gây nhầm lẫn. Hơn nữa không có chỗ nào giải thích cho người dùng biết tính năng này tồn tại nếu nó bị ẩn.

**Đề xuất:** Hiện nav item nhưng disabled với tooltip "Sắp ra mắt" thay vì ẩn hoàn toàn — giữ nhất quán nav structure.

---

### F-010 · Panel phải (thẻ người dùng) hoàn toàn ẩn trên mobile

**Trang:** `web/src/components/Layout.tsx` — aside.hidden xl:flex  
**Mô tả:** Trên desktop, panel phải luôn hiện: avatar, tên, nút Cài đặt, Đăng xuất. Trên mobile, toàn bộ bị ẩn. Người dùng mobile muốn đổi avatar hoặc đăng xuất phải mở drawer. Không có indicator nào cho thấy avatar của mình ở đâu — avatar trong header mobile link đến `/settings/profile`.

**Điểm số (Discoverability mobile):** 2/5 cho Đăng xuất.

---

## P3 — Low Priority

### F-011 · Checklist "Bắt đầu cùng nhau" lưu localStorage có thể hiện lại sau clear cache

**Trang:** `web/src/pages/home/GrandchildHomePage.tsx` dòng 57  
**Mô tả:** `hasGettingStartedDismissed()` dùng localStorage. Nếu người dùng xóa cache hoặc dùng ẩn danh, checklist sẽ hiện lại cho người đã setup xong. Không phải lỗi nghiêm trọng nhưng gây phiền cho Persona H.

**Đề xuất:** Server-side tracking checklist đã dismiss (thêm cột vào bảng `users` hoặc `family_members`).

---

### F-012 · Không có "Đã đọc tất cả" cho notifications

**Trang:** `/notifications`  
**Mô tả (giả thuyết từ code):** Badge thông báo đỏ trên chuông không rõ cách mark-all-read. Cần xác nhận bằng UI thật.

---

### F-013 · Trang Landing Page public chưa được kiểm tra chi tiết

**Trang:** `/` khi chưa đăng nhập  
**Ghi chú:** Chưa quan sát landing page với tài khoản chưa đăng nhập trong phiên audit này. Cần kiểm tra riêng.

---

### F-014 · Button "Nâng cấp ngay" trong PlansPage có điều kiện phức tạp

**Trang:** `/subscription` — PlansPage.tsx dòng 168–188  
**Mô tả:** Logic hiển thị nút trên card gói có 6 trường hợp (current/upgrade/downgrade/renew/disabled/default). Với người dùng đang ở gói premium muốn downgrade, nút chỉ hiện khi `paymentsEnabled` — không hiện lời giải thích. Khó debug khi nút sai.

---

## Điểm tốt đáng ghi nhận

| Tính năng | Ghi chú |
|---|---|
| Per-widget error + retry | Trang chủ không crash toàn bộ khi 1 API lỗi — rất tốt |
| OTP cooldown đếm ngược | Nút disabled + đếm ngược giây khi rate-limit |
| Cache trang chủ | Quay lại Home là hiện ngay, load ngầm — tốt cho mobile |
| Phân quyền Elder/Grandchild | Elder không bao giờ thấy thanh toán/dung lượng |
| Navigation có label | Sidebar desktop có cả icon lẫn nhãn chữ |
| Safe area bottom nav | `env(safe-area-inset-bottom)` cho iPhone notch |
| Dark mode cleanup | Tự remove `.dark` class khi app mount |
| Font scale | Đã fix và áp dụng được từ ProfilePage |
