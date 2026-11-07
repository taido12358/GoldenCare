# Báo cáo trạng thái tính năng & Bug list — GoldenCare / Golden Memories

> **Phạm vi:** toàn bộ vòng đời dự án, từ commit đầu tiên (2026-05-30) đến 2026-11-08.
> **Production:** https://goldenmemories.vn — VPS Nhân Hòa `103.159.51.122`, autodeploy đang chạy bản `5a3ba40` (deploy 2026-11-08 03:22: sửa 6 bug bảo mật/UI; trước đó `081c2de` — `076bafe` — 2026-11-01).
> **Cập nhật lần cuối:** 2026-11-08 — sửa và deploy 6 bug bảo mật/UI. Xem "Lịch sử cập nhật" cuối file.
> **Nguồn số liệu:** git (800+ commit), `tasks/`, `review/` (3 đợt review/audit), nhật ký vận hành `server/logs/`, truy vấn đọc-không-ghi vào DB production ngày 2026-11-03, và đọc lại mã nguồn tại HEAD để xác nhận trạng thái từng lỗi còn mở.
> **Quy ước nhãn trạng thái:** ✅ **LIVE** = đã chạy trên production và đã kiểm tra · 🟡 **LIVE-HẠN CHẾ** = đã deploy nhưng đang tắt cờ / chỉ bật cho nhóm thử · 🧪 **CODE-ONLY** = đã viết, chưa kiểm thử trên thiết bị/dữ liệu thật · ⏸ **TẠM DỪNG** · 🔲 **CHƯA LÀM**.

---

## 1. Tóm tắt điều hành

| Chỉ số | Giá trị |
|---|---|
| Thời gian phát triển | 2026-05-30 → 2026-11-03 (~22 tuần); go-live production 2026-09-21 (43 ngày trước báo cáo này) |
| Khối lượng | 800+ commit; `fix` / `feat` / `docs` vẫn là 3 loại chính |
| Mã nguồn | Web đã làm lại giao diện v1.0 (5c0ab9c, 10-22) · Server mới: Google cert error fix, clock-skew fallback, widget cron batch · Mobile tạm dừng |
| API | 32+ file route, **155+ operation** trong OpenAPI, 52 migration, 17 ADR |
| Giao diện web | 59+ trang người dùng + 4 trang quản trị; trang thiệp `guiyeuthuong.goldenmemories.vn` riêng |
| Kiểm thử tự động (server) | **480/480 test đạt** (ước; chưa chạy lại tại HEAD ngay lần đo này); typecheck sạch |
| Audit bảo mật 2026-10-05 | 47 phát hiện. **Đã sửa 19** (toàn bộ P0 + P1), F-011 sửa một phần, **28 còn mở** (11 P2 + 17 P3) — chi tiết ở §4 |
| Tình hình người dùng | **204 tài khoản**, 124 gia đình, 119 dòng họ (đo 2026-11-03; tăng mạnh từ 30 tài khoản ngày 10-08; bao gồm tài khoản demo/nội bộ) |
| Doanh thu | 8 giao dịch PayOS `success` (số tiền thử), 22 `pending`; **chưa có doanh thu thật** |

**Kết luận ngắn (2026-11-03):** lõi sản phẩm web đã chạy ổn định 43 ngày; **số liệu tăng nhanh** (204 users/124 gia đình/274 kỷ niệm — đã bao gồm demo), cây dòng họ bật toàn hệ thống từ 2026-10-31; giao diện web mới (v1.0) đã deploy từ 2026-10-22. Điểm yếu lớn nhất vẫn là **vận hành** (không giám sát lỗi, không sao lưu ngoài VPS). Bản beta theo `07_BETA_READINESS` đang ở mức *CONDITIONALLY READY* — điều kiện 8 (sao lưu ngoài) vẫn còn mở.

---

## 2. Trạng thái tính năng

### 2.1 Tính năng cốt lõi

| # | Tính năng | Web | Mobile | Trạng thái | Ghi chú / bằng chứng |
|---|---|:-:|:-:|---|---|
| 1 | Đăng nhập Email OTP | ✔ | ✔ | ✅ LIVE | 36 mã gửi, 29 dùng thành công (80,6%). Gửi qua Brevo (`no-reply@goldenmemories.vn`, DKIM/DMARC) từ 2026-09-30 |
| 2 | Đăng nhập Google | ✔ | ✔ | ✅ LIVE | Bật 2026-09-28 |
| 3 | Đăng nhập số điện thoại (SMS OTP) | ✔ | ✔ | 🔲 KHÔNG DÙNG ĐƯỢC | Chưa có nhà cung cấp SMS (không có client eSMS/Twilio); production dùng email/Google. 0 tài khoản còn gắn SĐT (đã đổi sang email 2026-10-08) |
| 4 | Ghép ông bà bằng QR / link một lần | ✔ | ✔ | ✅ LIVE | 7 token, 5 đã dùng (71%). Ông bà không cần mật khẩu |
| 5 | Chế độ Ông bà (giao diện lớn, "Hôm nay") | ✔ | ✔ | ✅ LIVE | GĐ1, deploy 2026-09-22 |
| 6 | Dòng thời gian ký ức (ảnh, mô tả, tìm kiếm, "Ngày này năm xưa") | ✔ | ✔ | ✅ LIVE | 21 kỷ niệm, 55 ảnh trên production |
| 7 | Kể chuyện — ghi âm lời kể của ông bà | ✔ | — | ✅ LIVE | 4 bản ghi. **AI chép lời bị gỡ theo quyết định chủ dự án (2026-10-08)**; giữ ghi âm + sửa chữ tay |
| 8 | Bình luận / thả tim kỷ niệm | ✔ | ✔ | ✅ LIVE | Quy tắc 2026-10-08: chỉ tài khoản không phải ông bà được bình luận; xoá bình luận = tác giả hoặc admin |
| 9 | Xoá kỷ niệm / xoá ảnh | ✔ | — | ✅ LIVE | Người tạo hoặc admin gia đình; ông bà không thấy nút xoá; có thông báo `memory_deleted` |
| 10 | Lịch âm–dương, sự kiện lặp, ngày giỗ | ✔ | ✔ | ✅ LIVE | 38 sự kiện; xuất `.ics` (web) |
| 11 | Lời chúc & mẫu lời chúc | ✔ | ✔ | ✅ LIVE | 7 lời chúc, 13 mẫu |
| 12 | Sức khỏe: BMI/TDEE, nước, bước chân, hồ sơ | ✔ | ✔ | ✅ LIVE (bước chân cảm biến: 🧪 mobile) | 291 hồ sơ, 27 bản ghi BMI |
| 13 | Quản lý thuốc & nhắc uống | ✔ | ✔ | ✅ LIVE | 24 thuốc, 713 dòng nhật ký liều (đa số là dữ liệu demo) |
| 14 | Nhắc thuốc bằng giọng nói (TTS) | ✔ | — | 🟡 LIVE-HẠN CHẾ | 167 bản ghi giọng. TTS qua OpenRouter (`gemini-3.8-flash-lite-tts`) **tắt**; chưa tính vào `ai_usage` |
| 15 | Vòng chăm sóc: báo "tôi khoẻ/mệt/gọi tôi", cảnh báo bỏ lỡ liều, "lâu không mở app", Web Push | ✔ | — | ✅ LIVE | 154 cảnh báo `inactive_elder`, 704 `medication_missed` (xem N03) |
| 15b | **Nhiệm vụ hôm nay** ở Trang chủ web: danh sách thật (thuốc của mọi ông bà, báo "cần gọi/mệt", việc cần làm của sự kiện), tích "đã nhắc" dùng chung cả gia đình, tích xong việc thật | ✔ | — | ✅ **LIVE (2026-10-10)** — đã kiểm trên MySQL thật + trình duyệt; deploy cùng `4e88f3e` (migration 046 đã áp dụng) | TASK-058, nhánh `feat/home-tasks-real`; trước đây chỉ là danh sách thuốc của 1 ông bà, ô vuông không bấm được |
| 15c | **Làm lại trải nghiệm theo hướng gia đình (5 đợt)**: bỏ chọn vai trò + trang Chào mừng + "người thân"; ảnh bìa theo người dùng + thẻ người dùng + Trang chủ + hướng dẫn; Lịch "Quản lý những ngày đặc biệt" (xem Năm, gõ nhảy ngày, ảnh trên ngày) + trang Ảnh + **cron nhắc trước thật** + 11 ngày đặc biệt mới; Lời chúc kiểu trò chuyện (+ "Cả nhà"); Cây gia đình (thêm người 1 chạm ngay dưới thẻ, thêm liên tiếp, không tải lại cả cây, chữ dễ đọc hơn) | ✔ | — | ✅ **LIVE (2026-10-10, `4e88f3e`)** — 480 test xanh; migration 048–050 đã thử 2 lần trên MySQL 8.0.46 tạm trước deploy; kiểm sau deploy đạt (healthy, 0 lỗi 5xx, API mới 401 khi không token). **Bản vá web `2c4e691` (2026-10-10 02:04):** hướng dẫn/hộp thoại/xem ảnh không còn bị thanh bên phải che; đổi tab nhanh (đệm trang, tải trước mã); bỏ nút "Giao diện tối" — đã kiểm trên bản chạy thật (xem 02 §1.4) | Chi tiết + việc cần làm trước khi deploy: docs/workflow/ux-redesign-release-notes-2026-10-10.md. Theo dõi: nhắc trước chạy thật lần đầu 08:05 sáng 10-10; sự kiện hiện có đều có "nhắc trước" mặc định 3 ngày → bắt đầu nhận nhắc thật (tắt: EVENT_REMINDERS_DISABLED=1) |
| 16 | Trợ lý hỏi–đáp có lớp an toàn (không LLM) | ✔ | — | ✅ LIVE | Quy tắc cứng, không gọi AI |
| 17 | Thông báo trong ứng dụng (chuông, danh sách) | ✔ | ✔ | ✅ LIVE | 745 thông báo |
| 18 | Tìm kiếm toàn cục (⌘K) | ✔ | ✔ | ✅ LIVE | |
| 19 | Năm nhìn lại; Insight nhắc gắn kết | ✔ | ✔ | ✅ LIVE | |
| 20 | PWA (cài như ứng dụng, Web Push) | ✔ | — | ✅ LIVE | `push_subscriptions` hiện 0 dòng → **chưa có thiết bị nào đăng ký push thật** |

