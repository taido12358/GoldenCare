# Tổng hợp kỹ thuật — GoldenCare / Golden Memories

> **Thời điểm đo:** 2026-10-08 (10:50 giờ VN) · **Hệ thống:** https://goldenmemories.vn, `api.goldenmemories.vn`, `adminexe.goldenmemories.vn` — VPS Nhân Hòa 4 GB RAM, Docker, Cloudflare Tunnel, bản `d019387`.
> **Cách đo:** (1) truy vấn **chỉ đọc** vào DB production (không trích dữ liệu cá nhân); (2) đọc trạng thái container/log trên VPS; (3) đo chủ động từ máy phát triển (curl + trình duyệt Edge headless) vào các trang công khai; (4) đọc lại mã nguồn. Không có thao tác ghi nào lên production.
> **Đọc trước:** hệ thống hiện **không có công cụ đo lường chuyên dụng** (không web analytics, không giám sát uptime ngoài, không giám sát lỗi) và lượng người dùng còn rất nhỏ, phần lớn là tài khoản demo/nội bộ. Vì vậy mỗi chỉ số bên dưới ghi rõ **độ tin cậy**. Con số nào là *ước lượng/đại diện (proxy)* đều được ghi như vậy — không con số nào được "làm tròn cho đẹp".

---

## 0. Bảng tóm tắt chỉ số

| Chỉ số | Giá trị | Độ tin cậy | Mục |
|---|---|:-:|:-:|
| **Tốc độ tải** — TTFB trang chủ (median, qua Cloudflare, đo từ VN) | **304 ms** (281–516 ms, n=10) | 🟢 Đo trực tiếp | §1.1 |
| TTFB `/health` API · `/v1/auth/config` | 328 ms · 406 ms (xử lý trong API: ~1 ms) | 🟢 | §1.1 |
| FCP / LCP trang chủ, desktop, cache lạnh (median n=5) | **0,66 s / 1,65 s** | 🟡 Lab, 1 điểm đo | §1.2 |
| LCP trang chủ, mô phỏng 4G chậm + CPU ×4 | **4,1 s** (mức "kém" > 4 s) | 🟡 Lab | §1.2 |
| CLS (độ ổn định bố cục) | 0,17 (desktop) · 0,59–3,6 (mô phỏng điện thoại) — **vượt ngưỡng 0,1** | 🟡 Cần xác nhận bằng Lighthouse | §1.2 |
| Dung lượng tải lần đầu | 427 KB / 23 request (trang chủ); 523 KB / 30 request (đăng nhập) | 🟢 | §1.3 |
| **Uptime** — container nền tảng | MySQL + Cloudflare Tunnel chạy liên tục **16 ngày 19 giờ, 0 lần khởi động lại, 0 OOM** | 🟢 | §2 |
| Uptime — khả dụng công khai (%) | **Chưa đo** (không có probe ngoài). Cận dưới tính toán ≈ 99,3%; ước lượng thực tế ≥ 99,9% | 🔴 Ước lượng | §2.3 |
| Sự cố làm API mới không lên | 4 lần (2 sự cố: 10-01, 10-03), đều tự rollback, ~20 phút cộng dồn | 🟢 (từ log) | §2.2 |
| **Tỉ lệ lỗi** (HTTP 5xx lịch sử) | **Không tính được** — log container mất sau mỗi lần deploy | 🔴 | §3 |
| Tỉ lệ lỗi — thay thế đo được | 90/90 request thử trả 200; 0 lỗi tài nguyên trong 40 lần tải trang; MySQL `Slow_queries=0`, `Aborted_connects=1/145.071` | 🟡 | §3 |
| **Bounce rate** | **Không đo được** (không ghi nhận điểm thoát). Đại diện: **53,9%** phiên đăng nhập chỉ có 1 sự kiện | 🔴 Proxy | §5.4 |
| **Thời lượng phiên** | Median **0 s**, p90 **22 phút** (phiên đăng nhập, bỏ poll, n=102) — **chỉ là cận dưới** | 🔴 Proxy | §5.4 |
| **Trang/phiên** | **Không đo được**. Đại diện: 1,75 sự kiện và 1,56 đường dẫn khác nhau/phiên | 🔴 Proxy | §5.4 |
| **Traffic** | 199 lượt vào web trong 18 ngày (≈ 11/ngày; 59% là khách chưa đăng nhập); 77 lượt vào trang chủ khách | 🟡 | §5.1 |
| Người dùng hoạt động | DAU hôm nay 11 · WAU 14 · MAU 21 trên 30 tài khoản; DAU trung bình 4,1 | 🟡 Có nhiễu demo | §5.2 |
| Giữ chân | 7/21 người dùng hoạt động ≥ 3 ngày khác nhau; 5/21 ≥ 7 ngày | 🟡 | §5.5 |
| Tài nguyên máy chủ | RAM dùng 1,46/4,4 GB · ổ 22/89 GB (26%) · API 28 MB · MySQL 330 MB · load 0,22 | 🟢 | §6 |

Chú giải: 🟢 đo trực tiếp, lặp lại được · 🟡 đo được nhưng có giới hạn (mẫu nhỏ, một điểm đo, hoặc dữ liệu có nhiễu) · 🔴 không đo được hoặc chỉ là ước lượng/đại diện.

---

## 1. Tốc độ tải (Load speed)

### 1.1 Phía mạng/máy chủ — curl, 10 lần mỗi URL (HTTPS, qua Cloudflare, đo từ Việt Nam; median tính bằng chương trình)

| URL | HTTP | DNS | Kết nối TCP | TLS xong | **TTFB median** | TTFB min–max | Kích thước |
|---|:-:|--:|--:|--:|--:|--:|--:|
| `goldenmemories.vn/` | 10×200 | 16 ms | 70 ms | 180 ms | **304 ms** | 281–516 ms | 1,4 KB (nén) |
| `goldenmemories.vn/login` | 10×200 | 16 ms | 94 ms | 250 ms | **438 ms** | 282–797 ms | 1,4 KB |
| `api.goldenmemories.vn/health` | 10×200 | 16 ms | 62 ms | 188 ms | **328 ms** | 265–609 ms | 39 B |
| `api.goldenmemories.vn/v1/auth/config` | 10×200 | 16 ms | 71 ms | 226 ms | **406 ms** | 281–485 ms | 136 B |
| `adminexe.goldenmemories.vn/` | 10×200 | 16 ms | 78 ms | 266 ms | **484 ms** | 266–781 ms | 542 B |

