# Kế hoạch: lưu trữ ảnh / ghi âm / video trên Cloudflare (R2 + Stream)

> **Trạng thái: PROPOSED — CHƯA TRIỂN KHAI.** Không có dòng code, biến môi trường, tài khoản Cloudflare hay dữ liệu production nào bị đổi bởi tài liệu này. Mọi bước dưới đây chỉ bắt đầu khi chủ dự án chốt các quyết định ở mục 9 và cho phép từng giai đoạn.
> Ngày lập: 2026-10-08 · Liên quan: [ADR-0017](../decisions/ADR-0017-luu-tru-media-cloudflare-r2.md) (Proposed), [TASK-056](../../tasks/backlog/TASK-056.md), [TASK-057](../../tasks/backlog/TASK-057.md), review F-019 / F-020 / F-028.

---

## 1. Hiện trạng (đã đọc code và cấu hình, 2026-10-08)

| Hạng mục | Thực tế |
|---|---|
| Nơi lưu file | Thư mục `uploads/` của container API, là Docker volume `uploads_data` trên **cùng VPS** với MySQL |
| Tải lên | `POST /v1/upload/presigned` (tạo dòng `upload_tokens`, hạn 15 phút) → client `PUT /v1/upload/:file` **vào chính API** → API ghi ra đĩa (`server/src/routes/upload.ts`) |
| Phục vụ | `express.static` tại `/static/<uuid>.<đuôi>` (không xác thực, cache 1 ngày) qua Cloudflare Tunnel |
| Loại file nhận | Ảnh `.jpg/.jpeg/.png/.webp`; ghi âm "Kể chuyện" `.webm/.m4a/.ogg` (≤ 10 phút); mọi file ≤ 15 MB. **Không có video, không nhận mp3 khi tải lên** |
| File do server sinh | Giọng đọc TTS `voice-*.wav`, `med-voice-*` (ghi cùng thư mục; có cron dọn `voice-*`) |
| URL trong DB | Lưu **nguyên URL tuyệt đối** `https://api.goldenmemories.vn/static/<file>` ở: `photos.original_url/thumbnail_url`, `memories.cover_photo_url`, `memory_audio.audio_url`, `users.avatar_url`, `persons.avatar_url`, `medications.photo_url`, `greetings.photo_url`, `upload_tokens.public_url`, `voice_reminders.audio_url` (VARCHAR 500) |
| Dung lượng | Hạn mức gói tính theo `file_size_bytes` **do client khai** (F-019); hiện dùng ~7,1 MB, ổ còn > 60 GB |
| Sao lưu | `backup.sh` nén `uploads_data` cùng DB, giữ 14 ngày, **chỉ trên VPS** (F-028); có sẵn tuỳ chọn `RCLONE_REMOTE` nhưng chưa bật |
| `STORAGE_PROVIDER=r2` | Có trong tài liệu và `.env` mẫu nhưng **không có code nào đọc** — cần viết, không chỉ đổi cấu hình |

Điểm đau mà kế hoạch này nhắm tới: **mất VPS = mất ảnh gia đình** (F-028); hạn mức dung lượng tin client (F-019); URL công khai không thu hồi được (F-020); ổ đĩa và băng thông VPS gánh cả việc phục vụ ảnh; không có video.

---

## 2. Các dịch vụ Cloudflare liên quan

| Dịch vụ | Dùng để | Ghi chú |
|---|---|---|
| **R2** (object storage, tương thích S3) | Ảnh, ghi âm, avatar, ảnh thuốc | **Không tính phí băng thông ra (egress)**. Giá niêm yết (cần kiểm lại trước khi quyết): lưu ~0,015 USD/GB-tháng sau 10 GB miễn phí; thao tác ghi (Class A) ~4,5 USD/triệu, đọc (Class B) ~0,36 USD/triệu, có hạn mức miễn phí hằng tháng |
| **Cloudflare Stream** | Video (nếu làm) | Tự chuyển mã nhiều độ phân giải + phát HLS. Giá niêm yết (cần kiểm lại): ~5 USD/1.000 phút lưu, ~1 USD/1.000 phút phát |
| Cloudflare Images | (không đề xuất) | Dự án đã nén 2 cỡ ở client; không cần thêm dịch vụ biến đổi ảnh |
| Tunnel + proxy (đang dùng) | Vào VPS | Giữ nguyên cho API/web |

Ước tính chi phí R2 (chỉ minh hoạ, theo giá niêm yết): 50 gia đình × 2 GB = 100 GB → ≈ 1,4 USD/tháng; 500 GB → ≈ 7,4 USD/tháng; băng thông phát ảnh = 0.

---

## 3. Phạm vi (đề xuất)