### 2.2 Mô hình gia đình & dòng họ

| # | Tính năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 21 | Gia đình nhỏ + mã mời + vai trò (admin / member / elder / parent) | ✅ LIVE | 17 gia đình, 31 thành viên. Vai trò *Bố mẹ* thêm 2026-09-30 (migration 032) |
| 22 | Dòng họ nhiều nhánh (ADR-0011) + phạm vi hiển thị `family` / `group` | ✅ LIVE | 16 dòng họ, 26 thành viên cấp dòng họ |
| 23 | Xem sức khỏe ông bà xuyên nhánh khi ông bà đồng ý (ADR-0012) | ✅ LIVE | Đã kiểm trên production thật 2026-09-23 |
| 24 | Nhãn nhánh + thống kê dòng họ (ADR-0013) | ✅ LIVE | |
| 25 | Trang Dòng họ + Thành viên gộp, Hồ sơ thành viên (ADR-0014) | ✅ LIVE | |
| 26 | Chuyển nhanh giữa nhiều nhánh (family switcher, TASK-021) | 🔲 CHƯA LÀM | Backend sẵn sàng, thiếu giao diện; ưu tiên thấp |
| 27 | **Cây dòng họ** (phả hệ): nút người, cha/mẹ–con, vợ/chồng, xưng hô, nhận nút, nhật ký, GEDCOM, in | ✅ **LIVE (2026-10-31, `0ae1a91`)** | `FAMILY_TREE_ENABLED=1` bật toàn hệ thống từ commit `0ae1a91`; trước đó chỉ dòng họ "Taido". Giao diện v2. Còn: QA 3 vai trò thủ công, ông bà rà soát bảng xưng hô, thời hạn giữ dữ liệu xoá mềm |
| 28 | Cây dòng họ — mobile (TASK-048) | ⏸ TẠM DỪNG | Theo chỉ đạo: tập trung web |
| 29 | Cây dòng họ — trình hướng dẫn nhập (045), tích hợp lịch giỗ (046) | 🧪 / 🟡 | 045 (wizard) xong; 046 (đồng bộ lịch) đã viết, **chưa chạy cho dữ liệu demo** |
| 30 | Cây dòng họ — AI quét gia phả (TASK-052) | 🔲 CHƯA LÀM | Tuỳ chọn |

### 2.3 Gói dịch vụ & thanh toán

| # | Tính năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 31 | Gói Free / Basic / Premium / Family Plus + hạn mức | ✅ LIVE | `PAYMENTS_ENABLED=1` trên production. Phân bố đo 2026-10-09 (bản sao lưu 02:00): **free 23** (đều 1 thành viên), basic 13, premium 1, family_plus 3 — **13 gia đình "basic" không có giao dịch Basic nào (bị nâng nhầm, xem N08)**; gói Free đang chặn mọi việc thêm ông bà (hạn mức 1) |
| 32 | Thanh toán PayOS (QR MB Bank, webhook ký chữ ký) | ✅ LIVE (thử) | QR hiện ngay trên trang (2026-09-30). 21 giao dịch thử — chưa có giao dịch thật |
| 33 | MoMo / ZaloPay / VNPay | 🔲 CHƯA LÀM | Chỉ nhánh `mock` (bị chặn cứng ở production) |
| 34 | Hết hạn gói → tự hạ cấp | ✅ LIVE | Cron `subscriptionExpiry` |

### 2.4 Quản trị

| # | Tính năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 35 | Trang quản trị tách domain, 1 tài khoản cấu hình bằng env, JWT riêng | ✅ LIVE | Từ 2026-09-21 |
| 36 | Phân quyền admin: toàn quyền vs **chỉ xem** (`analysis`) | ✅ LIVE | Server từ chối mọi thao tác ghi của tài khoản chỉ xem (đã kiểm: 3 lần `write_denied` ghi trong audit log) |
| 37 | Thống kê: tổng quan, biểu đồ 14–60 ngày, người dùng, gia đình | ✅ LIVE | Lượt vào web/app, DAU. Hạn chế đo lường: xem file 02 |
| 38 | Nhật ký đăng nhập admin | ✅ LIVE | 15 đăng nhập đạt, 4 thất bại |

### 2.5 Tính năng AI (OpenRouter)