- 50/50 request thành công (HTTP 200); một đợt đo trước đó (40 request, cùng 5 URL) cũng 40/40 HTTP 200 với TTFB median 290–446 ms. Giá trị dao động giữa các đợt (±100 ms) do mạng.
- TTFB gần như hoàn toàn là độ trễ mạng + TLS: thời gian xử lý trong API cho `/health` chỉ **1 ms** (dòng log `GET /health 200 1ms`). Nút cổ chai khi mở trang không phải máy chủ.
- Điểm đo duy nhất (máy ở Việt Nam). Chưa đo từ thiết bị di động thật, từ tỉnh khác, hay từ nước ngoài. Cloudflare cache tĩnh nên các lần sau nhanh hơn lần đầu.

### 1.2 Phía trình duyệt — Edge headless, 5 lần/cấu hình, lấy median

Hai hồ sơ: **Desktop** không giới hạn; **Điện thoại 4G chậm** = viewport 390×844, băng thông 1,6 Mbps, RTT 150 ms, CPU chậm ×4. Chỉ đo **trang công khai** (chưa đăng nhập).

| Trang | Hồ sơ | Cache | TTFB | **FCP** | **LCP** | Load | **CLS** | Request | Dung lượng | JS |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|
| `/` | Desktop | Lạnh | 194 ms | **664 ms** | **1.648 ms** | 505 ms | 0,166 | 23 | 427 KB | 184 KB |
| `/` | Desktop | Ấm | 117 ms | 292 ms | 920 ms | 220 ms | 0,331 | 22 | 2 KB | 0 |
| `/login` | Desktop | Lạnh | 125 ms | 708 ms | 716 ms | 377 ms | 0,236 | 30 | 523 KB | 279 KB |
| `/login` | Desktop | Ấm | 121 ms | 460 ms | 504 ms | 208 ms | 0,181 | 28 | 2 KB | 0 |
| `/` | Điện thoại 4G chậm | Lạnh | 122 ms | 1.748 ms | **4.116 ms** | 1.362 ms | **0,585** | 23 | 427 KB | 184 KB |
| `/` | Điện thoại 4G chậm | Ấm | 118 ms | 2.036 ms | 3.044 ms | 293 ms | 0 | 22 | 2 KB | 0 |
| `/login` | Điện thoại 4G chậm | Lạnh | 121 ms | 2.088 ms | 2.104 ms | 1.362 ms | **3,597** | 30 | 522 KB | 279 KB |
| `/login` | Điện thoại 4G chậm | Ấm | 109 ms | 924 ms | 932 ms | 312 ms | **2,719** | 29 | 2 KB | 0 |

0 request lỗi (≥ 400) trong cả 40 lần tải.

**Đối chiếu ngưỡng Core Web Vitals** (tốt / cần cải thiện / kém): FCP ≤ 1,8 s / ≤ 3 s; LCP ≤ 2,5 s / ≤ 4 s; CLS ≤ 0,1 / ≤ 0,25; TTFB ≤ 0,8 s.

| Chỉ số | Desktop | Điện thoại 4G chậm |
|---|---|---|
| TTFB | 🟢 Tốt | 🟢 Tốt |
| FCP | 🟢 Tốt (0,66 s) | 🟢/🟡 Sát ngưỡng (1,75–2,09 s) |
| LCP | 🟢 Tốt (0,7–1,6 s) | `/` 🔴 Kém (4,1 s); `/login` 🟢 Tốt (2,1 s) |
| CLS | 🟡 Cần cải thiện (0,17–0,24) | 🔴 Kém (0,59 – 3,6) |

**Nhận định & hạn chế:**
- Tốc độ **tải** tốt (ứng dụng chia nhỏ mã, trang đăng nhập cần 279 KB JS lần đầu, cache ấm gần như không tải gì).
- **CLS cao là điểm đáng lưu ý nhất** — nhất là `/login` khi mô phỏng điện thoại (2,7–3,6, cao gấp 10–30 lần ngưỡng tốt). Đã ghi vào bug list (N02). Nguyên nhân **chưa xác định**: nghi do bố cục dịch chuyển khi font/ảnh/nội dung `lazy` được nạp; cũng có thể một phần do cách trình duyệt headless mô phỏng viewport, nên **cần xác nhận bằng Lighthouse/PageSpeed Insights trước khi kết luận**.
- Đây là số đo *lab* (môi trường giả lập), 1 điểm đo, 5 lần/cấu hình, **không phải số liệu người dùng thật (field data)**. LCP/FCP mô phỏng 4G có nhiễu (FCP cache ấm lớn hơn cache lạnh ở một ô là do dao động của việc giả lập CPU).
- Chưa đo các trang sau đăng nhập (Trang chủ, Dòng thời gian, Cây dòng họ…) — đây là nơi người dùng thật dành thời gian. Kiểm thử hiệu năng **cây dòng họ** đã được thực hiện riêng trên MySQL thật (tài liệu `family-tree-plan.md` §7) và có cache đồ thị 5 giây.

### 1.3 Trọng lượng tài nguyên
- Lần đầu: 427 KB (trang chủ) – 523 KB (đăng nhập); lần sau: ~2 KB (cache ấm).
- 22–30 request/trang; JS 184–279 KB (đã nén).
- Ảnh người dùng được nén 2 cỡ phía client trước khi upload (ảnh gốc + thumbnail); nginx cache ảnh 1 ngày; mỗi tệp tối đa 15 MB.

