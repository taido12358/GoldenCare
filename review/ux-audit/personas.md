# Personas kiểm thử — Golden Memories

> Tất cả persona dưới đây là giả định phục vụ kiểm thử. Không có dữ liệu người dùng thật.

---

## Persona A — First-time User (Người dùng lần đầu)

**Tên giả định:** Lan, 28 tuổi, nhân viên văn phòng  
**Bối cảnh:** Được bạn bè giới thiệu ứng dụng, truy cập từ máy tính bàn lần đầu, không được hướng dẫn trước.  
**Mục tiêu chính:** Hiểu ứng dụng làm được gì, tạo tài khoản, và mời mẹ tham gia.  
**Kinh nghiệm công nghệ:** Dùng Facebook, Zalo thành thạo. Chưa từng dùng ứng dụng "gia đình" nào.  
**Mức độ kiên nhẫn:** Trung bình — sẽ thử 3–5 phút rồi bỏ nếu không hiểu.  
**Khó khăn có thể gặp:**
- Không biết đây là trang đăng nhập hay đăng ký (cùng một màn hình).
- Nhận được mã OTP qua email, nhưng không chắc mã nhập vào đâu.
- Sau khi đăng nhập, thấy checklist "Bắt đầu cùng nhau" nhưng không biết bắt đầu từ đâu trong số 6 mục.
- Không hiểu sự khác nhau giữa "mời thành viên thường" và "thêm người thân lớn tuổi".

**Tiêu chí hoàn thành:**
- [ ] Tạo được tài khoản và vào được trang chủ
- [ ] Hiểu được 3 tính năng chính
- [ ] Mời được ít nhất 1 thành viên

**Giả định cần xác nhận:** Người dùng mới có đọc checklist "Bắt đầu cùng nhau" hay cuộn qua không?

---

## Persona B — Impatient User (Người thiếu kiên nhẫn)

**Tên giả định:** Tuấn, 35 tuổi, chủ doanh nghiệp nhỏ  
**Bối cảnh:** Đang di chuyển, muốn nhanh chóng thêm sinh nhật bố vào lịch trong 2 phút.  
**Mục tiêu chính:** Thêm sự kiện sinh nhật và đặt nhắc nhở, kết thúc ngay.  
**Kinh nghiệm công nghệ:** Thành thạo; dùng nhiều app, quen thao tác nhanh.  
**Mức độ kiên nhẫn:** Rất thấp — nếu tìm không ra trong 30 giây sẽ bỏ.  
**Khó khăn có thể gặp:**
- Vào Trang chủ thấy checklist "Bắt đầu cùng nhau" chiếm không gian — mất thêm thao tác cuộn để đến "Làm nhanh → Sự kiện".
- Nút "Thêm ngày đặc biệt" ở calendar nằm ở góc phải trên, không nổi bật.
- Form thêm sự kiện yêu cầu chọn loại sự kiện, âm/dương lịch, người liên quan — nhiều hơn mong đợi.

**Tiêu chí hoàn thành:**
- [ ] Thêm sự kiện trong dưới 3 thao tác
- [ ] Không phải xem hướng dẫn hay tooltip

**Giả định cần xác nhận:** Người dùng có dùng nút "Làm nhanh → Sự kiện" trên trang chủ hay vào Lịch trực tiếp?

---

## Persona C — Low Digital Literacy (Người ít quen công nghệ)

**Tên giả định:** Chị Hoa, 52 tuổi, nội trợ  
**Bối cảnh:** Con gái cài ứng dụng lên điện thoại và bảo "nhập email để đăng nhập". Dùng smartphone nhưng chủ yếu Zalo và Facebook.  
**Mục tiêu chính:** Đăng nhập và xem được ảnh gia đình.  
**Kinh nghiệm công nghệ:** Thấp — không quen OTP, không hiểu khái niệm "tài khoản gia đình".  
**Mức độ kiên nhẫn:** Thấp — nếu gặp lỗi sẽ gọi con ngay.  
**Khó khăn có thể gặp:**
- Không hiểu "OTP" là gì — cần tooltip hoặc giải thích.
- Không chắc email phải nhập đúng hay sai case.
- Nếu nhập sai email, thông báo lỗi có thể khó hiểu.
- Icon trong navigation không có đủ nhãn rõ ràng trên desktop (sidebar có nhãn, tốt).
- Không biết "Cây gia đình" khác "Gia đình" thế nào.

**Tiêu chí hoàn thành:**
- [ ] Đăng nhập thành công
- [ ] Xem được mục Ảnh

**Giả định cần xác nhận:** Thuật ngữ "OTP", "người thân lớn tuổi", "dòng họ" có gây nhầm lẫn không?

---

## Persona D — Older Adult (Người lớn tuổi — vai Elder)

**Tên giả định:** Ông Năm, 72 tuổi, về hưu  
**Bối cảnh:** Con trai cài ứng dụng lên iPad, tạo tài khoản hộ. Ông dùng để xem ảnh cháu và nhắc thuốc.  
**Mục tiêu chính:** Bấm "Đã uống thuốc" và xem ảnh gia đình.  
**Kinh nghiệm công nghệ:** Rất thấp — chỉ biết gọi điện và nhắn tin Zalo.  
**Mức độ kiên nhẫn:** Thấp — dễ bỏ cuộc nếu nút không rõ hoặc màn hình quá nhỏ.  
**Khó khăn có thể gặp:**
- Trang chủ Elder (`ElderHomePage.tsx`) chưa được quan sát trực tiếp — chưa xác nhận độ phức tạp.
- Nếu có bất kỳ bước xác nhận nào (modal, toast) ông có thể không nhận ra.
- Bàn phím ảo che form có thể làm ông bị lạc.
- Chữ nhỏ hoặc nút nhỏ gây khó nhấn trên màn hình nhỏ.