| # | Tính năng | Mã | Trạng thái production | Ghi chú |
|---|---|:-:|---|---|
| 39 | Soạn lời chúc | ✔ | 🟡 **TẮT** | Thử thật với model: OK |
| 40 | Gợi ý tiêu đề / mô tả ảnh | ✔ | 🟡 **TẮT** | Thử thật: OK; kiểm đồng ý trước khi dùng cache (đã sửa) |
| 41 | Bản tin tuần cho con cháu (chủ nhật 19:00) | ✔ | 🟡 **TẮT** | Lỗi nội dung phát hiện khi thử thật (sai đối tượng / đoán giới tính / "loại thuốc") → đã sửa prompt + bộ kiểm tra, thử lại 20/20 |
| 42 | Quét đơn thuốc bằng ảnh (OCR) | ✔ | 🟡 **TẮT** (`AI_OCR_ENABLED` chưa đặt, nút bị ẩn) | Phát hiện 2026-10-08 route này từng **qua mặt** cờ/đồng ý/ngân sách → đã bịt. Cần thử với ảnh đơn thật trước khi bật |
| 43 | Chép lời giọng kể (STT) | — | ❌ **ĐÃ GỠ** | Quyết định chủ dự án 2026-10-08; không đưa lại |
| 44 | Giọng đọc nhắc thuốc (TTS OpenRouter) | ✔ | 🟡 **TẮT** | Chưa tính vào `ai_usage` — làm trước khi bật |
| 45 | Hạ tầng AI: cờ theo tính năng, hạn mức ngày/gia đình, **trần 10 USD/tháng**, sổ `ai_usage`, đồng ý theo gia đình | ✔ | ✅ LIVE | Mô hình mặc định `qwen/qwen3.7-flash` (tắt reasoning), TTS `google/gemini-3.8-flash-lite-tts`. `gemini-2.5-flash-lite` bị OpenRouter gỡ 2026-10-20 nên đã thay trước hạn. Chi tiêu AI thực tế đến nay: **1 lượt STT thử = 0,00007 USD** |

### 2.6 Hạ tầng & vận hành

| Hạng mục | Trạng thái |
|---|---|
| VPS + Cloudflare Tunnel (VPS chỉ mở SSH, không mở 80/443), HTTPS bắt buộc, www route | ✅ |
| Hardening: user `deploy` + khoá SSH, tắt root/password, ufw, fail2ban, swap | ✅ (2026-09-21) |
| Autodeploy nhánh `autodeploy` (timer 2 phút, sao lưu trước khi migrate, healthcheck, rollback mã) | ✅ — 123 lần thành công / 127 commit mới phát hiện (2026-09-21 → 10-08); **4 lần thất bại, đều tự rollback** (2 sự cố ngày 10-01 và 10-03, xem §4.8); 26 lần liên tiếp thành công từ 10-06 |
| Sao lưu DB hằng ngày 02:00, giữ 14 ngày, đã diễn tập khôi phục | ✅ — **chỉ nằm trên VPS** |
| Sao lưu **ngoài VPS** tự động | 🔲 CHƯA (F-028) — đề xuất làm sớm bằng `rclone` sang Cloudflare R2 (GĐ 0 trong kế hoạch lưu trữ) |
| Lưu ảnh/ghi âm trên **Cloudflare R2** (hiện lưu đĩa VPS, `/static`) | 📝 **PLANNED — chờ quyết định, chưa triển khai**: [kế hoạch](../../docs/project/cloudflare-storage-plan.md), ADR-0017 (Proposed), TASK-056 (~6–9 ngày công) |
| **Video** trong kỷ niệm | 📝 **PLANNED — chờ quyết định** (đề xuất Cloudflare Stream nếu làm): TASK-057 (~4–6 ngày công); hiện chưa có video ở bất kỳ tầng nào |
| Giám sát lỗi (Sentry/GlitchTip), giám sát uptime ngoài, cảnh báo | 🔲 CHƯA (F-029) |
| CI chặn trước khi vào `autodeploy` | 🔲 CHƯA (F-030): có `ci.yml` nhưng autodeploy chỉ chờ healthcheck |
| Email giao dịch (Brevo) | ✅ |

### 2.7 Ứng dụng di động (React Native) — tạm dừng

Có 55 màn hình, nhiều tính năng đã `tsc`/`eslint` sạch nhưng **chưa build/test trên thiết bị thật** (TASK-016, 020, 024, 026 và bước chân cảm biến). Widget màn hình chính (native), push FCM/APNs thật, mã hoá MMKV, màn "Thiết lập cho Ông Bà" (hiện là mockup dùng số ngẫu nhiên) **chưa làm**. Mọi việc mobile đang đóng băng theo chỉ đạo "tập trung web".

---

## 3. Tiến độ theo giai đoạn (dòng thời gian)

| Thời gian | Mốc chính |
|---|---|
| 2026-05-30 → 08 | Khởi tạo monorepo, backend + app + web, giao diện "Ấm Gia Đình"; review đầu (2026-08-22) tìm 41 phát hiện (BE ×18, MB ×11, WB ×12), trong đó 7 Critical (IDOR toàn hệ thống, thanh toán luôn thành công, upload không xác thực, ông bà thấy thanh toán…) — **đã sửa** |
| 2026-09-05/11 | Review lần 2: IDOR, JWT fallback, lệch ngày UTC ở 4+1 chỗ, 7 lỗi mobile; OpenAPI 93 operation |
| 2026-09-21 | **Go-live**: VPS, Cloudflare Tunnel, backup tự động, autodeploy, tách admin, bản Figma |
| 2026-09-22 | GĐ1 elder-first (QR, PWA, Hôm nay) → GĐ2 vòng chăm sóc → GĐ3 Kể chuyện + trợ lý; mô hình 2 cấp dòng họ/gia đình (migration 026–028) |
| 2026-09-23 | Sức khỏe xuyên nhánh, nhãn nhánh + thống kê, gộp trang Dòng họ; 8 task E1–E3 (hồ sơ thành viên, tiến độ upload, bỏ `confirm()` gốc, vá cache cũ) |
| 2026-09-28/30 | Google login; trang giới thiệu công khai (6 trang); PayOS; review toàn diện 09-30 → vá 9/10 BUG + 2 lỗi DB (migration 030/031); vai trò Bố mẹ; Brevo |
| 2026-10-05 | Audit bảo mật toàn diện (47 phát hiện) + vá 17 |
| 2026-10-06 | Xác minh VPS (F-011 xác nhận: OTP sống 430 phút → đã sửa); đổi tài khoản admin; deploy nền tảng AI + cây dòng họ (cờ tắt) |
| 2026-10-07/08 | Hiệu năng cây, beta allow-list, GEDCOM/in; bật beta cho "Taido"; quyền kỷ niệm; kiểm AI đầu–cuối; đổi model rẻ; giao diện cây v2; 4 lần deploy trong riêng ngày 10-08 (`159b5f5`, `5edbc92`, `f18fe15`, `d019387`) |

---

## 4. Bug list

**Cách đọc:** *Mức độ* theo audit (P0 chặn beta · P1 nên sửa trước beta · P2 sửa sớm · P3 sau beta). *Trạng thái* đã **kiểm lại tại HEAD** (không chỉ chép từ báo cáo cũ).

### 4.1 Tổng hợp theo đợt phát hiện

| Đợt | Ngày | Số phát hiện | Đã sửa | Còn mở |
|---|---|---:|---:|---:|
| Review #1 (BE-1…18, MB-1…11, WB-1…12) | 2026-08-22 | 41 (7 Critical: BE-1…5, WB-1/2, MB-2) | Toàn bộ Critical + High (BE-6, 8, 9, MB-4, header bảo mật, CSPRNG OTP) + 3 mục Medium (BE-12, index, DB-4); BE-7 chỉ thêm cảnh báo khởi động | Phần lớn Medium/Low UX của mobile/web (xem §4.5) |
| Review #2–#3, tìm lỗi chủ động | 2026-09-05 → 09-23 | ≥ 15 (đếm từ log phiên và `current-state.md`) | Toàn bộ lỗi tìm được | 1 ghi nhận chưa tạo task (màn "Thiết lập cho Ông Bà" mockup) |
| Review toàn bộ 09-30 | 2026-09-30 | 10 BUG + 8 SEC + 6 PERF + 7 DB + 5 ARCH (một số là báo sai/trùng, đã đính chính trong chính báo cáo) | **BUG-001, 003…011** (9/10; commit `54afae2`, deploy `b17d279`) + DB-007, DB-008 (migration 030/031) | BUG-002 (SMS — thiếu nhà cung cấp, không phải lỗi mã), SEC-004/006/007, PERF-001/002/005, ARCH-001…005 |
| **Audit 2026-10-05** | 2026-10-05 | **47** (P0 1, P1 5, P2 24, P3 17) | **17 + F-017, F-018** | **28** (xem §4.2–4.4) |
| Lỗi phát hiện khi kiểm tra AI/quyền | 2026-10-08 | 6 | 6 | 0 |