### 1.4 Đổi tab trong ứng dụng (sau đăng nhập) — đo 2026-10-10, bản `2c4e691`
- **Vấn đề người dùng báo:** đổi tab Trang chủ → Lịch… chậm. Nguyên nhân tìm được trong mã: (a) hiệu ứng chuyển trang bắt trang mới chờ trang cũ mờ xong ~0,22 s; (b) file của từng trang chỉ tải khi bấm; (c) mỗi lần vào đều hiện vòng xoay cho tới khi mọi API trả về — từ máy dev tới API production mỗi lượt gọi mất ~0,5–1,4 s (curl, 3 lần; gồm bắt tay TLS).
- **Đã sửa (`2c4e691`):** bỏ chờ hiệu ứng thoát; tải trước mã 9 trang chính khi trình duyệt rảnh (bỏ qua nếu bật tiết kiệm dữ liệu); đệm RAM kiểu "hiện ngay dữ liệu lần trước, làm mới ngầm" cho Trang chủ, Lịch, Ảnh, Lời chúc, Sức khỏe — xoá đệm khi có thao tác ghi, đăng nhập, đăng xuất.
- **Số đo (Edge headless, 1 lượt, API GIẢ — không phải API production):**

| Điều kiện | Lần đầu vào tab | Quay lại tab |
|---|---|---|
| Bản dev, API giả trễ 500 ms | 1,10–1,15 s | 19–50 ms |
| Bản đang chạy `goldenmemories.vn`, API giả không trễ (chunk lấy từ mạng thật) | 74–124 ms | 18–40 ms |

- **Độ tin cậy: 🟡 lab, đo 1 lượt.** Không đo "trước khi sửa" (không giữ bản cũ để so), nên mức cải thiện thực tế là suy từ cơ chế, không phải so sánh cặp. Lần đầu vào mỗi tab vẫn chờ API thật (~0,5–1,4 s ở mạng hiện tại). Cần field data (web analytics) để biết người dùng thật thấy gì.
- **Rủi ro mới cần theo dõi:** dữ liệu đệm có thể "cũ" tới vài giây nếu người khác vừa sửa (sau đó tự làm mới ở nền). Khoá đệm đều theo id gia đình/người dùng; đệm xoá khi đăng nhập/đăng xuất nên máy dùng chung không lộ dữ liệu người trước.
- **Kiểm tra giao diện trên bản chạy thật (API giả):** hướng dẫn trang chủ 5 bước (1440 px) và 4 bước (390 px) đều nằm trên cùng + trong màn hình; 7 trang công khai có nội dung; 0 lỗi console; 0 phản hồi ≥400 từ site; Cài đặt không còn "Giao diện tối".

---

## 2. Uptime & độ sẵn sàng

### 2.1 Bằng chứng đo được trên VPS (2026-10-08 10:50)

| Thành phần | Khởi động lần cuối (UTC) | Chạy liên tục | Khởi động lại | OOM | Healthcheck |
|---|---|---|--:|:-:|:-:|
| Máy chủ (VPS) | 2026-09-21 ~07:28 | **16 ngày 20 giờ** | — | — | — |
| MySQL | 2026-09-21 08:18 | **16 ngày 19,5 giờ** (bộ đếm MySQL: 1.452.706 s) | **0** | không | healthy |
| Cloudflare Tunnel | 2026-09-21 08:19 | 16 ngày 19,5 giờ | **0** | không | — |
| API | 2026-10-08 03:45 | 5 giờ (tạo lại ở lần deploy cuối) | 0 | không | healthy |
| Web / Web-admin | 2026-10-08 03:45 | 5 giờ | 0 | không | healthy |

Thời gian chạy liên tục của máy chủ + MySQL + tunnel khớp với ngày go-live 2026-09-21: **không có lần sập máy, khởi động lại hay OOM nào kể từ đó**. API/web được tạo lại mỗi lần deploy nên thời gian chạy của chúng ngắn là bình thường.

### 2.2 Deploy và sự cố (log autodeploy trên VPS, 2026-09-21 → 10-08)

| Chỉ số | Giá trị |
|---|---|
| Commit mới phát hiện / deploy thành công | 127 / **123** |
| Deploy thất bại (tự rollback) | **4** (2 sự cố) |
| Tỉ lệ thành công | **96,9%** (123/127); 100% (26/26) trong phần log từ 10-06 |
| Thời lượng một lần deploy thành công (n=26, từ 10-06) | trung bình **77 giây**, nhanh nhất 6 s (không đổi mã nặng), chậm nhất 102 s |
| Thời lượng một lần deploy thất bại | 4 m 19 s → 6 m 03 s (build + chờ healthcheck + rollback) |

Hai sự cố (chi tiết ở `01_…` §4.8): **2026-10-01 23:26–23:44** (3 lần thất bại liên tiếp) và **2026-10-03 13:24–13:33** (1 lần), cùng nguyên nhân: migration dùng cú pháp `ADD COLUMN IF NOT EXISTS` mà MySQL 8.0 không hỗ trợ → entrypoint lặp 15 lần rồi dừng → API không healthy → autodeploy tự rollback về bản trước (web tĩnh vẫn phục vụ trong thời gian đó).

### 2.3 Tính toán độ sẵn sàng công khai — ước lượng, KHÔNG phải số đo

Không có probe bên ngoài, nên không thể tuyên bố một con số uptime thật. Cận trên/dưới tính từ dữ liệu có:

- Tổng thời gian từ go-live: 16,8 ngày ≈ **24.200 phút**.
- *Trường hợp xấu nhất* (coi toàn bộ cửa sổ deploy là API ngừng): 123 lần × 77 s ≈ 158 phút + sự cố thất bại ≈ 20 phút ⇒ ≈ 178 phút ⇒ **≥ 99,26%**.
- *Thực tế* kỳ vọng cao hơn nhiều: trong lúc build, container API cũ vẫn phục vụ; chỉ lúc thay container (+ chạy migration) mới gián đoạn vài giây; web tĩnh tách container riêng. Chỉ có 4 cửa sổ (≈ 20 phút) mà API mới chắc chắn không phục vụ ⇒ ước lượng **≥ 99,9%**.
- ⇒ **Đề xuất:** cắm 1 probe ngoài (UptimeRobot/Better Stack/Cloudflare Health Checks) vào `https://api.goldenmemories.vn/health` và `https://goldenmemories.vn/` (xem §7) để có số thật sau 30 ngày.

