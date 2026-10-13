# Kế hoạch Usability Testing với người dùng thật

> Tài liệu này mô tả kịch bản kiểm thử nên được thực hiện với người dùng thật để xác nhận hoặc bác bỏ các giả thuyết từ expert review.

---

## Mục tiêu kiểm thử

1. Xác nhận người dùng mới có thể đăng ký và mời người thân lớn tuổi mà không cần hỗ trợ.
2. Đo thời gian và số bước thực tế để hoàn thành các tác vụ cốt lõi.
3. Phát hiện điểm nhầm lẫn không thể thấy qua code review.
4. Xác nhận Elder có dùng được giao diện riêng của họ.

---

## Điều kiện thực hiện

- **Môi trường:** https://goldenmemory.taido.fun (staging) hoặc demo account trên production
- **Thiết bị:** 1 máy tính bàn/laptop + 1 smartphone Android/iOS
- **Số người kiểm thử:** Tối thiểu 5 người (lý tưởng 8–10)
- **Thời gian mỗi phiên:** 45–60 phút
- **Người điều phối:** 1 người hỏi, 1 người ghi chép
- **Ghi âm/quay màn hình:** Với sự đồng ý của người tham gia

---

## Tiêu chí chọn người tham gia

| Nhóm | Số người | Đặc điểm |
|---|---|---|
| Con cháu (25–45 tuổi) | 3 | Dùng smartphone thành thạo, có cha/mẹ lớn tuổi |
| Người trung niên ít quen công nghệ (45–60 tuổi) | 2 | Dùng Zalo/Facebook, chưa biết app này |
| Người lớn tuổi (60+ tuổi) | 2 | Sẽ đóng vai Elder, dùng điện thoại cơ bản |
| Người dùng đã dùng app > 1 tháng | 2 | Cho tác vụ returning user |

---

## Kịch bản kiểm thử

### Kịch bản K1 — Đăng ký và khám phá lần đầu

**Người tham gia phù hợp:** Nhóm 25–45 tuổi, chưa có tài khoản  
**Thời gian:** 15 phút

**Nhiệm vụ giao:**
> "Bạn vừa nghe bạn bè giới thiệu ứng dụng Golden Memories để kết nối gia đình. Hãy tạo tài khoản và cho chúng tôi biết bạn hiểu ứng dụng này làm được gì."

**Điểm quan sát:**
- Người dùng có do dự khi nhập email vào trang login không?
- Họ có đọc thông báo OTP không hay bấm tiếp luôn?
- Sau khi vào Home, họ nhìn vào đâu đầu tiên?
- Họ có scroll hết trang chủ không?
- Họ có thể nói tên 3 tính năng sau 5 phút không?

**Câu hỏi sau tác vụ:**
1. Bạn có phải là người "đăng ký" hay "đăng nhập" vừa rồi?
2. Màn hình đầu tiên vào app — bạn cảm thấy thế nào? Quá nhiều hay vừa đủ?
3. Bạn dự định dùng tính năng nào trước?

**Tiêu chí thành công:**
- [ ] Tạo tài khoản < 5 phút không cần hỗ trợ
- [ ] Có thể kể tên ít nhất 3 tính năng sau khi khám phá
- [ ] Không bỏ cuộc trong quá trình đăng ký

---

### Kịch bản K2 — Mời người thân lớn tuổi tham gia

**Người tham gia phù hợp:** Nhóm 25–45 tuổi, đã có tài khoản (hoặc sau K1)  
**Thời gian:** 10 phút

**Nhiệm vụ giao:**
> "Bạn muốn mời mẹ/bà của bạn (70 tuổi) vào ứng dụng để theo dõi sức khỏe. Hãy tìm cách mời mẹ/bà."

**Điểm quan sát:**
- Họ vào đâu đầu tiên? Settings? Family-group?
- Họ có phân biệt được "Mời thành viên thường" và "Thêm người thân lớn tuổi" không?
- Sau khi có mã mời, họ có biết gửi cho ai/như thế nào không?
- Họ có biết người thân cần cài app gì không?

**Câu hỏi sau tác vụ:**
1. Bạn gặp khó khăn nào trong quá trình này?
2. Bạn nghĩ mẹ/bà sẽ tự nhập mã mời này được không?
3. Giao diện ứng dụng của mẹ/bà có khác không? Bạn có được thông báo trước không?

**Tiêu chí thành công:**
- [ ] Tìm được chức năng "Thêm người thân lớn tuổi" < 2 phút
- [ ] Hiểu được mã mời dùng để làm gì
- [ ] Không nhầm với mã mời thành viên thường

---

### Kịch bản K3 — Người lớn tuổi: Xác nhận đã uống thuốc

**Người tham gia phù hợp:** Nhóm 60+ tuổi, đã được "mời" vào ứng dụng  
**Thiết bị:** Smartphone  
**Thời gian:** 15 phút

**Chuẩn bị:** Tài khoản Elder đã có 1 lịch uống thuốc được setup sẵn.