| Loại | Chuyển lên R2? | Lý do |
|---|:-:|---|
| Ảnh kỷ niệm (full + thumbnail), ảnh bìa | ✅ | Dữ liệu quý nhất, cần sao lưu bền |
| Ghi âm "Kể chuyện" | ✅ | Như trên |
| Avatar người dùng / nút cây dòng họ, ảnh thuốc, ảnh lời chúc | ✅ | Cùng cơ chế tải lên |
| Giọng đọc TTS tự sinh (`voice-*`, `med-voice-*`) | ❌ giữ local | Sinh lại được, tự dọn, ngắn hạn; chuyển lên R2 chỉ thêm độ trễ và chi phí thao tác |
| Ảnh đơn thuốc quét AI | ❌ giữ local tạm | Đã xoá ngay sau khi phân tích (F-017/18) |
| Video | Tách giai đoạn riêng (mục 7) | Cần quyết định sản phẩm + chuyển mã |

---

## 4. Thiết kế đích

### 4.1 Tầng lưu trữ trừu tượng
`server/src/services/storage.ts` với hai bộ điều khiển chọn bằng `STORAGE_PROVIDER`:
- `local` (hiện tại, giữ nguyên làm đường lui và cho dev/test);
- `r2` (S3 API: `PutObject` ký sẵn, `HeadObject`, `DeleteObject`, `CopyObject`, `ListObjectsV2`).
Mọi nơi đang gọi `fs` trên `uploads/` đi qua tầng này: `routes/upload.ts`, `memory.ts` (xoá ảnh/ghi âm, quota), `health.ts` (xoá ảnh thuốc), `utils/uploadedFile.ts` (đọc ảnh cho quét AI), `routes/auth.ts` (xoá tài khoản), `scripts/purgeFamilyTree.ts`, `index.ts` (`/static` + cron dọn). Mã TTS giữ local.

### 4.2 Luồng tải lên — hai phương án
| | A. **URL ký sẵn tải thẳng lên R2** (đề xuất) | B. API làm cầu nối (stream lên R2) |
|---|---|---|
| Luồng | `POST /presigned` trả URL PUT ký của R2; client PUT thẳng R2; client báo xong → server `HeadObject` | Giữ `PUT /v1/upload/:file`, API đọc body và `PutObject` sang R2 |
| Ưu | VPS không gánh băng thông; mở đường cho file lớn/video | Đổi ít code nhất; giữ nguyên xác thực/kiểm tra Content-Type hiện có |
| Nhược | Cần cấu hình CORS bucket; kiểm tra loại/kích thước phải ký vào URL và kiểm lại bằng `HeadObject` | Vẫn đi qua VPS; API là nút cổ chai khi tải lên nhiều |
| Hạn mức (F-019) | ✅ Kích thước thật lấy từ `HeadObject` | ✅ Đếm byte thực nhận |

Áp dụng cho A: ký cả `Content-Type` và `Content-Length` (không cho PUT sai kích thước), tên khoá `<uuid>.<đuôi>` như cũ, `upload_tokens` giữ làm sổ cấp phép; **sau khi tải xong** client gọi endpoint xác nhận (hoặc server kiểm khi gắn ảnh vào kỷ niệm): `HeadObject` → đối chiếu kích thước/loại → ghi `file_size_bytes` thật vào hạn mức.

### 4.3 Luồng đọc — hai mức
1. **Giai đoạn đầu (ngang hiện trạng):** bucket công khai qua tên miền riêng `media.goldenmemories.vn` (R2 custom domain, có CDN cache của Cloudflare). URL vẫn là "capability" khó đoán (UUID) như `/static` hôm nay.
2. **Giai đoạn sau (khép F-020):** bucket **riêng tư**; truy cập qua Cloudflare Worker kiểm token ký hạn ngắn do API cấp (kiểm tra người xem còn thuộc gia đình), hoặc URL GET ký sẵn 5–15 phút. Ảnh vẫn cache được ở trình duyệt.

CSP hiện đã cho `img-src https:`, `media-src https:`, `connect-src https:` nên **không cần đổi** `web/security-headers.conf` cho tên miền media.

### 4.4 Dữ liệu và tương thích ngược
- Giữ cột URL nguyên dạng (VARCHAR 500). Thêm hàm `publicUrl(fileName)`; `public_url` mới trỏ `https://media.goldenmemories.vn/<file>`.
- **Đọc kép:** route `GET /static/:file` giữ lại — còn file local thì phục vụ, không thì `302` sang R2. URL cũ trong DB, thông báo và cache trình duyệt vẫn chạy ⇒ không cần cắt dịch vụ.
- Di chuyển dữ liệu cũ: script `scripts/migrateMediaToR2.ts` (mặc định chạy khô): liệt kê file local → `PutObject` (idempotent, kiểm `ETag`/kích thước) → ghi báo cáo. Khi đã đối chiếu đủ mới có bước **viết lại URL** (một giao dịch, có sao lưu, đúng mẫu script `purgeFamilyTree`). Không xoá file local cho tới giai đoạn cuối.