### 4.2 Audit 2026-10-05 — đã sửa (đã deploy)

| ID | Mức | Vấn đề | Cách sửa |
|---|:-:|---|---|
| F-001 | P0 | Gói Free giới hạn 1 thành viên khi thanh toán tắt → không ai mời được ông bà | Hạn mức beta độc lập khi `!PAYMENTS_ENABLED`. **Hiệu chỉnh:** production đặt `PAYMENTS_ENABLED=1` nên bản vá không có tác dụng ở production; hiện 0 gia đình ở gói free nên chưa chạm, nhưng *gia đình tạo mới sẽ bị giới hạn 1 thành viên* → còn là **quyết định sản phẩm D1** (xem §5) |
| F-002 | P1 | `DELETE memory` xoá file ảnh của gia đình khác | Kiểm tra quyền sở hữu trước khi xoá, giao dịch |
| F-003 | P1 | Lộ mã mời mọi nhánh cho thành viên bất kỳ | UI ẩn 2 thẻ mã mời: mã nhánh chỉ `my_role='admin'`, mã dòng họ chỉ `group_admin` — **sửa hoàn toàn 2026-11-08 `5a3ba40`** (trước đó chỉ sửa 1 phần trên server) |
| F-004 | P1 | Xác nhận đơn thuốc không validate `reminder_times` → có thể làm cron của mọi người sập | Validate + cô lập lỗi từng thuốc |
| F-005 | P1 | "Bỏ lỡ liều" hiển thị thành "đã uống đủ" | Sửa 3 màn + API trả `missed` |
| F-006 | P1 | Push dùng chung 1 `tag` → cảnh báo "Gọi cho tôi" bị nuốt | Tag theo loại/đối tượng, `renotify`, `requireInteraction` |
| F-007…F-010 | P2 | Dashboard lộ sự kiện riêng tư / bỏ `share_health` / sai ngày UTC / chỉ 1 ông bà; check-in nhận giá trị lạ, luôn báo "đã gửi" | Lọc riêng tư, `todayISO()`, danh sách `elders[]`, validate + rate-limit + trả `recipients` |
| F-011 | P2 | Lệch múi giờ JS(+07) ↔ MySQL(UTC): OTP sống **430 phút** thay vì 10 | **Sửa riêng OTP/magic-link** (xác nhận trên production). Gốc rễ múi giờ **chưa sửa** → còn mở (§4.3) |
| F-012 | P2 | Tìm kiếm kỷ niệm 500 vì cột `photo_count` không tồn tại | Subquery COUNT |
| F-014/015 | P2 | Admin cuối rời gia đình → gia đình mồ côi; rời nhánh không thu hồi quyền dòng họ | Lưu trữ gia đình; thu hồi `group_members` |
| F-016 | P2 | Thao tác xoá không kiểm tra vai trò | Chủ nội dung hoặc admin |
| F-017/018 | P2 | SSRF mù ở `scan-image`; URL ảnh/thuốc client tự khai | Đọc file từ `uploads/` sau khi xác thực sở hữu; xoá ảnh đơn thuốc sau khi phân tích (commit `573f391`) |
| F-022 | P2 | Xoay vòng refresh token không nguyên tử | `DELETE` + kiểm `affectedRows` trong giao dịch |
| F-023 | P2 | OTP: trần brute-force yếu | Khoá toàn cục theo email |
| F-024 | P2 | `EMAIL_PROVIDER=console` coi là "email khả dụng" ở production | Trả false ở production |

### 4.3 Còn mở — mức P2 (kiểm lại tại HEAD ngày 2026-10-08)

| ID | Vấn đề | Tác động | Bằng chứng kiểm lại | Đề xuất |
|---|---|---|---|---|
| F-011 (phần còn lại) | Múi giờ MySQL = `SYSTEM`(UTC) trong khi app dùng +07:00 | Cột ghi `NOW()` rồi đọc qua mysql2 lệch 7 giờ khi hiển thị (`health_status_at`, `last_active_at`); `refresh_tokens.expires_at` dài thêm 7 giờ | `@@global.time_zone=SYSTEM` đo ngày 2026-10-08 | Đặt `default-time-zone='+07:00'` sau khi thử trên bản sao DB |
| F-013 | Kỷ niệm phạm vi `group` của nhánh khác hiện ở danh sách nhưng bấm vào chi tiết/bình luận → 404 | Tính năng "ký ức cả dòng họ" hỏng ở phía nhánh khác | `memory.ts:586` — `_memoryRow` ép `m.family_id=?` | Cho phép `OR (visibility_scope='group' AND family_group_id=…)` |
| F-019 | Hạn mức dung lượng dựa vào `file_size_bytes` do client khai | Qua mặt gói trả phí; lấp ổ đĩa | Chưa đổi | Lấy kích thước thật bằng `fs.stat` |
| F-020 | Mọi upload (ảnh gia đình, giọng nói) phục vụ công khai tại `/static` | URL là "capability" không thu hồi được; ảnh đơn thuốc đã được xoá sau phân tích nên rủi ro hạ | `index.ts:117` | URL ký hạn ngắn |
| F-021 | Token trong `localStorage`; access 7 ngày; refresh 30 ngày mặc định (365 theo env mẫu); đăng xuất không thu hồi access token | Lộ token → dùng được tối đa 7 ngày | `auth.ts:29-30` | Access 15–30 phút + refresh xoay vòng |
| F-025 | Audio nhắc thuốc cache theo `med_id + giờ`, không vô hiệu khi sửa tên/liều | Nghe tên/liều thuốc **cũ** (chỉ khi `TTS_PROVIDER=http`) | Chưa đổi | Gắn hash `(tên, liều, giờ)` vào tên file |
| F-026 | Parser đơn thuốc nhầm "tối đa" thành buổi tối, độ tin cậy `high` | Nhắc sai giờ (có bước người dùng xem lại) | Chưa đổi | Khớp theo ngữ cảnh |
| F-027 | Migration chạy lại **toàn bộ 45 file mỗi lần khởi động**, không có bảng ghi nhận; có câu lệnh dữ liệu không idempotent về ngữ nghĩa | Ghi đè điều chỉnh thủ công của vận hành; migration lỗi → API không lên | Patch ở nhánh `fix/migration-ledger`, **chưa thử với MySQL thật, chưa merge** | Thử trên bản sao DB rồi merge |
| F-028 | Sao lưu **chỉ nằm trên VPS** | Mất VPS = mất DB + ảnh | `STATUS.md` ghi "bản ngoài VPS tự động: chưa" | `rclone crypt` ra ngoài + giám sát |
| F-029 | Không có giám sát lỗi; log API chỉ ra stdout, **bị xoá mỗi lần deploy** và xoay vòng 3×10 MB | Không điều tra được sự cố; không tính được tỉ lệ lỗi lịch sử (xem file 02) | `docker logs` của api hiện chỉ có 75 dòng kể từ lần deploy gần nhất; không có `unhandledRejection` handler trong `index.ts` | Sentry/GlitchTip + lưu log ra volume |
| F-030 | Test dùng DB giả; web chưa có test thật; autodeploy không có cổng CI | Lỗi SQL/phân quyền lọt qua test | `ci.yml` có nhưng không chặn deploy | Test tích hợp MySQL + cổng CI trước khi vào `autodeploy` |

