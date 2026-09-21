# ADR-0010: Hướng "elder-first" — ghép ông bà bằng link/QR, PWA, màn "Hôm nay"

- **Trạng thái:** Accepted (giai đoạn 1 đã code; giai đoạn 2–3 xem kế hoạch)
- **Ngày:** 2026-09-22
- **Liên quan:** [ADR-0007](ADR-0007-web-figma-redesign.md) (giao diện Figma dành cho con cháu), `Rule/05-ux-ong-ba.md`

## Bối cảnh
Người dùng cuối là ông bà 55+, rất ngại đăng nhập bằng email/OTP và cài đặt. Bài báo về HeyPaaaa (đồng bộ hai tài khoản
vợ–chồng theo thời gian thực, trợ lý AI có cảnh báo, làm theo giai đoạn) gợi ý mô hình: **con cháu thiết lập một lần,
ông bà chạm một lần, cả nhà cùng thấy**.

## Quyết định (giai đoạn 1)
1. **Tài khoản ông bà do con cháu tạo hộ** (`users.is_managed=1`, không email/SĐT) — admin gia đình gọi
   `POST /v1/families/:fid/elders`, nhận link `…/pair#t=<token>` và mã QR.
2. **Link ghép bảo mật:** token 32 byte CSPRNG, DB chỉ lưu SHA-256, dùng **một lần**, hết hạn 24 giờ, đổi bằng một câu
   `UPDATE` có điều kiện (atomic), rate limit 10/10 phút/IP. Token nằm ở **URL fragment** (không vào log nginx/Referer),
   bị xoá khỏi thanh địa chỉ ngay; ông bà phải **chạm nút** mới đổi link (công cụ xem trước link của ứng dụng chat không
   "ăn" mất link). QR sinh ngay trong trình duyệt. Có thể cấp lại link (thu hồi link cũ, tuỳ chọn đăng xuất mọi máy).
3. **Phiên dài cho tài khoản managed:** refresh token 365 ngày và giữ hạn khi xoay vòng (máy riêng của ông bà, không có
   email để đăng nhập lại). Xoá khỏi gia đình → thu hồi link + refresh token.
4. **PWA** (không thêm thư viện): manifest đủ icon 192/512/maskable, service worker viết tay chỉ cache app shell và
   `/assets/*` (có hash), **không cache API/dữ liệu sức khỏe**; trang "chưa có mạng" thân thiện; nút cài (Android) /
   hướng dẫn (iPhone). Web admin không đăng ký service worker.
5. **Màn "Hôm nay"** của ông bà là một trang phẳng, chữ ≥ 20 px, nút ≥ 56 px, một request `GET
   /v1/families/:fid/members/:uid/today` — **không** áp phong cách Figma (banner/gradient) cho vai elder (Rule/05).

## Hệ quả
- (+) Ông bà vào ứng dụng không cần email/mật khẩu; con cháu chủ động cấp lại khi mất máy.
- (−) Ai có link còn hạn đăng nhập được thành ông bà → hết hạn ngắn, dùng 1 lần, thu hồi được; cân nhắc thêm mã xác nhận.
- (−) Gói Basic giới hạn 3 thành viên: tài khoản ông bà tạo hộ cũng tính vào hạn mức.
- Giai đoạn 2 (đồng ý chia sẻ, thông báo uống/quên thuốc, Web Push, cảnh báo lâu không hoạt động) và giai đoạn 3
  (ghi âm "Kể chuyện", trợ lý FAQ có kiểm duyệt, không LLM) sẽ bổ sung vào ADR này khi triển khai.

## Giai đoạn 2 — vòng chăm sóc & Web Push (đã code, 2026-09-22)
- **Đồng ý chia sẻ:** `users.share_health` (mặc định 1 = giữ hành vi cũ) + `health_consent_at` (NULL = chưa được hỏi). Ông bà trả lời một lần trên
  "Hôm nay" (`HealthConsentCard`), đổi ý ở Cài đặt (`PUT /v1/auth/me/health-sharing`, chỉ cho chính mình). Khi tắt: `sameFamily` (health) và
  `GET …/today` trả 403 (`HEALTH_SHARING_OFF`), danh sách thành viên che `last_active_at`, không có thông báo/cảnh báo nào về người đó.
- **Thông báo cho con cháu (không bao giờ cho ông bà):** `medication_taken` (đúng 1 lần lúc chuyển sang taken), `medication_missed` (cron 30 phút, gộp mỗi người
  1 thông báo/lượt, bỏ liều > 1 ngày), `inactive_elder` (cron hằng giờ 07–22h VN, ngưỡng `INACTIVITY_ALERT_HOURS` mặc định 36, tối đa 1 lần/24h). Nội dung
  **không ghi tên thuốc** (hiện trên màn hình khoá). "Lần hoạt động cuối" = lần gọi API cuối, không phải tín hiệu sức khỏe.
- **Web Push** (`web-push`, VAPID, tuỳ chọn — thiếu khoá = tắt, chuông trong ứng dụng vẫn chạy): endpoint do client gửi chỉ được là https tới dịch vụ push của
  trình duyệt (allowlist — chống SSRF); cùng trình duyệt đổi tài khoản thì subscription chuyển sang tài khoản mới; 404/410 hoặc 5 lần lỗi → xoá.