### 4.5 Bảo mật & vận hành
- Token R2 **giới hạn theo bucket, quyền Object Read & Write**, chỉ lưu ở `.env` VPS và `info/credentials.md`; không commit, không in ra log.
- Bật **Object Versioning/Lifecycle** (hoặc sao chép định kỳ sang bucket thứ hai/nhà cung cấp khác bằng `rclone`) để chống xoá nhầm; kết hợp quyết định thùng rác kỷ niệm (TASK-053 D3).
- Bổ sung số liệu: số byte/đối tượng theo gia đình, lỗi tải lên, độ trễ — đưa vào báo cáo `outcome2`.
- Trần chi phí: đặt cảnh báo billing trên Cloudflare; hạn mức theo gói vẫn do `storage_limit_bytes` kiểm.

---

## 5. Giai đoạn triển khai (mỗi giai đoạn cần chủ dự án cho phép riêng)

| GĐ | Nội dung | Rủi ro | Ước lượng |
|---|---|---|---|
| **0 — Chuẩn bị (không đụng mã)** | Chủ dự án tạo bucket `goldenmemories-media` + token bucket; gắn `media.goldenmemories.vn`; cấu hình CORS (`PUT` từ `https://goldenmemories.vn`). Có thể làm sớm **chỉ phần sao lưu**: dùng R2 làm `RCLONE_REMOTE` cho `backup.sh` ⇒ có ngay bản sao ngoài VPS (đóng F-028) mà chưa đổi luồng ảnh | Thấp | 0,5 ngày |
| **1 — Tầng lưu trữ + test** | `storage.ts` (local + r2), gom mọi chỗ dùng `fs`, test với S3 giả (và MinIO/R2 thật ở môi trường tạm); thêm phụ thuộc `@aws-sdk/client-s3` + `s3-request-presigner` (**cần chủ dự án đồng ý thêm dependency**) | Vừa | 2–3 ngày |
| **2 — Ghi kép / bật R2 cho file MỚI** | `STORAGE_PROVIDER=r2` chỉ áp cho upload mới; `/static` đọc kép; xác minh trên bản sao MySQL + trình duyệt (tải ảnh, xem, xoá, hạn mức) | Vừa | 1–2 ngày |
| **3 — Di chuyển dữ liệu cũ** | Chạy `migrateMediaToR2` (chạy khô → thật), đối chiếu số lượng/kích thước/checksum, sao lưu DB, viết lại URL | Vừa–cao (động tới dữ liệu) | 1 ngày + theo dõi |
| **4 — Đóng đường cũ** | Sau ≥ 14 ngày ổn định: đọc riêng tư (mục 4.3 mức 2), bỏ ghi local, giữ `/static` chỉ để redirect, dọn volume sau khi có bản sao độc lập | Thấp | 1–2 ngày |

Tổng ước tính R2: **6–9 ngày công** (không tính chờ quyết định). Đường lui mọi giai đoạn: đặt `STORAGE_PROVIDER=local` và recreate `api`; file R2 giữ nguyên, file local chưa xoá cho tới GĐ 4.

---

## 6. Kiểm thử bắt buộc (khi triển khai)

1. Đơn vị: tầng `storage` với S3 giả (ghi, đọc, xoá, `HeadObject` sai kích thước, URL hết hạn).
2. MySQL 8 + MinIO tạm (127.0.0.1, xoá sau khi dùng) hoặc bucket thử R2 riêng: tải 1 ảnh + thumbnail, tạo kỷ niệm, xem, xoá kỷ niệm (file R2 bị xoá, quota trừ đúng), ghi âm 10 phút, avatar, ảnh thuốc.
3. Trình duyệt thật (Edge headless đã có rig CDP) ba vai trò: ông bà ghi âm, con cháu tải 20 ảnh, admin xoá.
4. Từ chối: đuôi lạ, `Content-Type` sai, kích thước vượt 15 MB, khai `file_size_bytes` gian, URL hết hạn, người khác dùng URL ký của mình.
5. Di chuyển: chạy khô trùng với chạy thật; chạy lại hai lần cho cùng kết quả; so sánh checksum mẫu 100%.
6. Tải: 60 ảnh liên tiếp, đo p95 so với đường local hiện nay.
7. Sau mỗi giai đoạn: cập nhật hai báo cáo `outcome2` (xem [rule](../../rules/ai-agent/outcome-reports.md)).

---

## 7. Video (tách riêng — chỉ khi chủ dự án muốn)