**Nhiệm vụ giao:**
> "Con cháu đã đặt lịch nhắc uống thuốc cho bạn. Hãy mở ứng dụng và xác nhận bạn đã uống thuốc sáng hôm nay."

**Điểm quan sát:**
- Người dùng có tìm thấy chức năng thuốc không?
- Họ có hiểu nút "Đã uống" không?
- Font chữ có đủ lớn không? (Ghi nhận kích thước thực tế)
- Có bất kỳ lúc nào họ bấm nhầm không?
- Phải mất bao nhiêu giây để hoàn thành?

**Câu hỏi sau tác vụ:**
1. Bạn thấy ứng dụng dễ hay khó dùng hơn so với Zalo?
2. Có gì bạn không hiểu không?
3. Chữ có đủ to để đọc không?

**Tiêu chí thành công:**
- [ ] Xác nhận thuốc < 3 phút không cần hỗ trợ
- [ ] Không bấm nhầm
- [ ] Có thể mở lại ứng dụng lần 2 không cần hướng dẫn

---

### Kịch bản K4 — Thêm sự kiện và xem trên calendar

**Người tham gia phù hợp:** Mọi nhóm  
**Thời gian:** 8 phút

**Nhiệm vụ giao:**
> "Sinh nhật của bố bạn là ngày 25 tháng 3. Hãy thêm sinh nhật này vào ứng dụng để nhận nhắc nhở hàng năm."

**Điểm quan sát:**
- Vào từ Quick Action hay từ Calendar?
- Có điền đầy đủ thông tin không (tên, ngày, loại)?
- Có bật "Lặp lại hàng năm" không?
- Có kiểm tra lại trên calendar sau khi thêm không?

**Câu hỏi sau tác vụ:**
1. Bước nào khó nhất?
2. Bạn có chắc sinh nhật sẽ lặp lại mỗi năm không?

**Tiêu chí thành công:**
- [ ] Thêm sự kiện < 5 thao tác
- [ ] Đặt được lặp lại hàng năm

---

### Kịch bản K5 — Gửi lời chúc

**Người tham gia phù hợp:** Nhóm 25–45 tuổi  
**Thời gian:** 5 phút

**Nhiệm vụ giao:**
> "Hôm nay là ngày Phụ nữ Việt Nam. Hãy gửi lời chúc cho mẹ của bạn trong ứng dụng."

**Điểm quan sát:**
- Họ tìm "Lời chúc" từ nav hay từ Quick Action?
- Họ có hiểu cách liên kết lời chúc với sự kiện không?
- Nội dung mặc định (nếu có) có hữu ích không?

**Tiêu chí thành công:**
- [ ] Gửi được lời chúc < 4 thao tác

---

## Câu hỏi phỏng vấn sau phiên kiểm thử

### Câu hỏi chung (5 phút)

1. Nhìn lại buổi hôm nay, điều gì khiến bạn cảm thấy dễ nhất?
2. Điều gì làm bạn bực bội hoặc mất thời gian nhất?
3. Nếu bạn có thể thêm 1 tính năng, đó là gì?
4. Bạn sẽ giới thiệu ứng dụng này cho ai?
5. Chấm điểm từ 1–10 cho trải nghiệm tổng thể và giải thích tại sao.

### Câu hỏi với nhóm lớn tuổi (thêm)

6. Có lúc nào bạn muốn gọi con cháu để hỏi không? Lúc nào?
7. Chữ trên màn hình có đủ to không?
8. So với Zalo, cái nào dễ dùng hơn?

---

## Cách tổng hợp phản hồi

### Sau mỗi phiên
- Điền ngay vào Task Test Matrix (trạng thái ✅/⚠️/❌, số bước thực tế, trở ngại gặp).
- Ghi 3 câu trích dẫn nổi bật từ người dùng.
- Note: điểm lạ, hành vi không mong đợi, nơi người dùng dừng lại lâu nhất.

### Sau tất cả phiên
- Tổng hợp **5 vấn đề thường xuyên nhất** (xuất hiện ≥ 3/5 người).
- Tổng hợp **3 điểm tốt nhất** (được nhắc đến nhiều nhất).
- So sánh số bước thực tế vs. ước tính trong ma trận.
- Cập nhật `usability-findings.md` với evidence thật.
- Điều chỉnh độ ưu tiên trong `improvement-roadmap.md` nếu cần.

### Template ghi chú mỗi phiên

```
Người tham gia: [A/B/C — không ghi tên thật]
Nhóm: [25–45 / 45–60 / 60+]
Thiết bị: [Desktop / iPhone / Android]
Ngày: YYYY-MM-DD

Tác vụ | Kết quả | Số bước | Trở ngại | Trích dẫn
T1     |         |         |          |
T2     |         |         |          |
...

3 điều nổi bật nhất:
1.
2.
3.

Điểm NPS (0–10): ___
Lý do: ___
```
