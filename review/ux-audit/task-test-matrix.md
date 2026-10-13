# Ma trận Tác vụ × Persona — Golden Memories

> **Chú thích:**  
> ✅ Hoàn thành (xác nhận qua code/browser) | ⚠️ Có trở ngại | ❌ Khó hoàn thành | 🔲 Chưa kiểm thử  
> Số bước = ước tính thao tác (click/tap/nhập), **không phải** đo lường thực tế với người dùng thật.

---

## Tác vụ T1 — Đăng nhập / Tạo tài khoản

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A — First-time | ⚠️ | 4 bước | Không biết nhập email sẽ tạo tài khoản | Cần thêm copy "Chưa có tài khoản? Nhập email để tạo ngay" |
| B — Impatient | ✅ | 4 bước | — | OTP nhanh, không vấn đề |
| C — Low Literacy | ⚠️ | 4 bước | "OTP" không quen, không biết mở email | Cần giải thích inline |
| D — Older Adult | ⚠️ | 4 bước | Chữ nhỏ trên form (chưa xác nhận) | Cần test với Elder UI thật |
| E — Mobile-first | ✅ | 4 bước | Bàn phím ảo có thể che ô nhập | Responsive ổn theo code |
| F — Task-oriented | ✅ | 4 bước | — | — |
| G — Error-prone | ⚠️ | 5–6 bước | Nhập email sai → sửa → gửi lại | Rate limit được xử lý tốt (đếm ngược) |
| H — Returning | ✅ | 1 bước (Google) | — | Google SSO nhanh |

---

## Tác vụ T2 — Tạo gia đình

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ⚠️ | 3 bước | Không hiểu "tạo gia đình" là gì, có phải trả tiền không | Cần context giải thích |
| B | ✅ | 3 bước | — | Đủ nhanh |
| C | ⚠️ | 3 bước | Thuật ngữ "dòng họ" có thể lạ | — |
| D | 🔲 | — | Chưa kiểm thử với Elder | — |
| E | ✅ | 3 bước | — | — |
| F | ✅ | 3 bước | — | — |
| G | ⚠️ | 4 bước | Có thể nhập tên sai, cần edit lại | — |
| H | — | — | Đã có gia đình | — |

---

## Tác vụ T3 — Thêm người thân lớn tuổi (Elder)

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ❌ | 5+ bước | Không biết đường đến `/family-group/add-elder`; không hiểu mã riêng | Thiếu hướng dẫn nghiêm trọng |
| B | ⚠️ | 5 bước | Cần tìm đường vào tính năng | — |
| C | ❌ | — | Không biết mã dùng như thế nào | — |
| D | 🔲 | — | Vai Elder không tự thêm mình | — |
| E | ⚠️ | 5 bước | — | — |
| F | ⚠️ | 5 bước | — | Phụ thuộc Elder cài app |
| G | ❌ | — | Dễ gửi nhầm mã | — |
| H | ✅ | 5 bước | Đã biết đường | — |

---

## Tác vụ T4 — Thêm sự kiện sinh nhật

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ✅ | 4 bước | Có thể bị phân tán bởi Home trước khi tìm nút | Quick action "Sự kiện" trợ giúp |
| B | ✅ | 3 bước | — | Nút "Sự kiện" trong Làm nhanh dễ thấy |
| C | ⚠️ | 4 bước | Form có nhiều trường (loại, âm/dương, lặp lại) | Cần giá trị mặc định tốt |
| D | ⚠️ | 4 bước | Chọn ngày âm lịch phức tạp | — |
| E | ✅ | 3–4 bước | — | — |
| F | ✅ | 3 bước | — | Biết dùng Quick action |
| G | ⚠️ | 5 bước | Nhập sai ngày → cần xóa và nhập lại | — |
| H | ✅ | 3 bước | — | Đã quen form |

---

## Tác vụ T5 — Xem và upload ảnh

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ✅ | 2 bước | — | Nav item "Ảnh" rõ |
| B | ✅ | 2 bước | — | — |
| C | ⚠️ | 3 bước | Phân biệt "Ảnh" và "Kỷ niệm" chưa rõ | — |
| D | ✅ | 2 bước | Nếu chữ đủ lớn | Font scale hỗ trợ |
| E | ⚠️ | 2–3 bước | Upload trên mạng chậm cần progress | Presigned S3 — cần test thật |
| F | ✅ | 2 bước | — | — |
| G | ⚠️ | 3 bước | Upload nhầm ảnh — có undo/xóa không? | Cần kiểm tra delete photo flow |
| H | ✅ | 2 bước | — | — |

---

## Tác vụ T6 — Gửi lời chúc sinh nhật

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ⚠️ | 4 bước | Không biết "Lời chúc" = gửi tin nhắn chúc mừng | Label hơi mơ hồ |
| B | ✅ | 3 bước | — | Quick action có "Lời chúc" |
| C | ⚠️ | 4 bước | Không quen "Lời chúc" có thể liên kết với sự kiện | — |
| D | 🔲 | — | Trang chủ Elder khác | — |
| E | ✅ | 3 bước | — | — |
| F | ✅ | 3 bước | — | — |
| G | ⚠️ | 4 bước | — | — |
| H | ✅ | 2–3 bước | — | — |

---

## Tác vụ T7 — Kiểm tra thuốc người thân hôm nay

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ⚠️ | 3–4 bước | Phải cuộn xuống để thấy widget | — |
| B | ⚠️ | 3–4 bước | 2 đường vào không nhất quán (Home widget vs /health) | — |
| C | ❌ | — | Không biết đâu để check | — |
| D | 🔲 | — | Elder không xem được của người khác (theo rule) | — |
| E | ⚠️ | 3 bước | — | — |
| F | ⚠️ | 2–3 bước | Widget "Người thân hôm nay" cần scroll | — |
| G | ⚠️ | 3 bước | — | — |
| H | ✅ | 2 bước | Đã biết widget ở đâu | — |

---

## Tác vụ T8 — Nâng cấp gói dịch vụ

| Persona | Kết quả | Bước ước tính | Trở ngại | Ghi chú |
|---|---|---|---|---|
| A | ⚠️ | 5 bước | Không biết tại sao cần nâng cấp | Widget Dung lượng upsell quá sớm |
| B | ✅ | 5 bước | — | Mock checkout nhanh trên minipc |
| C | ⚠️ | 5 bước | Không hiểu "GB", "gói Basic" | — |
| D | — | — | Elder bị chặn khỏi trang này | Rule bảo vệ đúng |
| E | ✅ | 5 bước | — | — |
| F | 🔲 | — | Không phải use case của F | — |
| G | ⚠️ | 6 bước | — | — |
| H | ✅ | 5 bước | — | — |

---

## Tóm tắt điểm yếu nhất theo tác vụ

| Tác vụ | Persona tệ nhất | Điểm nóng |
|---|---|---|
| T1 — Đăng nhập | C, D | Không rõ tạo tài khoản tự động |
| T2 — Tạo gia đình | A | Thiếu context |
| T3 — Thêm Elder | A, C, G | Luồng phức tạp, thiếu hướng dẫn |
| T4 — Thêm sự kiện | C, G | Form nhiều trường, chọn âm lịch |
| T5 — Upload ảnh | E, G | Mạng chậm, undo |
| T6 — Lời chúc | A, C | Label mơ hồ |
| T7 — Check thuốc | C, B | 2 đường vào không nhất quán |
| T8 — Nâng cấp gói | A, C | Upsell sớm, thuật ngữ kỹ thuật |