Các biện pháp duy trì sẵn sàng đang có: healthcheck cho api/web/web-admin/mysql; `restart: unless-stopped`; autodeploy tự rollback mã; cron sao lưu 02:00 hằng ngày (giữ 14 ngày) đã diễn tập khôi phục; ufw + fail2ban; VPS chỉ mở SSH. **Chưa có:** sao lưu ngoài VPS, cảnh báo khi sập, failover (đơn máy, đơn instance).

---

## 3. Tỉ lệ lỗi (Error rate)

**Không tính được tỉ lệ lỗi HTTP lịch sử.** Lý do (đã kiểm tra trực tiếp): API ghi mỗi request 1 dòng (`METHOD URL STATUS Xms`) ra stdout, nhưng

1. log container **bị xoá mỗi lần deploy** (container tạo lại) — hiện chỉ còn 75 dòng từ 03:45 UTC; trong 17 ngày đã có 127 lần deploy;
2. log xoay vòng tối đa 3 × 10 MB;
3. không có giám sát lỗi (Sentry/GlitchTip) và không có handler `unhandledRejection`/`uncaughtException` (F-029, F-044).

**Bằng chứng thay thế đo được:**

| Chỉ báo | Kết quả |
|---|---|
| 90 request thử đến 5 endpoint công khai (2 đợt) | 90/90 HTTP 200 (0% lỗi) |
| 40 lần tải trang trong trình duyệt | 0 request ≥ 400 |
| MySQL `Slow_queries` (cả vòng đời 16,8 ngày) | **0** |
| MySQL `Aborted_connects` | 1 / 145.071 kết nối (0,0007%) |
| `Max_used_connections` | 12 / 151 |
| Đăng nhập email OTP | 36 mã gửi → 29 dùng thành công = **80,6%** (phần còn lại gồm mã hết hạn/nhập sai/xin lại; không phải lỗi hệ thống) |
| Đăng nhập admin | 15 thành công / 4 thất bại |
| Ghép ông bà bằng QR | 7 mã → 5 dùng (71%) |
| Deploy | 96,9% thành công (xem §2.2) |
| Lỗi phát hiện qua kiểm thử và rà soát | Xem `01_…` §4: 47 phát hiện audit, 4 deploy lỗi; 450/450 test tự động đạt (master sau TASK-059) |

**Kết luận:** chưa có dấu hiệu lỗi thời gian chạy trong các phép đo trực tiếp, nhưng **vắng mặt dữ liệu ≠ không có lỗi**. Đây là rủi ro vận hành số 1 (F-029): nếu một lỗi 500 xảy ra với người dùng thật, hiện không có ai được báo.

---

## 4. Hiệu năng API & cơ sở dữ liệu

| Hạng mục | Giá trị |
|---|---|
| Thời gian xử lý /health | ~1 ms (log máy chủ) |
| Độ trễ API trên **bản sao dữ liệu production** (mã mới master, trong VPS, 2026-10-09) | 320 lệnh GET trên 40 gia đình thật (dashboard, members, memories, subscription, events, 	asks/today): **p50 10 ms, p95 19 ms, max 354 ms**, 100% HTTP 200 (1 lệnh 403 đúng thiết kế). Đây là đo cục bộ trong VPS (không gồm mạng/Cloudflare), một người dùng tuần tự — **chưa phải đo tải** |
| DB | MySQL 8.0.46, `utf8mb4`, 44 bảng, **3,64 MB** tổng (bảng lớn nhất: `notifications` 0,81 MB, `visit_logs` 0,34 MB, `medication_logs` 0,30 MB) |
| Tải truy vấn | 351.384 truy vấn / 16,8 ngày ≈ **0,24 truy vấn/giây**; 145.071 kết nối (≈ 1 kết nối/10 giây — chủ yếu healthcheck + pool) |
| Kết nối tối đa đã dùng | 12/151 (pool API = 10) |
| Truy vấn chậm | 0 |
| Cây dòng họ (đo riêng trên MySQL thật, tài liệu kế hoạch §7) | Đồ thị được cache 5 giây; `loadGraphCached` |
| Lệch múi giờ | MySQL chạy `SYSTEM` (UTC) trong khi app dùng +07:00 → vài cột hiển thị lệch 7 giờ (F-011, còn mở) |

Với quy mô hiện tại (≤ 30 tài khoản) hệ thống dư công suất rất lớn; chưa có số liệu tải ở quy mô 10–50 gia đình beta. **Chưa từng chạy kiểm thử tải** (k6/Artillery); đề xuất chạy trước beta.

---

## 5. Traffic & hành vi người dùng

### 5.0 Nguồn dữ liệu và độ nhiễu — ĐỌC TRƯỚC

Dữ liệu lấy từ bảng `visit_logs` (1.192 dòng, 2026-09-21 → 10-08). Cách ghi:

- `kind='visit'`: web gọi `POST /track/visit` **1 lần mỗi phiên trình duyệt**, kèm đường dẫn *đầu tiên* (kể cả khách chưa đăng nhập).
- `kind='activity'`: ghi khi người dùng đăng nhập gọi API, nhưng **tối đa 1 dòng / 10 phút / người** (throttle trong RAM, mất khi API khởi động lại).

Hệ quả cần biết:

1. **90% sự kiện `activity` (896/993) chỉ là lệnh poll `/v1/notifications/unread-count`** (chuông thông báo tự gọi) — không phải thao tác của người dùng.
2. Vì throttle, **không thể biết** người dùng xem bao nhiêu trang hay ở lại bao lâu — chỉ biết "có hoạt động trong khung 10 phút".
3. Tập người dùng nhỏ (30 tài khoản). Theo lịch sử dự án, phần lớn là **chủ dự án, tài khoản demo và người thử** (13 tài khoản bị đổi email thủ công ngày 10-08; 11 tài khoản được tạo trong cùng một ngày 10-03) — đây là suy luận từ lịch sử vận hành, **dữ liệu hiện không cho phép tách người dùng thật ra khỏi nhóm này**.
4. `users.last_active_at` của 9 tài khoản demo bị gán ngẫu nhiên (10-08) nên **số "hoạt động 7 ngày" trên trang admin cao hơn thực tế**; các số trong báo cáo này lấy từ `visit_logs` (không bị đổi) nên không chịu ảnh hưởng đó.
5. Mọi số dưới đây là **tổng thể có nhiễu phát triển/thử nghiệm**. Chúng đúng để mô tả *hệ thống đã được dùng ra sao*, chưa đủ để kết luận về *thị trường*.

### 5.1 Lượt truy cập

| Nền tảng | Loại | Số dòng | Người dùng khác nhau | Khoảng thời gian |
|---|---|--:|--:|---|
| Web | Lượt vào (`visit`) | **199** | 9 (đăng nhập) + khách | 09-21 → 10-08 |
| Web | Hoạt động (`activity`) | 981 | 20 | 09-21 → 10-08 |
| App di động | Hoạt động | **12** | 4 | 09-22 → 10-01 (**không còn hoạt động từ 10-01**) |

- Lượt vào web: **199 trong 18 ngày ≈ 11/ngày**; trong đó **118 (59%) là khách chưa đăng nhập**, 81 (41%) là người đã đăng nhập.
- Ứng dụng di động gần như không được dùng (12 sự kiện / 4 người) và đang tạm dừng.

**Theo ngày (giờ VN):**

| Ngày | Lượt vào | Trong đó khách | Sự kiện hoạt động | Người dùng hoạt động (DAU) |
|---|--:|--:|--:|--:|
| 09-21 (go-live) | 16 | 13 | 6 | 1 |
| 09-22 | 28 | 13 | 73 | 6 |
| 09-23 | 21 | 6 | 115 | 6 |
| 09-24 | 9 | 4 | 1 | 1 |
| 09-25 | 3 | 3 | 2 | 1 |
| 09-26 | 8 | 4 | 23 | 4 |
| 09-27 | 4 | 4 | 0 | 0 |
| 09-28 | 8 | 5 | 30 | 5 |
| 09-29 | 10 | 6 | 67 | 6 |
| 09-30 | 17 | 11 | 54 | 9 |
| 10-01 | 2 | 2 | 33 | 3 |
| 10-02 | 6 | 4 | 114 | 3 |
| 10-03 | 18 | 7 | 178 | 4 |
| 10-04 | 8 | 5 | 68 | 4 |
| 10-05 | 6 | 4 | 60 | 2 |
| 10-06 | 8 | 6 | 45 | 3 |
| 10-07 | 12 | 9 | 75 | 5 |
| 10-08 (đến 10:50) | 15 | 12 | 49 | 11 |

Đỉnh lượt vào: **09-22** (28; ngày triển khai nhiều tính năng và người thử). Số tài khoản mới: 09-21: 1 · 09-22: 5 · 09-23: 2 · 09-25: 1 · 09-28: 1 · 09-29: 1 · 09-30: 3 · **10-03: 11** · 10-08: 5.

### 5.2 Người dùng hoạt động (theo `visit_logs`)

| Chỉ số | Giá trị |
|---|---|
| DAU (24 giờ qua) | **11** |
| WAU (7 ngày) | **14** |
| MAU (30 ngày) | **21** (trên 30 tài khoản = 70%) |
| DAU trung bình 18 ngày | **4,1** |
| Độ "dính" DAU/MAU | ≈ **19,6%** (4,1/21) |
| Phiên đăng nhập/ngày (14 ngày có hoạt động gần nhất, trung bình) | **10,5** |
| Phân bổ tài khoản theo vai trò | Con cháu 18 · Ông bà 8 · Bố mẹ 4 |
| Phân bổ gia đình theo gói (bản sao lưu 2026-10-09 02:00) | **Free 23** (đều 1 thành viên) · Basic 13 (không có giao dịch Basic nào — bị nâng nhầm, xem 01 §N08) · Family Plus 3 · Premium 1 |

### 5.3 Trang được vào và thời điểm

**Trang vào đầu tiên mỗi phiên (`visit`, n=199):**

| Trang | Lượt | Trong đó khách |
|---|--:|--:|
| `/` (giới thiệu) | 77 | 77 |
| `/home` | 48 | 2 |
| `/login` | 34 | 33 |
| `/settings` | 7 | 1 |
| `/family-group` | 4 | 0 |
| `/greetings`, `/settings/profile` | 3 + 3 | 0 |
| `/pair` (ông bà quét QR) | 2 | 2 |
| `/subscription` (+ `/result`) | 2 + 1 | 0 / 1 |
| Còn lại (lịch, thuốc, BMI, ký ức…) | ≤ 2 mỗi trang | |

Từ khi có trang giới thiệu công khai (lượt `/` đầu tiên ghi nhận 09-24), khách vào `/` trung bình **≈ 5 lượt/ngày** (77 lượt trong 15 ngày); trước đó khách vào thẳng `/login` (31 lượt 09-21 → 09-23). **Không đo được** bao nhiêu khách từ `/` bấm sang đăng ký (xem §5.4, §7).

**API được gọi nhiều nhất (bỏ poll):** `/v1/families` 25 · `/v1/auth/me` 22 · `/v1/auth/profile` 16 · `/members/{id}/today` 6 · `/subscription` 5 · `/members` 5 · `/dashboard` 4. Tổng số sự kiện hoạt động không phải poll chỉ 97 — **quá ít để suy ra mức độ dùng từng tính năng**.

**Khung giờ (giờ VN, mọi sự kiện, n=1.192):**

