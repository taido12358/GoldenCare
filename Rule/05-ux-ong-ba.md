# 04 — Luật UX cho chế độ Ông bà (elder)

Đây là quy tắc **bắt buộc** khi code màn hình/trang dành cho người dùng `role: elder` (55+). Không được vi phạm.

1. **1 thao tác = 1 hành động.** Việc quan trọng không bao giờ cần 2 bước.
2. **Cỡ chữ tối thiểu 18sp** ở chế độ Ông bà (chế độ thường: 14sp). App dùng `ElderText` + `getTypography` theo `user.font_size`.
3. **Nút bấm tối thiểu 56×56dp** — đủ to cho ngón tay người lớn tuổi.
4. **Tương phản màu ≥ 4.5:1** (WCAG AA).
5. **Không menu nhiều tầng** — tối đa 2 cấp điều hướng.
6. **Luôn có nút Back rõ ràng** — không phụ thuộc cử chỉ vuốt.
7. **Ngôn ngữ ấm áp** — không dùng từ kỹ thuật hay cảnh báo lạnh lùng.
8. **Không hiển thị thanh toán / dung lượng / gói cước cho Ông bà** — chỉ Con cháu thấy.

## Tham chiếu thực tế trong code

- **App:** `src/screens/home/ElderHomeScreen.tsx`, các màn `Elder*` (ElderGreetings, ElderMedicationReminder…). Tab bar tự phóng to icon/label khi `isElder`.
- **Web:** `web/src/pages/home/ElderHomePage.tsx` — nút lớn 1 chạm, chữ to, tương phản cao. **Giữ tối giản, không trang trí thừa** (không thêm hero gradient/animation rườm rà vào trang elder).

## Khi build mới cho elder

- Ưu tiên `ElderText`, biến thể `isElderMode` của component (GreetingCard, HealthStat).
- Nút to, ít lựa chọn trên một màn.
- Không badge dung lượng, không CTA nâng cấp gói.

## Vào ứng dụng & cài đặt (web) — ADR-0010

- **Ông bà không tự đăng ký/đăng nhập bằng email.** Con cháu (admin gia đình) tạo hộ tài khoản ở *Cài đặt → Thành viên → Thêm ông bà*, ông bà quét QR/mở link **một lần** (`/pair`). Trang `/pair` chỉ có **một nút to**, lời ấm áp; link dùng 1 lần, hết hạn 24 giờ.
- **Cài ra màn hình chính** (PWA): thẻ `InstallCard` trên "Hôm nay" (Android: nút cài; iPhone: hướng dẫn 2 bước) — có nút "Để sau".
- **"Hôm nay" là một trang phẳng**: mỗi việc một thẻ lớn (thuốc, nước, đi bộ, sắp tới), không emoji làm icon, không hero/gradient/animation. Hành động chính "Đã uống" dùng màu xanh (tương phản chữ trắng 5.4:1; cam thương hiệu chỉ đạt 3.6:1 nên chỉ dùng cho chữ ≥ 24 px đậm).
- **"Kể chuyện" (ghi âm):** một trang, ba bước, mỗi bước MỘT nút to (Bấm để kể → Dừng lại → Lưu câu chuyện); không tự lưu khi chưa bấm Lưu; văn bản máy nhận dạng luôn cho sửa; lời báo lỗi ấm áp (xin quyền micro, hết dung lượng…).
- **Trợ lý hỏi–đáp:** trả lời bằng chữ ≥ 22 px **và** đọc thành tiếng; có câu hỏi mẫu chạm một lần (không bắt gõ); tình huống nguy hiểm hiển thị nổi bật + nút **Gọi 115** ≥ 64 px. Trợ lý **không bao giờ** tư vấn liều thuốc, chẩn đoán hay hứa chữa; chỉ nhắn con cháu khi ông bà bấm đồng ý.
- **Ghi dữ liệu sức khỏe không được "giả thành công"**: cập nhật lạc quan phải hoàn lại + báo lỗi rõ khi API thất bại.
