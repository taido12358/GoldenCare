# PHÂN TÍCH TÀI CHÍNH — GOLDEN MEMORIES

---
# PHÂN TÍCH ĐIỂM HÒA VỐN

## 1. Tổng quan

**Phân tích Điểm Hòa Vốn (Break-Even Analysis — BEA)** là một công cụ lập kế hoạch tài chính cơ bản, giúp xác định mức doanh thu hoặc sản lượng tối thiểu mà tại đó tổng doanh thu của doanh nghiệp bằng đúng tổng chi phí — tức là thời điểm hoạt động kinh doanh ngừng thua lỗ và bắt đầu tạo ra lợi nhuận. Điểm này được gọi là **Điểm Hòa Vốn (Break-Even Point — BEP)**, tại đó doanh nghiệp không lãi cũng không lỗ.

### Các Công Thức Cốt Lõi

**Điểm Hòa Vốn (tính theo đơn vị sản phẩm/dịch vụ):**

> BEP (đơn vị) = Chi Phí Cố Định / Lợi Nhuận Đóng Góp trên mỗi Đơn Vị

**Điểm Hòa Vốn (tính theo doanh thu):**

> BEP (doanh thu) = Chi Phí Cố Định / (1 − Tỷ Lệ Chi Phí Biến Đổi)

### Các Khái Niệm Chính

| Thuật ngữ | Định nghĩa |
|-----------|-----------|
| **Chi Phí Cố Định (Fixed Costs — FC)** | Chi phí không thay đổi bất kể số lượng người dùng hay giao dịch — ví dụ: lương đội ngũ kỹ thuật, phí thuê máy chủ cơ bản, chi phí văn phòng. |
| **Chi Phí Biến Đổi (Variable Costs — VC)** | Chi phí tăng tỷ lệ thuận với mức độ sử dụng — ví dụ: chi phí lưu trữ đám mây theo từng gia đình, băng thông, phí xác minh SMS/OTP. |
| **Lợi Nhuận Đóng Góp (Contribution Margin — CM)** | Doanh thu trên mỗi đơn vị trừ đi Chi Phí Biến Đổi trên mỗi đơn vị: **CM = Giá − VC mỗi đơn vị**. Đây là phần doanh thu từ mỗi đơn vị bán ra thực sự góp phần trang trải chi phí cố định và tạo ra lợi nhuận. |
| **Tỷ Lệ Chi Phí Biến Đổi** | Tổng Chi Phí Biến Đổi ÷ Tổng Doanh Thu — tỷ phần của mỗi đồng doanh thu bị chi phí biến đổi "ăn mòn". |

### Áp Dụng vào Mô Hình Đăng Ký / Freemium

Đối với Golden Memories, "đơn vị" được tính là **một thuê bao trả phí (một gia đình)**. Do sản phẩm vận hành theo **mô hình Freemium** — trong đó phần lớn các gia đình đăng ký sử dụng ứng dụng hoàn toàn miễn phí — phân tích còn phải tính đến **hiệu ứng kéo lùi của Freemium (Freemium drag)**: gánh nặng chi phí liên tục phát sinh từ người dùng gói miễn phí, những người tiêu thụ dung lượng lưu trữ đám mây và băng thông nhưng không đóng góp bất kỳ khoản doanh thu nào.

Công thức BEP điều chỉnh trở thành:

> Lợi Nhuận Đóng Góp Thuần / Thuê Bao Trả Phí = CM\_trả\_phí − (N\_miễn\_phí × VC\_miễn\_phí)

Trong đó N\_miễn\_phí là số người dùng gói miễn phí được "gánh" bởi mỗi thuê bao trả phí (xác định bởi tỷ lệ chuyển đổi), và VC\_miễn\_phí là chi phí biến đổi hàng tháng để phục vụ một người dùng gói miễn phí.

---

## 2. Tại Sao Phân Tích Điểm Hòa Vốn Quan Trọng với Golden Memories

Một số đặc điểm cấu trúc của Golden Memories khiến Phân tích Điểm Hòa Vốn trở nên đặc biệt quan trọng:

### a) Mô Hình Freemium Tạo Ra Áp Lực Chi Phí Bất Đối Xứng

Phần lớn người dùng sẽ không bao giờ trả tiền. Doanh thu chỉ được tạo ra khi người quản lý gia đình (vai trò *con cháu*) chủ động nâng cấp lên gói trả phí. Điều này có nghĩa là một tỷ lệ lớn trong tổng số người dùng đã đăng ký tạo ra chi phí hạ tầng thực sự — lưu trữ, băng thông CDN, truy vấn cơ sở dữ liệu — trong khi không đóng góp bất kỳ đồng doanh thu nào. Nếu không có tính toán BEP rõ ràng, đội ngũ có nguy cơ để chi phí tăng trưởng nhanh hơn doanh thu có thể bù đắp, âm thầm đốt cháy nguồn vốn dự trữ.