### 4.4 Còn mở — mức P3 (F-031 … F-047)

17 mục thấp (chi tiết trong `GoldenCare/review/06_FINDINGS.md`). Đáng chú ý:

| ID | Vấn đề |
|---|---|
| F-031 | Sửa nhật ký tuân thủ thuốc cho ngày bất kỳ; đọc có tác dụng phụ (ghi log `pending`) |
| F-032 | Rate-limit theo IP → gia đình dùng chung wifi chia sẻ hạn mức |
| F-033 | Ông bà bấm "Đăng xuất" xoá mọi refresh token → không vào lại được tới khi con cháu cấp link |
| F-034 | `pair/redeem` đánh dấu đã dùng trước khi cấp phiên |
| F-039 | `refreshAccessToken` không timeout → có thể treo mọi request |
| F-043 | `ensureLogsForUser` chạy tuần tự `INSERT IGNORE`; `GroupEldersToday` N×6 truy vấn |
| F-044 | Không có `unhandledRejection`/`uncaughtException` |
| F-046 | `greetings/by-event` lộ lời chúc giữa người khác |
| F-047 | Bấm đúp "xác nhận đơn thuốc" tạo thuốc trùng |
| F-040 | Mobile: token MMKV không mã hoá; build release rơi về debug keystore |

### 4.5 Lỗi từ các đợt trước còn tồn đọng (không phải bảo mật)

| Nguồn | Mục | Tình trạng |
|---|---|---|
| Review #1 | MB-1 widget màn hình chính chưa có native module | Chưa làm (tạm dừng mobile) |
| Review #1 | MB-3, MB-5…MB-11 (mobile), WB-3…WB-12 (web): race / thiếu try-catch / trùng code | Phần web đã được quét lại ở các đợt 09-11, 09-23 (không còn bug thật); mobile **chưa rà lại** |
| Review #1 | BE-10 không có validate runtime (zod/joi) | Chưa làm; từng route tự validate |
| Review #1 | BE-18 `syncSteps()` gọi endpoint không tồn tại | Dead code; sẽ vỡ khi nối bước chân thật |
| 09-30 | SEC-004/ARCH-002 rate-limit trong RAM mất khi restart | Chấp nhận (1 instance) |
| 09-30 | PERF-001 tìm sự kiện quét ±365 ngày trong bộ nhớ | Chưa tối ưu |
| current-state | Màn "Thiết lập cho Ông Bà" (mobile) là mockup, tiến độ dùng `Math.random()` | **Chưa có task** |
| 2026-09-23 | Hàng đợi offline tạo kỷ niệm (mobile) không mang `visibility_scope` | Chấp nhận |
| 2026-09-23 | API `GET /families/:id/members` chưa trả vai trò dòng họ của từng thành viên | Chấp nhận |
| Lint | `web/src/pages/health/BMIPage.tsx:460` `no-empty` | Có sẵn từ trước |

### 4.6 Lỗi phát hiện & đã sửa 2026-11-08 (session trực tiếp trên trình duyệt)

| ID | Vấn đề | Root cause | Trạng thái |
|---|---|---|---|
| **B01** | Link mời (`/join-family?code=`) join ngay không xác nhận — ai bấm nhầm/nhận link lạ vào gia đình ngay | `useEffect` auto-submit khi có `?code=` trong URL | ✅ **Đã sửa `5a3ba40`**: thêm `GET /families/lookup?code=` preview tên gia đình; `JoinFamilyPage` hiện xác nhận (tên + thành viên + nút Tham gia/Hủy) |
| **B02** | Vai trò "Thành viên" thấy và chia sẻ cả 2 mã mời (mã nhánh + mã dòng họ) | UI render không có kiểm tra role | ✅ **Đã sửa `5a3ba40`**: mã nhánh chỉ `my_role='admin'`; mã dòng họ chỉ `isGroupAdmin` |
| **B03** | Thẻ Ngày Nhà giáo (và mọi solar holiday) trên trang chủ hiện "null/null âm" | `UpcomingRow` dùng `String(null).padStart(2,'0')` trực tiếp | ✅ **Đã sửa `5a3ba40`**: dùng `eventLunarLabel(ev)` có fallback `solarToLunar()` |
| **B04** | Mở chi tiết ngày lễ (Ngày Nhà giáo…) chỉ thấy tiêu đề "Sự kiện" và note, không có tên/ngày | Server `GET /events/:eid` không xử lý `holiday:...` ID; `EventDetailPage` return early cho `isHoliday` | ✅ **Đã sửa `5a3ba40`**: server trả `HolidayOccurrence` cho `holiday:*` ID; client fetch bình thường |
| **B05** | Cài đặt ghi "bản ghi âm" trong danh sách gửi AI bên ngoài (sai) | Text cũ trong `AiSettingsCard.tsx` | ✅ **Đã sửa `5a3ba40`**: bỏ "bản ghi âm" khỏi danh sách, thêm giải thích rõ STT chạy trên trình duyệt |
| **B06** | Chính sách bảo mật thiếu mục "Dữ liệu sức khỏe" (BMI, thuốc, bước chân, ảnh đơn thuốc) | `PublicPrivacyPage.tsx` section "Thông tin thu thập" không liệt kê health data | ✅ **Đã sửa `5a3ba40`**: bổ sung mục "Dữ liệu sức khỏe (tùy chọn)" |
| **B07** | "Tết Dương Lịch" (capital L) xuất hiện 2 lần trên lịch 01/01 | Người dùng tạo thủ công sự kiện "Tết Dương Lịch" từ năm trước (ngày âm cũ); ngày âm bây giờ sai | Không phải lỗi mã — **hành động thủ công**: vào Lịch → bấm sự kiện đó → Xóa |

### 4.7 Lỗi/rủi ro mới ghi nhận khi lập báo cáo này (chưa có trong audit)

| ID | Mô tả | Bằng chứng | Mức đề xuất |
|---|---|---|:-:|
| **N01** | **Không đo được trải nghiệm thật**: `visit_logs` chỉ ghi "lượt vào" và 1 sự kiện hoạt động/10 phút/người; **90% (896/993) sự kiện hoạt động chỉ là lệnh poll `/notifications/unread-count`** → số "phiên", "thời lượng", "trang/phiên" sai lệch (xem file 02) | Truy vấn `visit_logs` 2026-10-08 | P2 |
| **N02** | Chỉ số web **CLS cao**: 0,17–0,59 trên desktop, **2,7–3,6 trên `/login` khi mô phỏng điện thoại** (ngưỡng tốt ≤ 0,1) | Đo Edge headless 5 lần/cấu hình (file 02 §2) — *nguyên nhân chưa xác định*, cần xác nhận lại bằng Lighthouse/PageSpeed | P2 |
| **N03** | **Nhiễu thông báo**: 704 thông báo `medication_missed` + 154 `inactive_elder` trên 30 tài khoản; chỉ 11,9% (84) và 11,7% (18) đã đọc → nguy cơ "loãng" cảnh báo thật khi có người dùng thật | `notifications` | P3 (kiểm lại khi có người dùng thật) |
| **N04** | 14 giao dịch PayOS `pending` từ 2026-09-29 chưa bao giờ được chuyển trạng thái | `transactions` | P3 |
| **N05** | Cây demo "Taido": 2 nhánh chưa nối với nhau | Dữ liệu | Dữ liệu, không phải mã |
| **N06** | `last_active_at` của 9 tài khoản demo được gán ngẫu nhiên (theo yêu cầu 2026-10-08) → chỉ số "người dùng hoạt động 7 ngày" trên trang admin **cao hơn thực tế**; riêng `visit_logs` thì không bị đổi | Log 13 | Lưu ý khi đọc số liệu |
| **N08** | **Gia đình gói Miễn phí tự thành Basic sau mỗi lần deploy**: migration 015 đặt mặc định dung lượng 2GB và 029 (bước 4) nâng mọi `free` có ≥ 2GB lên `basic`, cả hai chạy lại mỗi lần API khởi động ⇒ gói Free "thêm được rất nhiều"; thêm người còn có thể vượt hạn mức khi gửi song song. **ĐÃ SỬA ở master (TASK-059), CHƯA deploy.** Đo trên bản sao production 2026-10-09: 23 gia đình `free` (đều 1 thành viên, giới hạn 2GB), 13 `basic` không có giao dịch Basic. **Dữ liệu production chưa đổi và đề xuất KHÔNG hạ/thu hẹp** (người dùng thật đang dùng) | Tái hiện trên MySQL 8 thật; thử bản sửa trên bản sao production (`docs/workflow/release-readiness-2026-10-09.md`) | P1 (đã sửa mã) |
| **N07** | Tài khoản `analysis` (chỉ xem) và quyền admin dùng chung cấu hình env; mật khẩu admin cũ của chủ dự án không lưu ở đâu — quên là phải đặt hash mới | `STATUS.md` | Thông tin |