Hiện **chưa có video** ở bất kỳ tầng nào (không đuôi `.mp4/.mov`, không trình phát, không chuyển mã).

| Phương án | Mô tả | Ưu | Nhược |
|---|---|---|---|
| **V1. Cloudflare Stream** (đề xuất nếu làm video) | Client tải thẳng lên Stream bằng *direct creator upload* (tus); Stream chuyển mã, phát HLS; phát qua token ký; webhook báo "sẵn sàng" | Chạy trên mọi thiết bị, không phải tự chuyển mã, ổn định với iPhone (HEVC/MOV) | Tính phí theo **phút lưu + phút phát**, không theo GB ⇒ khác mô hình hạn mức dung lượng hiện nay; thêm bảng `memory_videos` |
| V2. R2 + phát MP4 trực tiếp | Lưu file người dùng tải lên, phát `<video>` | Rẻ, đơn giản | Không chuyển mã: iPhone/HEVC/WebM không phát đồng đều; file lớn tốn băng thông người xem; cần giới hạn cứng độ dài/dung lượng |
| V3. Không hỗ trợ video | Chỉ ảnh + ghi âm | Không rủi ro | Mất tính năng |

Nếu chọn V1: bảng `memory_videos(id, memory_id, stream_uid, duration_sec, size_bytes, status, created_by, created_at)`; giới hạn độ dài (ví dụ ≤ 3 phút) và số video/kỷ niệm; hạn mức theo **phút** gắn vào gói; thêm `frame-src`/`media-src` cho `https://*.cloudflarestream.com` vào CSP; cập nhật Chính sách quyền riêng tư (video gia đình lưu tại bên thứ ba); giao diện ghi hình đơn giản cho ông bà. Ước lượng thêm **4–6 ngày**.

---

## 8. Rủi ro chính

| Rủi ro | Giảm thiểu |
|---|---|
| Cấu hình CORS/ký URL sai làm mọi lần tải lên lỗi | Thử trên bucket thử + trình duyệt thật ở GĐ 2; đường lui `STORAGE_PROVIDER=local` |
| Di chuyển làm hỏng/mất URL | Đọc kép `/static`; chạy khô; sao lưu DB; không xoá file local trước GĐ 4 |
| Phụ thuộc nhà cung cấp, đổi giá | R2 dùng S3 API ⇒ chuyển sang nhà cung cấp khác chủ yếu đổi cấu hình; giữ bản sao `rclone` |
| Thêm dependency lớn (`@aws-sdk`) | Cần chủ dự án đồng ý; có thể thay bằng ký SigV4 tự viết (không khuyến nghị) |
| Chi phí vượt dự kiến | Cảnh báo billing, hạn mức theo gói, báo cáo dung lượng hằng tuần |
| Quyền riêng tư (ảnh gia đình ở bên thứ ba) | Ghi vào Chính sách quyền riêng tư trước khi bật; token tối thiểu quyền; mã hoá khi lưu mặc định của R2 |

---

## 9. Quyết định cần chủ dự án chốt (mặc định đề xuất in đậm)

| # | Câu hỏi | Lựa chọn |
|---|---|---|
| D1 | Có chuyển ảnh/ghi âm lên R2 không? | **Có, theo giai đoạn** · Không (giữ local + chỉ sao lưu ngoài VPS) |
| D2 | Làm riêng GĐ 0 "sao lưu ra R2 bằng rclone" ngay? | **Có (rẻ, đóng F-028 nhanh nhất)** · Không |
| D3 | Luồng tải lên | **A. URL ký tải thẳng R2** · B. API làm cầu nối |
| D4 | Truy cập ảnh | **Công khai qua `media.goldenmemories.vn` trước, riêng tư (Worker/URL ký) ở GĐ 4** · Riêng tư ngay từ đầu |
| D5 | Thêm dependency `@aws-sdk/client-s3` + presigner? | **Có** · Tự viết SigV4 |
| D6 | TTS và file tạm giữ local? | **Giữ local** · Chuyển luôn |
| D7 | Video | V1 Stream · V2 R2 trực tiếp · **V3 chưa làm (quyết định sau khi ảnh/ghi âm ổn định)** |
| D8 | Thời hạn giữ file sau khi xoá kỷ niệm (thùng rác) | Gắn với TASK-053 D3: **xoá thật như hiện nay**, bật Object Versioning 30 ngày làm lưới an toàn |
| D9 | Ngân sách Cloudflare/tháng và ai tạo tài khoản + token | cần chủ dự án cung cấp; tôi không tự tạo/chi tiền |

Khi có quyết định, chủ dự án nhắn rõ giai đoạn muốn bắt đầu (ví dụ "làm GĐ 0 và GĐ 1"); không giai đoạn nào tự chạy.