- **Trang con cháu** `/elder-care` ("Ông bà hôm nay thế nào"): thuốc, liều kế tiếp/quá giờ, nước, bước chân, lần mở cuối, gọi nhanh (`contact_phone`).
- Bổ sung hệ quả: (−) ông bà tắt chia sẻ thì con cháu cũng không thêm/sửa thuốc hộ được (cùng cổng `sameFamily`); (−) mặc định chia sẻ = bật trước khi ông bà trả lời
  (giữ hành vi cũ) — nội dung đồng ý cần được rà soát pháp lý (dữ liệu sức khỏe nhạy cảm, NĐ 13/2023).

## Giai đoạn 3A — "Kể chuyện": ghi âm gắn vào kỷ niệm (đã code, 2026-09-22)
- **Ghi âm trong trình duyệt** (`MediaRecorder`; webm/opus trên Chrome/Android/Firefox, mp4/aac trên Safari/iPhone, ogg), tối đa **10 phút**, tối đa 15 MB. Luôn **lưu file ghi âm** — đó là thứ quý giá.
- **Văn bản đi kèm là best-effort:** nhận dạng giọng nói `vi-VN` bằng Web Speech API ngay trên trình duyệt (không thêm nhà cung cấp trả phí, không gửi âm thanh về máy chủ của mình), **luôn cho sửa tay**; ông bà hoặc con cháu đều sửa được (ông bà khác thì không). STT phía máy chủ để sau.
- **Máy chủ:** bảng `memory_audio`; `POST/PATCH/DELETE /v1/families/:fid/memories/:mid/audio`; presigned nhận đuôi `.webm/.m4a/.ogg` và **Content-Type phải khớp đuôi** (ảnh↔image/*, ghi âm↔audio/*; video/text bị 415); `audio_url` chỉ được nằm trên máy chủ này (`/static/…`); dung lượng tính vào hạn mức gia đình bằng cùng một câu UPDATE atomic như ảnh; xoá ghi âm/kỷ niệm giải phóng dung lượng và dọn file.
- **Web:** `/story` (ông bà: bấm kể → dừng → lưu; tự tạo kỷ niệm "Câu chuyện của [tên] ngày …"), `MemoryAudioSection` trong chi tiết kỷ niệm, `Permissions-Policy: microphone=(self)` **chỉ cho web người dùng** (web admin giữ `microphone=()`).
- **Giới hạn đã biết:** file ghi âm phục vụ qua `/static` với tên UUID khó đoán (cùng mức riêng tư với ảnh); Safari/iPhone cũ có thể không phát được file webm do Chrome ghi (iPhone ghi bằng m4a nên nghe tốt); Web Speech có thể không có/không ổn định trên một số trình duyệt → luôn có ô gõ tay.

## Giai đoạn 3B — Trợ lý hỏi–đáp cho ông bà, KHÔNG dùng LLM (đã code, 2026-09-22)
- **Quy trình cố định, kiểm chứng được** (`server/src/services/assistant/`): (1) **lớp an toàn** `safety.ts` luôn chạy trước — dấu hiệu nguy hiểm (đau ngực, khó thở, méo miệng/yếu liệt, ngất/co giật, chảy máu nhiều, ngã đập đầu…), quá liều/uống nhầm thuốc, tự làm hại → hướng dẫn **gọi 115** + nút gọi con cháu + báo con cháu (chỉ khi ông bà còn chia sẻ; không chép câu hỏi vào thông báo), **không bao giờ** đi vào FAQ; (2) câu hỏi về **dữ liệu của chính họ** (lịch/sự kiện, giờ uống thuốc kế tiếp, thuốc còn lại, nước, ngày Âm, gọi con cháu) đọc từ DB; (3) xin tư vấn **liều/uống chung/ngừng thuốc** → từ chối, chuyển bác sĩ/dược sĩ; (4) **FAQ sức khỏe** soạn sẵn nhưng **MẶC ĐỊNH TẮT** (`ASSISTANT_HEALTH_FAQ=1` mới bật) cho tới khi có bác sĩ/dược sĩ duyệt, luôn kèm "chỉ để tham khảo, không thay bác sĩ"; (5) không hiểu → đề nghị nhắn con cháu — **chỉ gửi khi ông bà bấm đồng ý** (`POST /assistant/forward`).
- **Vì sao không LLM:** trả lời sai về sức khỏe người cao tuổi có hậu quả thật; luật cố định thì kiểm thử được từng câu. Có thể thêm LLM sau như một nguồn trả lời cho mục (4) nhưng vẫn đứng sau lớp an toàn.
- **Kiểm thử an toàn** (`tests/assistantSafety.test.ts`): bảng 59 câu nguy hiểm (có dấu/không dấu/nói thường) **phải** bị bắt và 45 câu bình thường **không** được báo nhầm — bảng này đã bắt được 3 lỗi của luật ban đầu (bỏ sót "miệng bà bị méo", "mặt bị lệch"; báo nhầm "ngắt máy"). Khi bác sĩ rà soát, thêm ca vào bảng TRƯỚC rồi mới sửa luật.
- **Riêng tư:** bảng `assistant_queries` chỉ lưu nội dung câu hỏi khi trợ lý không hiểu/chuyển bác sĩ (để mở rộng FAQ); câu về dữ liệu cá nhân và nguy hiểm chỉ lưu tên ý định; tự xoá sau 90 ngày (cron 03:45).
- **Giọng nói:** hỏi bằng Web Speech (`vi-VN`) hoặc chạm câu hỏi mẫu/gõ; trả lời bằng chữ to và đọc bằng `speechSynthesis` (hoặc `audio_url` nếu bật `TTS_PROVIDER=http` — Supertonic; lỗi TTS không làm hỏng câu trả lời). Chỉ dùng số 115 (cấp cứu) — không ghi số đường dây nóng chưa kiểm chứng.