| Khung giờ | Số sự kiện | Tỉ lệ |
|---|--:|--:|
| 00:00–05:59 | 247 | 20,7% |
| 06:00–11:59 | 199 | 16,7% |
| 12:00–17:59 | 362 | 30,4% |
| 18:00–23:59 | 384 | 32,2% |

Đỉnh: 22 h (98), 13 h (91), 21 h (74), 16 h (71), 0 h (70). Lượng lớn lúc 21 h – 1 h sáng phản ánh **chủ yếu giờ phát triển và kiểm thử**, không đại diện cho người dùng thật. Theo thứ trong tuần (lượt vào): Thứ Tư 50 · Thứ Ba 46 · Thứ Hai 30 · Thứ Năm 27 · Thứ Bảy 26 · Chủ Nhật 12 · Thứ Sáu 9 — cũng theo lịch làm việc của nhóm phát triển.

### 5.4 Phiên, bounce rate, thời lượng, trang/phiên — đại diện (proxy)

**Phương pháp:** gom các sự kiện của từng tài khoản đăng nhập thành phiên, cắt phiên mới khi cách nhau > 30 phút. Có hai cách tính:

| | Gồm cả poll | Bỏ poll (chỉ lượt vào + thao tác thật) |
|---|--:|--:|
| Số phiên (21 người dùng) | **173** | **102** |
| Thời lượng trung bình | 50,9 phút | **4,9 phút** |
| Thời lượng median | **0 s** | **0 s** |
| Thời lượng p75 | 42 phút (2.519 s) | **1 s** |
| Thời lượng p90 | 115 phút (6.914 s) | **22 phút (1.329 s)** |
| Thời lượng dài nhất | 20,2 giờ (tab mở cả đêm, poll giữ phiên sống) | — |
| Sự kiện/phiên (trung bình) | 6,21 | **1,75** |
| Đường dẫn khác nhau/phiên | 1,64 | **1,56** |
| Phiên chỉ có **1 sự kiện** | 39,3% (68 phiên) | **53,9%** (55 phiên) |
| Phiên kéo dài ≥ 1 phút | 47,4% | — |

**Diễn giải trung thực:**
- **Bounce rate:** hệ thống *không* ghi nhận "vào một trang rồi thoát" nên bounce rate đúng nghĩa **không đo được**. Chỉ có thể nói: *53,9% phiên đăng nhập (bỏ poll) chỉ để lại đúng 1 dấu vết* — tức là người dùng mở ứng dụng, thao tác ít hoặc không để lại sự kiện thứ hai trong 10 phút. Với khách (chưa đăng nhập) **không có dữ liệu phiên** (mỗi lượt vào chỉ là 1 dòng không định danh).
- **Thời lượng phiên:** median 0 s nghĩa là *đa số phiên chỉ ghi 1 dòng*; số trung bình 50,9 phút bị **tab mở cả đêm + poll** làm sai lệch nghiêm trọng. Thời lượng thật **không đo được**; các số trên là cận dưới, đừng dùng làm KPI.
- **Trang/phiên:** không đo được (chỉ ghi đường dẫn đầu tiên và tối đa 1 hoạt động/10 phút). 1,56 đường dẫn/phiên là cận dưới.
- Chuông thông báo poll mỗi ~10,8 phút giữa các dòng ghi nhận (n=766) — đúng bằng khoảng throttle, nên thực tế poll dày hơn và **chỉ được ghi 1 dòng mỗi 10 phút**.

### 5.5 Giữ chân người dùng (số ngày hoạt động khác nhau, 21 người)

| Số ngày hoạt động | 1 | 2 | 3 | 4 | 7 | 8 | 9 | 11 | 12 |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Số người | 8 | 6 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

- 14/21 (67%) người dùng chỉ xuất hiện ≤ 2 ngày; **7/21 (33%) quay lại ≥ 3 ngày khác nhau**, 5/21 (24%) ≥ 7 ngày.
- Với một sản phẩm cho người lớn tuổi qua con cháu, nhóm "dùng đều" nhiều khả năng là chủ dự án và người thử; cần dữ liệu từ gia đình thật để đánh giá.

### 5.6 Nội dung và mức dùng tính năng (số lượng thực trong DB)

| Nhóm | Số lượng | Ghi chú |
|---|--:|---|
| Kỷ niệm / ảnh / ghi âm | 21 / 55 / 4 | Kỷ niệm tạo trong 5 ngày: 09-22 (10), 09-23 (1), 10-03 (6), 10-04 (1), 10-08 (3) |
| Bình luận / thả tim | 0 / 1 | Quy tắc bình luận mới triển khai 10-08 |
| Lời chúc | 7 | |
| Sự kiện lịch | 38 | |
| Thuốc / nhật ký liều | 24 / 713 | taken 383 · missed 257 · skipped 58 · pending 15 (**dữ liệu demo**, không phản ánh tuân thủ thật) |
| Hồ sơ sức khỏe / BMI | 291 / 27 | |
| Nhắc thuốc bằng giọng | 167 | |
| Check-in "tôi khoẻ/mệt/gọi tôi" | 2 | 1 khoẻ, 1 mệt |
| Thông báo | 745 | `medication_missed` 704 (đã đọc 11,9%), `inactive_elder` 154 (11,7%), `memory` 13, `medication_taken` 10, `greeting` 7 |
| Push thiết bị đã đăng ký | **0** | Chưa ai bật thông báo đẩy |
| Cây dòng họ | 12 người · 13 cạnh · 3 hôn nhân | Chỉ dòng họ demo "Taido" |
| AI | 1 lượt (thử) · 0,00007 USD | Mọi tính năng AI đang tắt |
| Thanh toán | 21 giao dịch PayOS: 7 thành công (tổng 20.000 ₫ — số tiền thử), 14 `pending` (từ 09-29) | Chưa có doanh thu thật |

---

## 6. Tài nguyên máy chủ