### b) Sẵn Sàng cho Nhà Đầu Tư và Uy Tín Tài Chính

Là một startup FamilyTech giai đoạn đầu nhắm vào thị trường Việt Nam, Golden Memories sẽ cần vốn hạt giống (seed) hoặc vốn thiên thần (angel investment) để đạt đến quy mô người dùng đủ để tự duy trì. Con số BEP chuyển hóa một tầm nhìn sản phẩm trừu tượng thành một **mốc tài chính cụ thể, gắn với thời hạn**: nhà đầu tư có thể thấy rõ sản phẩm cần có chính xác bao nhiêu gia đình trả phí — không phải bao nhiêu lượt tải — trước khi doanh nghiệp ngừng tiêu thụ vốn. Sự cụ thể này thuyết phục hơn nhiều so với các dự báo số lượng người dùng đơn thuần.

### c) Xác Thực Chiến Lược Định Giá

Ba gói đăng ký — FREE (0 đồng), PREMIUM (29.000 đồng/tháng) và FAMILY+ (59.000 đồng/tháng) — phải đồng thời thỏa mãn hai ràng buộc cạnh tranh nhau: vừa phải phù hợp túi tiền của các gia đình trung lưu Việt Nam, vừa phải tạo ra lợi nhuận đóng góp dương sau khi trừ đi chi phí biến đổi theo từng người dùng. BEA xác nhận liệu các mức giá đã chọn có khả thi về mặt thương mại hay cần điều chỉnh trước khi ra mắt.

### d) Hiệu Chỉnh Ngân Sách Marketing (CAC so với LTV)

Chi Phí Thu Hút Khách Hàng (Customer Acquisition Cost — CAC) phải được duy trì thấp hơn Giá Trị Vòng Đời Khách Hàng (Customer Lifetime Value — LTV) để doanh nghiệp có lãi. BEP trực tiếp đặt ra một ngưỡng trần: nếu sản phẩm hòa vốn tại 8.700 gia đình trả phí và thị trường có thể tiếp cận trong Năm 1 ước tính là 50.000 gia đình Việt Nam đang hoạt động số tích cực, đội ngũ phải đạt mức thâm nhập thị trường 17,4% — một con số xác định mức độ tích cực cần thiết của phễu marketing và CAC tối đa cho phép.

### e) Tỷ Lệ Chuyển Đổi Là Đòn Bẩy Vận Hành Chủ Chốt

Trong mô hình Freemium, tỷ lệ chuyển đổi (phần trăm người dùng miễn phí nâng cấp lên gói trả phí) là đòn bẩy mạnh nhất tác động đến lợi nhuận. BEA làm cho mức độ nhạy cảm này trở nên rõ ràng: tăng từ 5% lên 10% tỷ lệ chuyển đổi giúp giảm hơn một nửa tổng số người dùng cần thiết để hòa vốn. Insight này định hướng lộ trình kỹ thuật và sản phẩm — tối ưu hóa quy trình onboarding, thông báo nhắc nâng cấp trong ứng dụng và tính năng dùng thử trở thành ưu tiên đầu tư hàng đầu, không phải chỉ là "tính năng thêm nếu có thời gian".

### f) Quản Lý Cash Runway trong Hệ Sinh Thái Startup Việt Nam

Môi trường gọi vốn giai đoạn đầu tại Việt Nam vẫn đang trong quá trình trưởng thành, và các vòng gọi vốn có thể bị trì hoãn nhiều tháng. Biết được BEP cho phép đội ngũ sáng lập tính toán chính xác bao nhiêu tháng hoạt động là bền vững ở mức burn rate (tốc độ đốt tiền) hiện tại và xác định những cột mốc doanh thu nào kết thúc giai đoạn đốt tiền — đầu vào thiết yếu cho quản lý ngân quỹ và quyết định tiếp tục/dừng lại khi tuyển thêm nhân sự hay tăng ngân sách marketing.


---

## 3. VỐN ĐẦU TƯ BAN ĐẦU (CAPEX — Năm 2025)