### 4.7 Lỗi phát hiện & đã sửa trong 2 ngày gần nhất (2026-10-07 → 10-08) — minh hoạ chất lượng kiểm thử

| Lỗi | Phát hiện bằng | Trạng thái |
|---|---|---|
| Quét đơn thuốc bằng ảnh **không nằm dưới** cờ AI / đồng ý gia đình / ngân sách | Đọc code + gọi model thật | Đã sửa, deploy `5edbc92` |
| Model TTS mặc định (`openai/gpt-4o-mini-tts-2025-12-15`) **không tồn tại** trên OpenRouter | Gọi danh sách model thật | Đã thay |
| Qwen 3.7 trả nội dung rỗng vì "suy nghĩ" hết `max_tokens` | Gọi thật | Luôn gửi `reasoning:{enabled:false}` |
| Bản tin tuần AI: sai đối tượng, đoán giới tính "ông/bà", "loại thuốc", "null", "bạn ấy" | Chạy 20 lần với model thật | Prompt + bộ kiểm tra; 20/20 |
| Gợi ý ảnh AI dùng cache **trước** khi kiểm đồng ý | Đọc code | Đã sửa |
| Tài liệu của chính tôi nói sai quy tắc xoá kỷ niệm/bình luận | Đối chiếu code | Đã đính chính trong 185 ca kiểm thử theo vai trò |
| `permissions` web ↔ server lệch (ông bà vẫn thấy ô bình luận) | Trình duyệt 5 vai trò | Đã thống nhất `memoryPermissions` dùng chung |

### 4.8 Sự cố production đã xảy ra (từ log autodeploy trên VPS)

| Thời điểm (giờ VN) | Sự cố | Nguyên nhân gốc | Ảnh hưởng | Xử lý |
|---|---|---|---|---|
| 2026-09-22 | Push `d74e1f9` không được VPS nhận | `autodeploy.sh` mất bit thực thi (commit từ Windows, `git reset --hard` khôi phục mode 644) → service `status=203/EXEC` | Không gián đoạn site (bản cũ vẫn chạy) | Sửa quyền thực thi, deploy lại (log `2026-09-22_04`) |
| 2026-10-01 23:26 → 23:44 | **3 lần deploy liên tiếp thất bại** (`81bf7e6`, `27be295`, `45eb087`), tự rollback về `95a1958` | Migration `033_elder_health_status.sql` dùng `ADD COLUMN IF NOT EXISTS` — **MySQL 8.0 không hỗ trợ**; entrypoint lặp migrate 15 lần rồi thoát → API không healthy | Mỗi lần ~4–5 phút build + chờ healthcheck rồi rollback; trong khoảng đó API mới không phục vụ (chưa có probe ngoài để đo downtime chính xác) | Viết lại migration theo mẫu `information_schema`; rollback mã nhưng **không** hoàn tác DB |
| 2026-10-03 13:24 → 13:33 | 1 lần thất bại (`ce8bef2`), rollback về `250835a`; deploy lại thành công `047c1eb` sau 9 phút | Migration `034` cùng lỗi cú pháp | ~5–6 phút API mới không lên | Sửa migration (`047c1eb`) |
| 2026-10-06 | Mã OTP email sống **430 phút** thay vì 10 | Lệch múi giờ MySQL(UTC) ↔ app(+07) (F-011) — phát hiện khi xác minh VPS | Cửa sổ khai thác OTP dài hơn dự kiến; chưa ghi nhận lạm dụng | Sửa bằng `NOW() + INTERVAL 10 MINUTE` + test hồi quy |

**Bài học đã áp dụng:** sau sự cố 10-03, migration mới được chạy thử 2 lần trên container MySQL 8 tạm trên VPS (bind 127.0.0.1, tunnel SSH) trước khi merge vào `autodeploy`; phần log hiện giữ (từ 10-06) cho thấy 26 lần deploy liên tiếp không lỗi. Điểm còn thiếu: rollback mã **không** hoàn tác DB, và không có cổng CI chặn commit hỏng trước khi vào `autodeploy` (F-027, F-030).

---

## 5. Việc còn lại / điều kiện beta

### 5.1 Điều kiện bắt buộc trước beta (theo `07_BETA_READINESS`) — hiện trạng

| # | Điều kiện | Hiện trạng |
|---|---|---|
| 1 | F-001 beta không bị chặn 1 thành viên | ⚠ Bản vá có nhưng **vô hiệu khi `PAYMENTS_ENABLED=1`**; cần quyết định sản phẩm D1 |
| 2 | F-002, F-003 cách ly dữ liệu | ✅ |
| 3 | F-004 | ✅ |
| 4 | F-005, F-006, F-010 | ✅ |
| 5 | F-007, F-008, F-012 | ✅ |
| 6 | F-011 múi giờ | ⚠ Mới sửa OTP; gốc rễ còn mở |
| 7 | F-024 email production | ✅ (`EMAIL_PROVIDER=smtp`, gửi qua Brevo) |
| 8 | Sao lưu ngoài VPS + giám sát lỗi (F-028, F-029) | ❌ **Chưa** |
| 9 | `tsc` + test + build + `npm audit --omit=dev` | ✅ tsc/test/build; ⚠ `npm audit` **chưa ghi nhận kết quả** |

### 5.2 Quyết định đang chờ chủ dự án

00. ~~Chính sách gói Free~~ — **ĐÃ QUYẾT 2026-10-09: giữ Free = 1 thành viên** (không đổi mã). 23 gia đình Free tiếp tục không thêm được ông bà và phải nâng gói; giữ nguyên 13 gia đình Basic và dung lượng 2GB hiện có. Còn lại chờ lệnh: **deploy TASK-058 + 059** (hồ sơ: `docs/workflow/release-readiness-2026-10-09.md`).
0. **Lưu trữ media trên Cloudflare R2 / video:** 9 câu hỏi D1–D9 ở [kế hoạch](../../docs/project/cloudflare-storage-plan.md) §9 (mặc định đề xuất: chuyển ảnh/ghi âm lên R2 theo giai đoạn, làm trước phần sao lưu `rclone` sang R2; video để sau). Không giai đoạn nào tự chạy.
1. **Bật AI?** Đề xuất: lời chúc + gợi ý ảnh trước (gia đình phải bật "Tính năng AI"); bản tin tuần sau khi theo dõi; OCR cần thử ảnh đơn thật; TTS cần tính phí vào `ai_usage` trước.
2. **Đổi khoá OpenRouter** (khoá đã gửi qua chat).
3. **D1:** gia đình mới tạo mặc định gói free = 1 thành viên khi `PAYMENTS_ENABLED=1` — giữ paywall hay cấp hạn mức beta?
4. **Cây dòng họ:** mở thêm dòng họ beta; QA thủ công 3 vai trò; ông bà rà soát bảng xưng hô; thời hạn giữ dữ liệu xoá mềm (đề xuất 90 ngày + job dọn); nối 2 nhánh demo.
5. **Thùng rác kỷ niệm** (xoá mềm) — hiện xoá là mất thật.
6. Có đưa mobile trở lại lộ trình không (hiện tạm dừng).