| Chỉ số | Giá trị (2026-10-08) |
|---|---|
| CPU load trung bình (1/5/15 phút) | 0,22 / 0,52 / 0,35 (VPS 4 GB RAM) |
| RAM | 1.457 MB dùng / 4.399 MB (còn khả dụng 2.941 MB); cache 2.322 MB |
| Ổ đĩa | 22 GB / 89 GB (**26%**) |
| Container | API 27,5 MB · MySQL 329,5 MB · cloudflared 17,9 MB · web 5,8 MB · web-admin 5,6 MB; CPU gần 0% |
| Sao lưu | `db-*.sql.gz` hằng ngày ~106 KB (tăng từ 31 KB ngày 09-24 → ×3,5 trong 15 ngày); giữ 14 ngày; **chỉ trên VPS** |
| Ảnh đã lưu | 7,1 MB tổng dung lượng gia đình (ổ đĩa dư >60 GB) |
| Journal hệ thống | 262 MB |

Dự phóng thô: nếu mỗi gia đình beta dùng ~50 MB ảnh, 50 gia đình ≈ 2,5 GB — còn rất xa giới hạn ổ. Nút thắt tiềm tàng khi tăng quy mô là **một instance API duy nhất**, rate-limit lưu trong RAM và poll thông báo (mỗi người mở tab ≈ 1 lệnh/10 phút trở lên).

---

## 7. Khoảng trống đo lường & đề xuất

Để có đủ bộ chỉ số ban đầu yêu cầu (bounce rate, thời lượng phiên, trang/phiên, traffic theo nguồn, tỉ lệ lỗi, uptime), hệ thống cần bổ sung. Xếp theo giá trị/chi phí:

| Ưu tiên | Việc | Giải quyết chỉ số | Công sức |
|:-:|---|---|---|
| 1 | Probe uptime ngoài (UptimeRobot / Better Stack / Cloudflare Health Checks) vào `/health` và `/`, cảnh báo qua email/Telegram | **Uptime thật**, thời gian sự cố | ~30 phút, không đụng mã |
| 2 | Sentry/GlitchTip cho web + API; thêm `process.on('unhandledRejection'/'uncaughtException')` | **Tỉ lệ lỗi**, stack trace | nửa ngày |
| 3 | Ghi log API ra volume bền (hoặc driver `local` với dung lượng lớn / `journald`) + đếm 2xx/4xx/5xx và p50/p95 theo route | **Error rate lịch sử, latency API** | nửa ngày |
| 4 | Web analytics không cookie: **Cloudflare Web Analytics** (miễn phí, đã dùng Cloudflare) hoặc Umami/Plausible tự host | **Traffic, nguồn truy cập, bounce rate, Core Web Vitals người dùng thật (RUM)**, trang/phiên | 1–2 giờ |
| 5 | Sửa mô hình ghi nhận trong `visit_logs`: **bỏ `/notifications/unread-count` khỏi `touchActivity`**; thêm sự kiện `page_view` (route + thời điểm) và heartbeat 30 s chỉ khi tab đang hiển thị (`visibilitychange`) | **Thời lượng phiên & trang/phiên đúng nghĩa** | 1 ngày |
| 6 | Cờ `is_demo`/`is_internal` cho tài khoản chủ dự án và demo, loại khỏi KPI; sửa `last_active_at` lại thật khi có người dùng thật | Số liệu người dùng không bị nhiễu | vài giờ |
| 7 | Báo cáo Web Vitals thật qua thư viện `web-vitals` → `/v1/track/vitals`; theo dõi CLS | Xác nhận/sửa **CLS** | 0,5 ngày |
| 8 | Kiểm thử tải (k6): 50 gia đình × 5 người, kịch bản mở app + poll + tải ảnh | Công suất, p95 dưới tải | 1 ngày |
| 9 | Cổng CI trước `autodeploy` + chạy thử migration trên MySQL 8 trong CI | Giảm sự cố loại 10-01/10-03 | 1 ngày |
| 10 | Đặt `default-time-zone='+07:00'` cho MySQL sau khi thử trên bản sao | Số liệu theo ngày/giờ đúng | nửa ngày + thử nghiệm |
| 11 | Khi triển khai lưu trữ Cloudflare R2 ([kế hoạch](../../docs/project/cloudflare-storage-plan.md), chưa quyết định): đo thêm số đối tượng/byte theo gia đình, tỉ lệ lỗi tải lên, độ trễ tải lên p95 so với đường local hiện nay | Dung lượng và độ tin cậy lưu trữ | kèm TASK-056 |

**Mục tiêu đề xuất (SLO) cho giai đoạn beta 10–50 gia đình:** uptime công khai ≥ 99,5%/tháng; tỉ lệ 5xx < 1% request; TTFB trang < 0,8 s; LCP p75 < 2,5 s (điện thoại 4G); CLS p75 < 0,1; thời gian khôi phục sau sự cố < 30 phút; sao lưu ngoài VPS mỗi ngày và diễn tập khôi phục mỗi quý.

---

## 8. Chất lượng kỹ thuật & quy trình (số liệu kèm theo)

| Chỉ số | Giá trị |
|---|---|
| Kiểm thử tự động (server) | **450/450 đạt**, 48 file (137 test lúc audit 10-05 → 450 hiện nay) |
| Kiểm tra kiểu / build / lint | `tsc` sạch (server); web build + eslint sạch (trừ 1 lỗi có sẵn `BMIPage.tsx:460`) |
| Test web | Chưa có framework riêng; hàm thuần được kiểm qua server (`webLoader`) |
| Test tích hợp với MySQL thật | Chạy thủ công cho từng tính năng lớn (container MySQL 8 tạm); chưa tự động hoá trong CI |
| Quy trình phát hành | nhánh tính năng → `master` (`--no-ff`) → `autodeploy` chỉ khi chủ dự án cho phép; sao lưu DB trước mỗi lần deploy; kiểm tra sau deploy |
| Tài liệu | 16 ADR, OpenAPI 155 operation, 185 ca kiểm thử theo vai trò (`docs/workflow/test-flows-by-role.md`), nhật ký vận hành 51 file |
| Bảo mật | Audit 47 phát hiện: P0/P1 đã đóng hết; 11 P2 + 17 P3 còn mở (`01_…` §4) |
| Chi phí hạ tầng AI | Trần 10 USD/tháng; chi thực tế đến nay ≈ 0,00007 USD |