**Tiêu chí hoàn thành:**
- [ ] Xác nhận đã uống thuốc thành công
- [ ] Không nhầm nút

**Giả định cần xác nhận:** Giao diện Elder có đủ đơn giản và font đủ lớn không? Chưa quan sát trực tiếp.

---

## Persona E — Mobile-first User (Người dùng chủ yếu điện thoại)

**Tên giả định:** Mai, 22 tuổi, sinh viên  
**Bối cảnh:** Dùng smartphone Android cỡ trung, mạng 4G không ổn định, cuộn trang bằng ngón cái.  
**Mục tiêu chính:** Xem và tải ảnh kỷ niệm gia đình, gửi lời chúc ngày lễ.  
**Kinh nghiệm công nghệ:** Cao với smartphone; thao tác nhanh.  
**Mức độ kiên nhẫn:** Trung bình — chấp nhận chờ tải nhưng kỳ vọng dưới 3 giây.  
**Khó khăn có thể gặp:**
- Bottom nav có 5 mục, Health và Settings không có trong bottom nav — cần mở drawer để truy cập.
- Modal thanh toán khó đóng trên màn hình nhỏ (chưa xác nhận).
- Upload ảnh trên mạng chậm cần progress indicator rõ ràng.
- Panel phải (thẻ người dùng) ẩn hoàn toàn trên mobile → không biết cách đổi avatar từ trang chủ.

**Tiêu chí hoàn thành:**
- [ ] Upload ảnh thành công trong 1 tương tác
- [ ] Gửi lời chúc trong dưới 4 thao tác

**Giả định cần xác nhận:** Tốc độ tải trên mạng 4G thực tế; nút upload có đủ lớn (≥44px) không?

---

## Persona F — Task-oriented User (Người mục tiêu cụ thể)

**Tên giả định:** Bình, 40 tuổi, kỹ sư  
**Bối cảnh:** Chỉ cần kiểm tra lịch thuốc của mẹ mỗi sáng, không muốn xem bất cứ thứ gì khác.  
**Mục tiêu chính:** Vào xem mẹ đã uống thuốc chưa hôm nay.  
**Kinh nghiệm công nghệ:** Cao.  
**Mức độ kiên nhẫn:** Thấp — muốn hoàn thành trong 10 giây.  
**Khó khăn có thể gặp:**
- Phải vào Trang chủ → cuộn xuống xem widget "Người thân hôm nay" → hoặc vào Sức khỏe → Medication.
- Không có shortcut trực tiếp đến trạng thái thuốc của elder.
- "Việc hôm nay" trên trang chủ có hiện thuốc chưa uống — nhưng chỉ nếu đã được set up.

**Tiêu chí hoàn thành:**
- [ ] Biết được mẹ đã uống thuốc chưa trong dưới 3 thao tác

**Giả định cần xác nhận:** Widget "Người thân hôm nay" trên Home có đủ rõ ràng và visible không cần cuộn không?

---

## Persona G — Error-prone User (Người hay nhập sai)

**Tên giả định:** Dung, 45 tuổi, giáo viên  
**Bối cảnh:** Hay nhập sai email, không đọc thông báo lỗi, bấm nút nhiều lần khi không thấy phản hồi.  
**Mục tiêu chính:** Đăng nhập và đặt sự kiện sinh nhật.  
**Kinh nghiệm công nghệ:** Trung bình.  
**Mức độ kiên nhẫn:** Thấp.  
**Khó khăn có thể gặp:**
- Nhập email sai → nhận lỗi, xóa email và nhập lại — dữ liệu không bị mất (tốt).
- Bấm "Gửi mã" nhiều lần → rate limit 429 → thông báo đếm ngược (đã xử lý tốt trong code).
- Đặt sự kiện lặp lại với logic phức tạp (weekday, week of month) có thể chọn nhầm.
- Form AddEventPage với nhiều trường (tên, ngày, loại, lặp lại, người liên quan) — nếu bỏ trường bắt buộc, lỗi có hiện đúng chỗ không?

**Tiêu chí hoàn thành:**
- [ ] Khôi phục được sau khi nhập sai email
- [ ] Form sự kiện hiện lỗi đúng trường khi bỏ trống

**Giả định cần xác nhận:** Thông báo lỗi validation form có ở ngay dưới field sai không? Chưa kiểm thử form submit với lỗi.

---

## Persona H — Returning User (Người dùng quay lại)

**Tên giả định:** Khoa, 32 tuổi, đã dùng app 3 tháng  
**Bối cảnh:** Mở app mỗi tối để check sự kiện và xem ảnh mới. Đã thuộc layout.  
**Mục tiêu chính:** Xem ảnh mới nhất và kiểm tra sự kiện tuần tới.  
**Kinh nghiệm công nghệ:** Cao.  
**Mức độ kiên nhẫn:** Cao — đã quen với app.  
**Khó khăn có thể gặp:**
- Trang chủ vẫn hiện checklist "Bắt đầu cùng nhau" nếu chưa dismiss (lưu localStorage — có thể bị xóa khi clear cache).
- Cache trang chủ hoạt động tốt — quay lại là thấy ngay.
- Không có shortcut "xem ảnh mới nhất" từ trang chủ mà không cuộn xuống.
- Tour onboarding chỉ chạy 1 lần (localStorage) — tốt.

**Tiêu chí hoàn thành:**
- [ ] Xem được ảnh mới nhất trong dưới 2 thao tác
- [ ] Không phải xem lại onboarding

**Giả định cần xác nhận:** localStorage của checklist có bị clear khi người dùng xóa cache không, dẫn đến checklist hiện lại?