| STT | Hạng Mục | Đơn Vị | SL | Đơn Giá (VND) | Thành Tiền (VND) | Ghi Chú |
|-----|---------|--------|----:|-------------:|----------------:|---------|
| **Tài Sản Cố Định Hữu Hình** | | | | | | |
| 1 | Laptop / Máy tính làm việc | Cái | 5 | 15.000.000 | 32.000.000 | Dev + Design + PM |
| 2 | Màn hình phụ, phụ kiện | Bộ | 5 | 1.000.000 | 5.000.000 | |
| 3 | Router WiFi | Cái | 1 | 400.000 | 400.000 | |
| **Tổng Tài Sản Hữu Hình** | | | | | **37.400.000** | 45,4% |
| **Chi Phí Phát Triển Sản Phẩm** | | | | | | |
| 4 | Thiết kế UI/UX (Figma, prototype) | Lần | 1 | 6.000.000 | 6.000.000 | |
| 5 | Phát triển App React Native MVP | Lần | 1 | 20.000.000 | 20.000.000 | |
| 6 | Hạ tầng backend ban đầu (server, domain, SSL) | Gói | 1 | 3.500.000 | 3.500.000 | |
| 7 | Đăng ký doanh nghiệp, tư vấn pháp lý | Lần | 1 | 3.500.000 | 3.500.000 | |
| 8 | Nghiên cứu thị trường & khảo sát người dùng | Lần | 1 | 4.000.000 | 4.000.000 | |
| 9 | Marketing pre-launch (mạng xã hội, KOL test) | Lần | 1 | 5.000.000 | 5.000.000 | |
| 10 | Dự phòng rủi ro (contingency) | Lần | 1 | 3.000.000 | 3.000.000 | |
| **Tổng Chi Phí Phát Triển** | | | | | **45.000.000** | 54,6% |
| **TỔNG CAPEX** | | | | | **82.400.000** | 100% |

> **Nguồn vốn:** Vốn góp của nhóm sáng lập + vốn hạt giống (seed funding) = **300.000.000 VND**. Phần còn lại (217.600.000) giữ làm vốn lưu động cho giai đoạn đầu.

---

## 4. CHI PHÍ CỐ ĐỊNH HÀNG NĂM (OPEX)

| Nhóm | Hạng Mục Chi Tiết | Nhân Sự / Quy Mô | 2026 (VND/năm) | 2027 (VND/năm) | 2028 (VND/năm) |
|------|-----------------|-----------------|---------------:|---------------:|---------------:|
| **Nhân Sự Cốt Lõi** | Mobile & Backend Developer | 2 FTE | 60.000.000 | 75.000.000 | 100.000.000 |
| | Web React & QA Tester | 2 FTE | 60.000.000 | 75.000.000 | 100.000.000 |
| | Product Manager & UX Designer | 1 FTE | 24.000.000 | 36.000.000 | 48.000.000 |
| **Hạ Tầng Kỹ Thuật** | AWS RDS + Server Compute + CDN | Duy trì tối thiểu | 57.600.000 | 72.000.000 | 96.000.000 |
| | SMS/OTP, tổng đài, phí cổng thanh toán | Phần cố định | 26.400.000 | 33.000.000 | 44.000.000 |
| **Marketing & Tăng Trưởng** | Quảng cáo số (Facebook/Zalo/TikTok) | Ngân sách tối thiểu | 60.000.000 | 72.000.000 | 96.000.000 |
| | Content & Cộng đồng gia đình | Sản xuất nội dung | 60.000.000 | 72.000.000 | 96.000.000 |
| **Vận Hành & Pháp Lý** | CSKH, kế toán (thuê ngoài) | Bán thời gian | 24.000.000 | 30.000.000 | 48.000.000 |
| | Pháp lý, thuế, bản quyền phần mềm | Hành chính | 12.000.000 | 15.000.000 | 32.000.000 |
| **TỔNG OPEX** | | | **384.000.000** | **480.000.000** | **660.000.000** |
| *(Quy tháng)* | | | *(32.000.000/tháng)* | *(40.000.000/tháng)* | *(55.000.000/tháng)* |

---

## 5. CHI PHÍ BIẾN ĐỔI (COGS)

Chi phí biến đổi tăng theo số lượng thuê bao, bao gồm lưu trữ Cloudflare R2, băng thông, SMS OTP và phí cổng thanh toán.

### 5.1 Chi Phí Biến Đổi Theo Gói

| Gói | VC / Thuê Bao / Tháng (VND) | Thành Phần Chính |
|-----|---------------------------:|-----------------|
| Free (1 GB) | 2.160 | Lưu trữ 1GB R2 + băng thông tối thiểu |
| Basic (5 GB) | 8.000 | Lưu trữ 5GB + SMS + phí thanh toán |
| Standard (20 GB) | 25.000 | Lưu trữ 20GB + SMS + phí thanh toán |
| Premium (50 GB) | 45.000 | Lưu trữ 50GB + ưu tiên CDN + SMS |

**VC Hỗn Hợp (Paid):** (0,50 × 8.000) + (0,35 × 25.000) + (0,15 × 45.000) = **19.450 VND/tháng**

### 5.2 Tổng COGS Hàng Năm

| Năm | Gia Đình Trả Phí (Avg) | COGS (VND) | COGS/Doanh Thu |
|-----|----------------------:|----------:|:--------------:|
| 2026 | ~600 (avg T4–T12) | 250.967.300 | 47,8% |
| 2027 | ~3.700 (avg) | 1.745.232.000 | 47,8% |
| 2028 | ~9.750 (avg) | 4.517.240.000 | 47,8% |