### 5.3 Rủi ro hàng đầu

| Rủi ro | Mức | Giảm thiểu |
|---|:-:|---|
| Mất VPS = mất toàn bộ dữ liệu (chưa có sao lưu ngoài) | **Cao** | Bật `RCLONE_REMOTE` + mã hoá + diễn tập |
| Sự cố production không ai biết (không giám sát) | **Cao** | Uptime ping ngoài + Sentry/GlitchTip |
| Số liệu người dùng không phản ánh thật (bị nhiễu bởi demo/poll/last_active giả) | Trung bình | Ghi sự kiện phiên đúng nghĩa (xem file 02 §7) |
| Mở rộng quá sớm khi chưa có người dùng thật | Trung bình | Chạy beta 10 gia đình quen biết trước |

---

*Báo cáo lập ngày 2026-10-08. Mọi con số "production" lấy bằng truy vấn đọc-không-ghi; không dữ liệu cá nhân nào được trích vào báo cáo.*

## Lịch sử cập nhật

> Quy tắc: mỗi khi hiện trạng đổi phải cập nhật file này và `02_tong-hop-ky-thuat.md`, rồi thêm một dòng ở đây — xem [`rules/ai-agent/outcome-reports.md`](../../rules/ai-agent/outcome-reports.md). Bản làm việc: `D:\taido\outcome2\`; bản chép có version: `taido/outcome2/` (giống hệt).

| Ngày | Thay đổi | Lý do |
|---|---|---|
| 2026-10-08 | Lập báo cáo lần đầu (47 phát hiện audit, 4 deploy lỗi, số liệu production) | Yêu cầu chủ dự án |
| 2026-10-08 | Thêm kế hoạch Cloudflare R2 + video (PLANNED, chưa triển khai); thêm quyết định chờ ở §5.2; ghi quy tắc cập nhật báo cáo | Yêu cầu "lên kế hoạch nhưng chưa triển khai" và "ghi vào rule" |
| 2026-10-08 | Thêm dòng 15b "Nhiệm vụ hôm nay" (TASK-058, CODE-ONLY, chưa deploy); cập nhật số liệu: 444 test, 155 operation OpenAPI, 46 migration | Yêu cầu "sửa lại nhiệm vụ của trang chủ web — đưa vào hoạt động thật" |
| 2026-10-09 | Chủ dự án chốt: giữ Free = 1 thành viên (đóng quyết định chính sách Free) | Trả lời câu hỏi trước khi deploy |
| 2026-10-09 | Thử bản chờ deploy trên bản sao dữ liệu production (migration sạch, 320/320 GET OK, hạn mức đúng, thêm ông bà + SĐT + ghép QR OK); đo lại phân bố gói (free 23); sửa đề xuất dữ liệu: KHÔNG hạ 13 gia đình Basic; thêm quyết định chính sách Free | Yêu cầu: đã có người dùng thật, bảo đảm không lỗi |
| 2026-10-08 | Thêm N08 (gia đình free tự thành Basic mỗi lần deploy — đã sửa mã, chưa deploy, dữ liệu prod chưa sửa); cập nhật phân bố gói đo lại và số liệu: 450 test, 47 migration | Yêu cầu "kiểm tra trang thêm ông bà … gói free thêm rất nhiều" (giữ nguyên SĐT/SMS) |
| 2026-10-09 | Thêm dòng 15c: làm lại trải nghiệm đợt 1 (bỏ chọn vai trò, trang Chào mừng, đổi "ông bà" → "người thân"; CODE-ONLY, chưa deploy) | Yêu cầu "sửa đổi lớn cho web để phù hợp thị trường" |
| 2026-10-09 | Cập nhật dòng 15c: đợt 2 làm lại khung giao diện (ảnh bìa theo người dùng, thẻ người dùng, Trang chủ + hướng dẫn); thêm migration 048 và endpoint ảnh phẳng (CODE-ONLY, chưa deploy) | Yêu cầu "sửa đổi lớn cho web để phù hợp thị trường" |
| 2026-10-09 | Cập nhật dòng 15c: đợt 3 = Lịch mới + trang Ảnh + cron nhắc trước thật + ngày đặc biệt mới; migration 049 (CODE-ONLY, chưa deploy) | Yêu cầu "sửa đổi lớn cho web để phù hợp thị trường" |
| 2026-10-10 | Cập nhật dòng 15c: đợt 4 = Lời chúc kiểu trò chuyện (API conversations/phân trang con trỏ/broadcast, migration 050; CODE-ONLY, chưa deploy) | Yêu cầu "sửa đổi lớn cho web để phù hợp thị trường" |
| 2026-10-10 | Cập nhật dòng 15c: đợt 5 = Cây gia đình; hoàn tất kế hoạch 5 đợt làm lại trải nghiệm (CODE-ONLY, chưa deploy; cần thử migration 048–050 trên MySQL thật trước khi deploy) | Yêu cầu "sửa đổi lớn cho web để phù hợp thị trường" |
| 2026-10-10 | Deploy `4e88f3e` lên production: dòng 15b/15c chuyển CODE-ONLY → LIVE; ghi commit đang chạy; migration 046–050 đã áp dụng (đã thử trước trên MySQL 8.0.46 tạm); sao lưu trước deploy `db-20261010-005157`; 0 lỗi 5xx sau deploy | Chủ dự án yêu cầu "Merge sang autodeploy" và kiểm VPS |
| 2026-10-10 | Deploy `2c4e691` (chỉ web, không migration): sửa lỗi hướng dẫn trang chủ bị thanh bên phải che (hộp thoại/xem ảnh cũng vậy); đổi tab nhanh hơn; bỏ giao diện tối. Đã kiểm trên bản chạy thật `goldenmemories.vn` với API giả: hướng dẫn 5 bước ở 1440 px và 4 bước ở 390 px đều nằm trên cùng và trong màn hình; 7 trang công khai có nội dung; 0 lỗi console, 0 phản hồi ≥400 từ site; không còn "Giao diện tối", người từng bật dark tự về sáng. ⚠ Chưa đọc được `deployed_sha`/log API vì SSH tới VPS không kết nối được từ máy dev (kiểm gián tiếp bằng gói JS công khai) | Chủ dự án báo hướng dẫn bị che + đổi tab chậm + xoá giao diện tối; yêu cầu "kiểm tra trang web" và cập nhật outcome2 |
| 2026-10-10 | Deploy `97dc27e`: admin Người dùng có phân trang (7/trang), bộ lọc, sắp xếp, nhãn Demo; số liệu tổng quan loại trừ dữ liệu demo. Ghi **48 tài khoản DEMO gói Free** lên production (sao lưu trước; id `dd000000-…`, đuôi email `goldenmemories.com`, 1 gia đình/người) — **không tính là người dùng thật**: số liệu "người dùng thật" vẫn là 56. | Chủ dự án yêu cầu; demo luôn phân biệt được trong admin |
| 2026-10-10 | Deploy `70c9677` (chỉ web admin, không migration): 3 biểu đồ ở trang Tổng quan admin không còn bị che/cắt dữ liệu — xếp dọc full-width, hiện số liệu trên đầu cột, màn hẹp thì cuộn ngang (nguyên nhân: 14 cột trong thẻ ~280px khiến nhãn ngày chồng nhau và hàng nhãn bị thẻ cắt mất các ngày gần nhất). Kiểm gián tiếp: gói JS công khai của trang admin đổi `admin-Cm3cfHsR.js` → `admin-G7YHphB4.js` và chứa mã sửa. ⚠ Chưa xem bằng mắt trên trình duyệt; chưa chạy `tsc`/`build`/`lint` ở máy dev (không có Node) — build do VPS thực hiện; chưa đọc được `deployed_sha`/log autodeploy vì SSH tới VPS không kết nối được từ máy dev | Chủ dự án báo 3 biểu đồ admin bị che mất dữ liệu; yêu cầu "deploy cho tôi" |
| 2026-10-17 | Deploy `a2fcf8d` (chỉ web, trang thiệp `guiyeuthuong.goldenmemories.vn`, không migration): làm đẹp cảnh mở thiệp — thiệp/phong thư co giãn theo màn hình (máy tính tới 520 px thay vì cố định 380 px), sửa dòng "Chạm vào phong thư" bị che sau phong thư, thêm lời dẫn "Bạn nhận được một tấm thiệp từ …", sửa bóng/lót mặt trong nắp và quầng sáng tem sáp bị cắt vuông, ánh kim quét khi mở xong. Kiểm bằng Edge + API giả ở 360/390/400/1440 px (4 mẫu, lời chúc dài); sau deploy: trang chính 200, thiệp 200, CSS mới đã phục vụ. ⚠ Chưa thử điện thoại thật | Chủ dự án yêu cầu kiểm trang thiệp, hiệu ứng "thật đẹp" từ mở đến xem thiệp |
| 2026-10-17 | Deploy `bc1ddf2` + `6a241d1` (chỉ web trang thiệp, không migration): làm lại cảnh mở phong thư cho giống thật — sửa lỗi nắp mở ra chúc đầu xuống (mặt trong nắp vẽ ngược), nắp bật spring + nảy nhẹ, tem sáp vỡ thành mảnh vụn rơi theo trọng lực, lòng phong thư tối có hoạ tiết, phong thư rung khi tem vỡ; hiệu ứng rút thiệp giữ nguyên. **Sự cố nhỏ:** bản `bc1ddf2` làm mất màu mặt ngoài nắp (nắp trong suốt lúc phong thư đóng) chạy trên production khoảng 1 giờ, sửa bằng `6a241d1` (thêm lại 1 dòng CSS); bài học: sau khi sửa CSS phải chụp cả trạng thái ĐÓNG. Kiểm bằng Edge + API giả; ⚠ chưa thử điện thoại thật | Chủ dự án yêu cầu làm phần mở phong thư giống thật, rồi báo thiếu phần nắp tam giác |
| 2026-10-17 | Deploy `0c6b00e` + `f6b3bd3` (chỉ web chính, không migration): đổi logo web chính sang logo "Gm" mới (`D:\EXE\__Project__\logo.png`): bộ logo.png/logo-256.webp/favicon/apple-touch-icon/icon-192/512/maskable (chữ Gm trên nền kem; favicon trong suốt), og:image/twitter:image trỏ goldenmemories.vn. Bản đầu vẫn hiện logo cũ vì Cloudflare + trình duyệt cache file cùng tên 4 giờ (`max-age=14400`) → đổi tên file (`*-gm*`) và trỏ index.html/admin.html/manifest/sw.js/Logo.tsx sang tên mới. Kiểm sau deploy: 8 file logo mới 200 đúng loại/kích thước, manifest và og:image trỏ tên mới, trang chính + thiệp 200. ⚠ Icon Android (`android/`) chưa đổi; chưa xem trên điện thoại thật; ai đã cài PWA có thể phải gỡ và thêm lại để thấy icon mới | Chủ dự án yêu cầu đổi logo web chính, sau đó báo còn thấy logo cũ |
| 2026-10-18 | Deploy `4b5d4a5` (chỉ web chính, không migration): banner 20/10 nổi bật đầu trang giới thiệu (dải chữ chạy, nền đổi sắc, cánh hoa rơi, phong thư tự mở, nút phát sáng, đếm ngược) giới thiệu và dẫn tới `guiyeuthuong.goldenmemories.vn`; route `/landing` + bấm logo trong ứng dụng (sidebar, ngăn kéo, header mobile) về trang giới thiệu; header trang công khai hiện "Vào ứng dụng" khi đã đăng nhập. Kiểm bằng Edge 1280/390 px; sau deploy bundle CSS mới, `/`, `/landing`, trang thiệp 200. ⚠ Chưa xem trên điện thoại thật | Chủ dự án yêu cầu banner 20/10 + logo về landing + deploy ngay |
| 2026-10-19 → 10-22 | Deploy `ef3c34b` → `b3e69af` (2026-10-19/20, 9 lần): **thêm ảnh thật thành viên vào landing/about** (`6997f7d`). Deploy `649fd16`, `6574cd2` (2026-10-22): sửa TypeScript isComposing cast + OTP VIE IME; **1 lần thất bại** (`f6a52bd`, tự rollback ~6 phút). **Giao diện web mới v1.0** (`5c0ab9c`, 6574cd2). Chưa đo lại số liệu chi tiết trong giai đoạn này | Quy tắc cập nhật báo cáo sau deploy |
| 2026-11-01 | Deploy `7c15040` (09:41): **bật `FAMILY_TREE_ENABLED=1` toàn hệ thống** (`0ae1a91`); sửa Google cert error + widget cron batch (`137efdc`); Google ID token clock-skew fallback (`97b2f8a`). Deploy `076bafe` (13:36): ap ban web v1.1 sửa lỗi xx-large/nav/refresh family (`416d1ed`). **Feature #27 chuyển 🟡 LIVE-HẠN CHẾ → ✅ LIVE** | Quy tắc cập nhật báo cáo sau deploy |
| 2026-11-03 | **Đo lại trực tiếp trên VPS** (SSH + truy vấn DB đọc-không-ghi): SHA `076bafe`; 204 người dùng (100 mới từ 2026-10-10), 124 gia đình, 119 dòng họ, 274 kỷ niệm, 497 ảnh, 36 lời chúc, 5084 thông báo, 31 thuốc, 1441 nhật ký liều, 1 dòng ai_usage, 6786 visit_logs, 0 push_subscriptions, 8 giao dịch success/22 pending; DB 14.70 MB; tải lên 14.4 MB; ổ 31/89 GB (36%); RAM 1586/4399 MB; API 52 MB, MySQL 279 MB; MySQL uptime 42+ ngày liên tục; 25 deploy thành công / 1 thất bại tổng cộng. Cập nhật tóm tắt, feature #27, header | Yêu cầu cập nhật thông số outcome2 |
| 2026-11-08 | **Deploy `5a3ba40`** (03:22): sửa 6 bug bảo mật/UI báo cáo qua kiểm thử trực tiếp trên trình duyệt. Thêm section 4.6 "Lỗi phát hiện & đã sửa 2026-11-08" (B01–B07). Cập nhật F-003 → "đã sửa hoàn toàn". SHA production mới. Thêm `GET /v1/families/lookup?code=` (preview tên gia đình không join) và xử lý `holiday:*` ID trong `GET /events/:eid`. | 7 bug phát hiện từ kiểm thử trực tiếp; 6 đã fix, 1 (B07 duplicate Tết) là dữ liệu người dùng |