---

*Số liệu thu thập 2026-10-08 bằng truy vấn đọc-không-ghi và đo chủ động; không dữ liệu cá nhân nào được trích vào báo cáo. Lần đo kế tiếp nên được lặp lại sau khi bật probe uptime, web analytics và sửa mô hình ghi nhận phiên (§7) để các chỉ số 🔴 chuyển thành 🟢.*

## Lịch sử cập nhật

> Quy tắc: số liệu phải được đo lại khi có thay đổi đáng kể và ít nhất mỗi tuần một lần khi hệ thống đang chạy — xem [`rules/ai-agent/outcome-reports.md`](../../rules/ai-agent/outcome-reports.md). Bản làm việc: `D:\taido\outcome2\`; bản chép có version: `taido/outcome2/` (giống hệt).

| Ngày đo | Thay đổi | Ghi chú |
|---|---|---|
| 2026-10-08 | Lần đo đầu: tốc độ tải, uptime, log autodeploy, truy vấn `visit_logs`, tài nguyên VPS | Bản `d019387` |
| 2026-10-08 | Không đo lại số liệu; ghi chú kế hoạch lưu trữ Cloudflare (§7: bổ sung chỉ số dung lượng/đối tượng khi triển khai R2) | Thay đổi chỉ ở tài liệu, production không đổi |
| 2026-10-08 | Chỉ cập nhật số liệu chất lượng mã (§8, §3): 444 test, OpenAPI 155 operation; production chưa đổi (TASK-058 chưa deploy) | Thêm "Nhiệm vụ hôm nay" thật (code, chưa deploy) |
| 2026-10-09 | Đo trên bản sao dữ liệu production: độ trễ API (§4: p50 10 ms / p95 19 ms trên 320 GET), phân bố gói (free 23) | Thử bản chờ deploy trước khi phát hành |
| 2026-10-08 | Đo lại phân bổ gói (free 12 / basic 13 / premium 1 / family_plus 3 — 13 basic không có giao dịch, xem 01 N08); 450 test | Phát hiện và sửa lỗi gói free (chưa deploy) |
| Lần đo kế tiếp | Đến hạn: **2026-10-15** (hoặc ngay sau lần deploy kế tiếp) | |
| 2026-10-10 | Thêm §1.4 "Đổi tab trong ứng dụng": thời gian đổi tab lần đầu/quay lại (lab, API giả), độ trễ API từ máy dev (0,5–1,4 s); ghi nhận deploy `2c4e691` (chỉ web). Các số liệu hiệu năng/traffic khác chưa đo lại (⚠ vẫn là 2026-10-08/09) | Chủ dự án báo đổi tab chậm; bản vá web |
| 2026-10-10 | Ghi nhận deploy `4e88f3e` (autodeploy 00:50→00:53:41, thành công; sao lưu DB tự động trước deploy). Chưa đo lại các số liệu hiệu năng/traffic trong lượt này (⚠ chưa cập nhật 2026-10-10, đo gần nhất 2026-10-09); phân bố gói đo lại: free 25 · basic 13 · premium 1 · family_plus 3; 56 người dùng, 38 sự kiện có nhắc trước | Quy tắc cập nhật báo cáo sau deploy |
| 2026-10-10 | Ghi 48 tài khoản DEMO lên production: DB có 104 người dùng, trong đó 56 thật + 48 demo (126 kỷ niệm, 90 sự kiện, 176 bản ghi sức khoẻ, 414 lượt truy cập demo). Mọi số liệu traffic/người dùng ở các mục trên (đo trước 2026-10-10) và số liệu tổng quan của admin **chỉ tính người dùng thật**. ⚠ Khi truy vấn DB trực tiếp phải loại id `dd000000-%`. | Dữ liệu demo cho kiểm thử/giao diện |
| 2026-10-10 | Ghi nhận deploy `70c9677` (chỉ web admin: sửa 3 biểu đồ Tổng quan). Chưa đo lại các số liệu hiệu năng/traffic/bộ đếm deploy trong lượt này (⚠ chưa cập nhật 2026-10-10, bộ đếm §2.2 vẫn là số đến 2026-10-08; đo gần nhất 2026-10-09) | Quy tắc cập nhật báo cáo sau deploy |
| 2026-10-17 | Ghi nhận deploy `a2fcf8d` (chỉ web trang thiệp: co giãn theo màn hình, hiệu ứng mở thiệp). Chưa đo lại các số liệu hiệu năng/traffic/bộ đếm deploy trong lượt này (⚠ vẫn là số đến 2026-10-10) | Quy tắc cập nhật báo cáo sau deploy |
| 2026-10-17 | Ghi nhận deploy `bc1ddf2`, `6a241d1`, `0c6b00e`, `f6b3bd3` (chỉ web: cảnh mở phong thư, sửa nắp, logo Gm mới + đổi tên file logo vượt cache). Phát hiện cấu hình cache: ảnh tĩnh ở gốc (logo, icon, favicon, sw.js) trả `Cache-Control: max-age=14400` qua Cloudflare (`cf-cache-status: REVALIDATED`), `index.html`/manifest `no-cache`, `/assets/` immutable 30 ngày → muốn đổi ảnh tĩnh ngay phải đổi TÊN file. Chưa đo lại các số liệu hiệu năng/traffic/bộ đếm deploy (⚠ vẫn là số đến 2026-10-10) | Quy tắc cập nhật báo cáo sau deploy |
| 2026-10-18 | Ghi nhận deploy `4b5d4a5` (chỉ web chính: banner 20/10, route `/landing`). Chưa đo lại các số liệu hiệu năng/traffic/bộ đếm deploy (⚠ vẫn là số đến 2026-10-10). Bundle CSS web chính thêm các keyframes banner (`index-CfGJwOFe.css`) | Quy tắc cập nhật báo cáo sau deploy |
