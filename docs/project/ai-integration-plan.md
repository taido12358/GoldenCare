# Kế hoạch tích hợp AI sâu vào web (OpenRouter)

> **Cập nhật 2026-10-08 — đổi model cho rẻ (theo đề xuất của chủ dự án):** chat/vision/gợi ý ảnh/bản tin **`qwen/qwen3.7-flash`** (0,03/0,13 USD mỗi triệu token vào/ra, nhận ảnh; thay `google/gemini-2.5-flash-lite` 0,10/0,40 — model này **bị OpenRouter gỡ ngày 2026-10-20**); đọc to (TTS) **`google/gemini-3.8-flash-lite-tts`** (giọng `Kore`, trả PCM → code bọc WAV 24 kHz). Lưu ý: Qwen3.7 mặc định BẬT suy luận (với `max_tokens` 400 toàn bộ token bị suy luận ăn hết → nội dung rỗng) nên `chatCompletion` luôn gửi `reasoning: {enabled:false}`. Đã thử thật: lời chúc 5/5, gợi ý ảnh OK, quét đơn thuốc OK (rẻ hơn ~7 lần), bản tin tuần 20/20 sau khi siết lời nhắc + bộ kiểm tra; TTS nghe lại đúng ~92% từ (ngang bản 3.8 Flash thường). TTS **chưa được tính vào `ai_usage`/trần ngân sách**.

> **Cập nhật 2026-10-08 (quyết định chủ dự án):** tính năng **AI chép lời "Kể chuyện" (mục 2) đã bị GỠ** — phần ông bà thu âm lời kể giữ nguyên (nghe lại, chữ do trình duyệt nhận dạng, người dùng tự sửa), nhưng không còn nút/ tự động "Tạo văn bản bằng AI", không còn route `/audio/:aid/transcribe`, hàng đợi STT, cờ `AI_STT_ENABLED`; bản ghi âm không bao giờ gửi tới OpenRouter. Cột `transcript_source/status/model/error` giữ nguyên (nhãn cũ `ai` còn hiển thị nếu có). Các mục 2.x bên dưới chỉ còn giá trị lịch sử.


Ngày lập: 2026-10-06 · Trạng thái: **kế hoạch, chưa code** (trừ TTS đã làm — xem [ADR-0015](../decisions/ADR-0015-tich-hop-ai-openrouter.md))
Liên quan: `review/06_FINDINGS.md` (F-017, F-018, F-019, F-011), `docs/project/overview.md` (rule bất biến: ông bà không thấy thanh toán/dung lượng).

## 0. Hiện trạng đã xác minh (quyết định đến từ đây)

| Điều | Sự thật trong code / production |
|---|---|
| "Kể chuyện" | `memory_audio.transcript` **đã chạy end-to-end**: trình duyệt tự nhận dạng (Web Speech API, `VoiceRecorder.tsx`) rồi gửi kèm `POST …/audio`; có `PATCH …/audio/:aid` để sửa tay. Safari/Firefox/iOS gần như không có nhận dạng tiếng Việt → các máy này lưu âm thanh **không có chữ**. |
| Ảnh kỷ niệm | Tạo kỷ niệm (`CreateMemoryPage`) **trước**, thêm ảnh **sau** (`MemoryDetailPage`). Thumbnail do **client** tạo và upload cùng ảnh gốc. Server **không có** `sharp`/`ffmpeg`. |
| Lời chúc | `POST /v1/families/:fid/greetings` (`content` tự do, không có giới hạn độ dài rõ); `GET /greetings/templates` (mẫu cố định). Chưa có dữ liệu quan hệ/xưng hô (con–bà, cháu–ông…). |
| Sức khoẻ/cron | `users.share_health` + `health_consent_at` + `health_share_scope`; cron trong `index.ts` dùng `guarded(...)`; thông báo chăm sóc **chỉ gửi con cháu**. Web `NotificationType` + icon là danh sách cố định. |
| OpenRouter | Đã dùng cho quét đơn thuốc (`visionOcr.ts`, `OPENROUTER_VISION_MODEL`). TTS đã thêm (`ttsService.ts`). **Production chưa có `OPENROUTER_API_KEY`** (kiểm tra 2026-10-06). |
| STT của OpenRouter | `POST /api/v1/audio/transcriptions`; body JSON `input_audio: { data (base64), format }` hoặc multipart kiểu OpenAI (≤ 25 MB); trả `{ text, usage.cost }`. Whisper-class tính theo giây âm thanh, model mới tính theo token. **Chưa biết** định dạng nào được nhận (webm/ogg/m4a), tiếng Việt tốt đến đâu → cần spike (mục 2.1). |
| Hạn chế | DB chạy UTC còn app +07 (F-011) → tuần/ngày tính trong code, **không** dựa `NOW()`/`CURDATE()`. Quota dung lượng tin `file_size_bytes` của client (F-019). Quét đơn thuốc đang `fetch` URL tuỳ ý (F-017). |

## 1. Nền tảng chung — làm TRƯỚC mọi hạng mục (Pha A, ~3 ngày)

**1.1 Điều kiện chặn (phải xong trước khi bật bất kỳ tính năng AI cho người dùng thật):**
- Vá F-017 (`scan-image` chỉ đọc file local đã xác thực, không `fetch(url)`), F-018 (`validateUploadedUrl`), cân nhắc D5 (xoá ảnh đơn thuốc sau parse).
- Đặt `OPENROUTER_API_KEY` trên VPS + **hạn mức chi tiêu cứng** trên bảng điều khiển OpenRouter.
- Cập nhật Chính sách quyền riêng tư (mục 7).

**1.2 Client dùng chung** `server/src/services/ai/openrouter.ts`: một hàm gọi chung (timeout, thử lại tối đa 1 lần cho 429/5xx, che khoá, chặn kích thước phản hồi, ghi usage), các hàm mỏng `chat()`, `vision()`, `transcribe()`, `speech()`. `visionOcr.ts` và `ttsService.ts` chuyển sang dùng dần (không bắt buộc ngay).

**1.3 Cờ tính năng** (env, mặc định **tắt**): `AI_ENABLED` (công tắc tổng), `AI_STT_ENABLED`, `AI_PHOTO_SUGGEST_ENABLED`, `AI_GREETING_DRAFT_ENABLED`, `AI_DIGEST_ENABLED`. Expose qua `GET /auth/config` (như `payments_enabled`) để web ẩn/hiện nút. Model chọn bằng env: `OPENROUTER_STT_MODEL`, `OPENROUTER_VISION_MODEL`, `OPENROUTER_CHAT_MODEL`.

**1.4 Hạn mức & theo dõi chi phí** — migration `040_ai_usage.sql`: bảng `ai_usage(id, family_id, user_id, feature, model, status, units, cost_usd, created_at)`. Hàm `assertAiBudget(familyId, feature)` kiểm trước khi gọi (giới hạn/ngày/gia đình theo tính năng, đọc từ env), trả 429 thân thiện. Cron dọn bản ghi > 90 ngày. Ghi `cost` từ `usage.cost` khi nhà cung cấp trả.

**1.5 Đồng ý (consent)** — migration `041_ai_consent.sql`: `families.ai_enabled TINYINT DEFAULT 0` (admin gia đình bật, kèm giải thích bên thứ ba xử lý). Mọi tính năng AI yêu cầu `families.ai_enabled=1` **và** cờ env bật. Trang Cài đặt có mục "Tính năng AI" (chỉ admin; **ẩn với ông bà**).

**1.6 Quy tắc an toàn nội dung (áp cho mọi prompt):**
- Văn bản từ người dùng/ảnh/giọng nói luôn được coi là **dữ liệu**, nằm trong khối được đánh dấu, không bao giờ là chỉ thị; đầu ra chỉ hiển thị dạng văn bản (React tự thoát HTML), **không** đưa vào công cụ/SQL/URL.
- Giới hạn độ dài đầu vào/đầu ra, kiểm tra lược đồ JSON đầu ra, loại bỏ nếu sai.
- Không tư vấn y khoa, không chẩn đoán, không suy đoán danh tính/quan hệ/bệnh tật/tôn giáo từ ảnh hoặc giọng.
- Mọi đầu ra AI hiển thị kèm nhãn "do AI tạo — hãy kiểm tra lại" và **không tự lưu/tự gửi**.

**1.7 Test nền tảng:** giả lập `fetch` như `tests/tts.test.ts` (không gọi mạng thật): thiếu khoá, cờ tắt, vượt hạn mức, timeout, phản hồi sai kiểu/quá lớn → luôn có đường dự phòng không AI.

## 2. Hạng mục 1 — Chuyển giọng nói thành chữ cho "Kể chuyện" (Pha B1, ~4 ngày)

**Mục tiêu:** mọi bản ghi âm (kể cả từ Safari/iOS/Firefox) có văn bản tìm kiếm được; chữ chính xác hơn nhận dạng trình duyệt. Ông bà không phải làm gì thêm.

**2.1 Spike trước (0,5 ngày, cần khoá thật):** thử `POST /api/v1/audio/transcriptions` với 3 mẫu thật (webm/opus từ Chrome, m4a từ Safari, ogg) bằng 2–3 model; ghi lại: định dạng được nhận, độ chính xác tiếng Việt (nhất là giọng địa phương), thời gian xử lý, chi phí/phút. **Kết quả spike quyết định model mặc định và có cần chuyển định dạng hay không** (server không có ffmpeg — nếu định dạng không được nhận thì hoặc đổi MIME ghi âm phía client, hoặc dừng ở định dạng được nhận).

**2.2 Dữ liệu** (migration `042_memory_audio_transcript_meta.sql`): `memory_audio.transcript_source ENUM('none','browser','ai','manual') DEFAULT 'none'`, `transcript_status ENUM('none','pending','done','failed') DEFAULT 'none'`, `transcript_model VARCHAR(80) NULL`, `transcript_error VARCHAR(200) NULL`. Backfill: dòng có `transcript` → `source='browser'`.

**2.3 API:**
- `POST /families/:fid/memories/:mid/audio/:aid/transcribe` → `202 {status:'pending'}`; yêu cầu quyền như PATCH hiện có (người ghi âm hoặc con cháu; ông bà chỉ với bản của chính mình), `families.ai_enabled`, hạn mức. Đã `done` và không `force` → `409`.
- Tự gọi sau `POST …/audio` khi `transcript` trống/quá ngắn (< 20 ký tự trên ≥ 20 giây) và `AI_STT_ENABLED`.
- Xử lý nền trong tiến trình (hàng đợi đơn giản, **đồng thời 1–2**, giữ trong bộ nhớ + trạng thái bền trong DB). Khởi động lại: các dòng `pending` quá 10 phút → `failed` (người dùng bấm thử lại). Thử lại tối đa 1 lần với 429/5xx.
- Đọc file **từ đĩa local** (kiểm tra tên file nằm trong `uploads/`, không `fetch` URL) → base64 → OpenRouter. Giới hạn: thời lượng ≤ `MAX_AUDIO_SECONDS` (10 phút), kích thước ≤ 15 MB (đã có), ≤ 25 MB của provider.
- **Quy tắc ghi đè:** chữ `manual` không bao giờ bị ghi đè; chữ `browser` chỉ được thay khi người dùng chủ động yêu cầu "tạo lại bằng AI"; AI chỉ điền khi trống. Luôn cho sửa tay (đã có), sửa tay → `source='manual'`.
- Kết quả không chứa nội dung độc hại nào được thực thi: chỉ lưu `TEXT` ≤ 20 000 ký tự (đã có `MAX_TRANSCRIPT_CHARS`).

**2.4 Tìm kiếm:** mở rộng `GET /families/:fid/memories/search` (và tìm kiếm timeline) khớp thêm `EXISTS (SELECT 1 FROM memory_audio a WHERE a.memory_id=m.id AND a.transcript LIKE ?)`. Chỉ trong phạm vi kỷ niệm người dùng được xem (không lộ chữ của kỷ niệm riêng tư/khác gia đình). Quy mô hiện tại (12 gia đình) → `LIKE` đủ; ghi chú chuyển FULLTEXT (ngram) nếu chậm.

**2.5 Web:** `MemoryAudioSection`: nút "Tạo văn bản bằng AI" khi chưa có chữ; nhãn trạng thái (đang xử lý / lỗi + thử lại) và nguồn ("Máy nhận dạng — có thể sai"); thăm dò trạng thái mỗi 4 giây khi `pending` (tối đa 5 phút). `VoiceRecorder`: nếu trình duyệt không hỗ trợ nhận dạng và AI bật → ghi chú "Văn bản sẽ được tạo sau khi lưu".

**2.6 Test:** mock `fetch`; trạng thái chuyển `pending→done/failed`; không ghi đè `manual`; quyền (ông bà không chạy cho bản của người khác); khôi phục `pending` cũ; tìm kiếm bằng transcript đúng phạm vi.
**Tiêu chí xong:** 5 bản ghi mẫu thật (3 thiết bị) ra chữ dùng được; tìm "giỗ ông" trả đúng kỷ niệm; chi phí/phút đã ghi nhận; tắt cờ → hệ thống như cũ.

## 3. Hạng mục 2 — Gợi ý tiêu đề/mô tả cho ảnh kỷ niệm (Pha B2, ~3 ngày)

**3.1 Luồng:** vì ảnh được thêm *sau* khi tạo kỷ niệm, nút "✨ Gợi ý từ ảnh" đặt ở `MemoryDetailPage` (khu sửa tiêu đề/mô tả, hiện khi đã có ≥ 1 ảnh) và ở bước thêm ảnh sau khi tạo. (Tuỳ chọn về sau: cho chọn ảnh trước khi nhập tiêu đề ở `CreateMemoryPage`.)
**3.2 API:** `POST /families/:fid/memories/:mid/ai/suggest` → `{ title, description }` (+ `alt_text` nếu cần). Server lấy tối đa **3 thumbnail** của chính kỷ niệm (theo `memory_id` + `family_id`, đọc local) — thumbnail nhỏ hơn nên rẻ hơn và gửi ít dữ liệu hơn ảnh gốc. Không nhận `image_url` từ client.
**3.3 Prompt/đầu ra:** model vision (`OPENROUTER_VISION_MODEL`; mặc định hiện tại cần kiểm tra còn tồn tại trên OpenRouter), trả JSON `{title (≤ 80), description (≤ 400)}` bằng tiếng Việt, giọng trung tính ấm áp; **không** đoán tên người, tuổi, quan hệ, sức khoẻ, tôn giáo; không suy diễn ngày/địa điểm nếu không thấy rõ; kiểm tra lược đồ rồi mới trả. Có ngữ cảnh tuỳ chọn người dùng đã nhập (tiêu đề hiện có) để cải thiện.
**3.4 UI:** thẻ xem trước "Gợi ý của AI" với nút **Dùng gợi ý / Chỉ lấy tiêu đề / Bỏ qua**; chưa bấm thì không đổi dữ liệu; nhãn "do AI tạo".
**3.5 Chi phí/quyền riêng tư:** cache gợi ý theo `hash(photo ids)` 24 giờ; hạn mức (vd 20 lượt/ngày/gia đình); chỉ chạy khi người dùng bấm (không chạy hàng loạt); ghi rõ trong chính sách rằng ảnh được gửi tới nhà cung cấp.
**3.6 Test:** mock `fetch`; JSON sai lược đồ → lỗi mềm; không truy cập ảnh của kỷ niệm khác (IDOR A-vs-B); hạn mức; cờ tắt ẩn nút.

## 4. Hạng mục 3 — Soạn nháp lời chúc (Pha B3, ~2 ngày)

**4.1 API:** `POST /families/:fid/greetings/draft` `{ receiver_id, occasion, event_id?, tone, address? }` → `{ drafts: string[3] }`. `occasion` ∈ giỗ, sinh nhật, Tết, ngày lễ, hỏi thăm…; `tone` ∈ trang trọng / ấm áp / vui.
**4.2 Dữ liệu gửi đi (tối thiểu):** tên hiển thị người nhận, dịp, tiêu đề sự kiện **công khai** (không sự kiện riêng tư), xưng hô do người dùng chọn (`address`: "con/cháu → ông/bà/bố/mẹ…"; chưa có dữ liệu quan hệ nên **UI hỏi** và nhớ lựa chọn trong trình duyệt). **Không** gửi sức khoẻ, thuốc, vị trí, tuổi chính xác.
**4.3 Prompt/đầu ra:** 3 phương án ≤ 300 ký tự mỗi cái (vừa với `greetings.content`/thông báo), đúng văn hoá xưng hô Việt, không hứa hẹn/không nội dung y tế; kiểm tra lược đồ.
**4.4 Web:** `SendGreetingPage`: nút "✨ Soạn giúp" cạnh ô nội dung → 3 lựa chọn; chọn thì chèn vào ô để **chỉnh sửa** rồi người dùng tự bấm Gửi. Luôn còn mẫu cố định (`greeting_templates`) làm dự phòng.
**4.5 Hạn mức:** 10 lượt/giờ/người; cache theo `(dịp, tone, address, tên)` ngắn hạn. **Test:** mock; không đưa sự kiện riêng tư vào prompt; độ dài; cờ tắt.

## 5. Hạng mục 4 — Bản tin tuần cho con cháu (Pha C, ~5 ngày)

**5.1 Nguyên tắc:** số liệu do **code** tính; AI chỉ diễn đạt. Luôn có **bản dự phòng không AI** (mẫu câu cố định) → tắt AI vẫn có bản tin. Chỉ dữ liệu **tổng hợp**; chỉ cho người đã đồng ý.
**5.2 Điều kiện gửi cho từng ông bà:** `users.share_health=1` **và** `health_consent_at` không rỗng **và** gia đình bật AI (nếu dùng AI diễn đạt). Người nhận: thành viên con cháu (không phải ông bà) đã bật `users.digest_opt_in` (migration `043_weekly_digest.sql`, mặc định **tắt** — chủ động bật trong Cài đặt).
**5.3 Số liệu (mỗi ông/bà, tuần Thứ Hai–Chủ Nhật theo giờ VN, tính trong code — không dùng `NOW()`/`CURDATE()` vì F-011):** tỷ lệ uống thuốc (đã uống/tổng, số liều bỏ lỡ, ngày bỏ lỡ nhiều nhất), số lần báo trạng thái theo loại (khoẻ/mệt/gọi cho tôi) + lần báo gần nhất, số ngày có hoạt động, số kỷ niệm/lời chúc mới, sự kiện công khai sắp tới (tuần sau). **Không** gửi tên thuốc, nội dung ghi chú, nội dung kỷ niệm.
**5.4 Bảo vệ chống "AI nói sai số":** prompt đưa số liệu dạng JSON, yêu cầu 100–160 từ; sau khi sinh, **trích mọi con số trong văn bản và kiểm tra thuộc tập số liệu đã cho** — sai thì bỏ, dùng bản dự phòng. Không chẩn đoán, không khuyên dùng/ngừng thuốc, nếu có `call_me` hoặc bỏ lỡ nhiều thì chỉ nói "nên gọi hỏi thăm".
**5.5 Lưu & gửi:** bảng `weekly_digests(id, family_id, elder_id, week_start, stats JSON, text, source ENUM('ai','template'), model, created_at, UNIQUE(family_id, elder_id, week_start))` (idempotent). Cron Chủ Nhật 19:00 VN trong `index.ts` theo mẫu `guarded('digest', …)`; tạo thông báo trong app (`type='weekly_digest'` — **thêm vào `NotificationType` ở server và web + icon/điều hướng**) và, tuỳ chọn sau, email qua Brevo. Ông bà **không bao giờ** nhận.
**5.6 Web:** thẻ "Bản tin tuần" ở `GrandchildHomePage` + trang lịch sử `/digest`; Cài đặt có công tắc "Nhận bản tin tuần". Hiển thị số liệu bằng thẻ do code render (không phụ thuộc đoạn văn AI).
**5.7 Test:** hàm tính số liệu (mốc tuần, múi giờ), tỷ lệ, xử lý tuần không có dữ liệu; kiểm tra "số trong văn bản ⊆ số liệu"; không gửi khi thiếu consent/opt-in; idempotent (chạy cron 2 lần không nhân đôi); ông bà không nhận.
**Phụ thuộc:** nên sửa F-008/F-011 trước (ngày/giờ), hoàn tất kiểm thử tích hợp MySQL thật.

## 6. Hạng mục 5 — Trợ lý hỏi–đáp dùng LLM: **chưa làm**

Giữ nguyên chuỗi hiện tại (an toàn → dữ liệu của chính họ → FAQ → chuyển con cháu). Nếu mở lại sau: (a) LLM chỉ ở **cuối chuỗi** (trò chuyện/FAQ có nguồn từ tài liệu nội bộ), không bao giờ tư vấn y khoa, không bao giờ nhìn thấy dữ liệu sức khoẻ; (b) lớp phát hiện nguy hiểm bằng quy tắc luôn chạy trước và không thể bị LLM ghi đè; (c) bộ đánh giá ≥ 200 câu tiếng Việt (mở rộng `assistantSafety.test.ts`) + red-team prompt injection; (d) cổng quyết định: sau ≥ 4 tuần hạng mục 1–4 chạy ổn và đã có số liệu chi phí.

## 7. Quyền riêng tư & vận hành

| Tính năng | Dữ liệu gửi ra ngoài | Điều kiện |
|---|---|---|
| STT | **File ghi âm** (giọng ông bà) | `families.ai_enabled`; ghi rõ trong chính sách; không tự chạy cho bản ghi đã có chữ tay |
| Gợi ý ảnh | ≤ 3 thumbnail của kỷ niệm | chỉ khi người dùng bấm |
| Soạn lời chúc | tên người nhận, dịp, tiêu đề sự kiện công khai | không gửi sức khoẻ |
| Bản tin tuần | số liệu tổng hợp (không tên thuốc/nội dung) | ông bà `share_health` + consent; người nhận opt-in |
| TTS (đã có) | lời nhắc sự kiện công khai, **tên thuốc + liều** | xem ADR-0015 |

- Chính sách quyền riêng tư (`PrivacyPolicyPage`, `PublicPrivacyPage`) cập nhật: liệt kê dữ liệu, nhà cung cấp (OpenRouter và nhà cung cấp model), mục đích, quyền tắt.
- Không ghi nội dung nhạy cảm/khoá vào log; `ai_usage` chỉ lưu đếm/chi phí, không lưu nội dung. Chọn nhà cung cấp có chính sách **không huấn luyện trên dữ liệu** (`provider: { zdr: true }` / lọc model) nếu OpenRouter hỗ trợ cho model đã chọn.
- Giám sát: cảnh báo khi chi phí ngày vượt ngưỡng; công tắc `AI_ENABLED=0` tắt toàn bộ ngay (đổi `.env` + `up -d --force-recreate --no-deps api`).

## 8. Thứ tự, ước lượng, rủi ro

| Pha | Nội dung | Ước lượng (1 dev) | Chặn bởi |
|---|---|---|---|
| 0 | F-017/F-018 vá, đặt khoá + hạn mức chi tiêu, chính sách quyền riêng tư | 1–1,5 ngày | quyết định D-AI-1 |
| A | Nền tảng 1.2–1.5, 1.7 | ~3 ngày | Pha 0 |
| B1 | STT (kèm spike) | ~4 ngày | A, spike có khoá thật |
| B2 | Gợi ý ảnh | ~3 ngày | A |
| B3 | Soạn lời chúc | ~2 ngày | A |
| C | Bản tin tuần | ~5 ngày | A, F-008/F-011, harness MySQL |
| — | Trợ lý LLM | không làm | cổng ở mục 6 |

Tổng ≈ **18–21 ngày công** cho 1 dev (B1/B2/B3 chạy song song được nếu có nhiều người; không trùng file chính: B1 `memory.ts`+`MemoryAudioSection`, B2 `memory.ts`+`MemoryDetailPage`, B3 `greeting.ts`+`SendGreetingPage`).

| Rủi ro | Giảm thiểu |
|---|---|
| Chi phí vượt kiểm soát | `ai_usage` + hạn mức cứng/ngày/gia đình + hạn mức chi tiêu ở OpenRouter + công tắc tổng |
| AI "bịa" (nhất là bản tin số liệu) | số liệu do code, kiểm tra số ⊆ tập cho trước, luôn có bản mẫu dự phòng |
| Lộ dữ liệu gia đình/sức khoẻ | gửi tối thiểu/tổng hợp, consent hai lớp, chỉ thumbnail, đọc file local (không URL) |
| Tiếng Việt/giọng địa phương kém | spike trước; luôn cho sửa tay; không ghi đè chữ tay |
| Prompt injection (qua chữ trong ảnh, lời kể) | coi đầu vào là dữ liệu; đầu ra chỉ là văn bản hiển thị; không công cụ/SQL/URL từ đầu ra |
| OpenRouter lỗi/hết hạn mức | mọi tính năng có đường dự phòng không AI; lỗi mềm, không chặn luồng chính |
| Định dạng âm thanh không được nhận (không có ffmpeg) | spike; chỉnh MIME ghi âm phía client nếu cần |

## 9. Quyết định (cập nhật 2026-10-06)

**Đã chốt bởi chủ dự án:**
- **Ngân sách: 10 USD/tháng** → trần cứng trong code `AI_MONTHLY_BUDGET_USD` (mặc định 10), cộng dồn `ai_usage.cost_usd` theo tháng, chạm trần thì mọi tính năng AI tự dừng (đã làm ở Pha A).
- **Đồng ý: admin gia đình bật cho cả nhà** (`families.ai_enabled`, mặc định tắt; đã làm ở Pha A).
- **Chữ cho "Kể chuyện": chạy sao cho tiết kiệm token nhất có thể** → chiến lược:
  1. Tự chạy **chỉ khi** trình duyệt không tạo được chữ (rỗng/< 20 ký tự — Safari/iPhone/Firefox); còn lại chỉ chạy khi người dùng bấm "Tạo văn bản bằng AI".
  2. Bỏ qua bản ghi < 10 giây; mỗi bản ghi chỉ chạy **một lần** (không tự chạy lại, không ghi đè chữ đã sửa tay).
  3. Chọn model nhận dạng **tính theo giây, rẻ nhất mà tiếng Việt chấp nhận được** (giá công khai ngày 2026-10-06: `openai/whisper-large-v3-turbo` ≈ 0,0000033 USD/giây ≈ 0,0002 USD/phút; `qwen/qwen3-asr-0.6b` tương đương; model tính theo token như `google/gemini-3.5-transcribe` đắt hơn và khó dự đoán). Chốt sau spike với khoá thật.
  4. Hạn mức/ngày/gia đình thấp mặc định (STT: **10 phút âm thanh/ngày/gia đình**), cộng trần ngân sách tháng.
  5. Không gửi lại file đã có kết quả; không gửi âm thanh khi `ai_enabled` tắt.
- **Bản tin tuần: bật sẵn (opt-out)** → `users.digest_opt_in DEFAULT 1` cho con cháu, có công tắc tắt trong Cài đặt. Bản tin dùng **khuôn mẫu không AI** gửi cho mọi người nhận (không gửi dữ liệu ra ngoài); đoạn văn do AI diễn đạt chỉ dùng khi gia đình đã bật AI. Vẫn bắt buộc ông bà `share_health` + `health_consent_at` (đồng ý của người có dữ liệu không đổi).

**Tiến độ (2026-10-06):** tất cả hạng mục 1–4 đã **code, test và deploy**, mặc định TẮT (cần `AI_ENABLED=1` + `OPENROUTER_API_KEY` + cờ từng tính năng + admin gia đình bật):
- Pha 0 ✅ F-017/F-018 (quét đơn thuốc chỉ đọc file của chính người gọi, xoá ảnh sau khi quét); model OCR mặc định đổi sang `google/gemini-2.5-flash-lite` (`gemini-flash-1.5` đã bị gỡ khỏi OpenRouter).
- Pha A ✅ nền tảng: cờ, client OpenRouter, sổ chi phí `ai_usage` + trần 10 USD/tháng, `families.ai_enabled`, API/UI cài đặt.
- B1 ✅ chữ cho "Kể chuyện" (migration 042; chạy nền; chỉ tự chạy khi trình duyệt không có chữ; không ghi đè chữ sửa tay; tìm kiếm theo chữ).
- B2 ✅ gợi ý tiêu đề/mô tả từ ảnh thu nhỏ + **API sửa kỷ niệm** `PATCH /families/:fid/memories/:mid` (trước đây chưa có).
- B3 ✅ soạn nháp lời chúc (3 bản, dữ liệu gửi tối thiểu, chỉ sự kiện công khai).
- C ✅ bản tin tuần (migration 043; Chủ Nhật 19:00; **bật sẵn**, bản mẫu không AI; AI chỉ diễn đạt và bị kiểm tra số liệu/từ khoá; lịch sử báo trạng thái `elder_checkins`).
- Còn lại: spike chất lượng tiếng Việt với khoá thật (STT/vision/chat), cập nhật Chính sách quyền riêng tư, đặt `OPENROUTER_API_KEY` + hạn mức chi tiêu trên OpenRouter; hạng mục 5 (trợ lý LLM) vẫn không làm.
- Đã kiểm chứng trên **MySQL 8 thật** (container tạm trên VPS, cờ giống production): migration 040–043 chạy 2 lần (idempotent); câu SQL hạn mức; `runWeeklyDigest` với dữ liệu mẫu cho kết quả đúng đến từng ranh giới múi giờ. Chưa gọi OpenRouter thật (chưa có khoá).

**Còn lại (kèm khuyến nghị):**

| # | Câu hỏi | Khuyến nghị |
|---|---|---|
| D-AI-5 | Bản tin có gửi email không, hay chỉ trong app? | Pha đầu chỉ trong app; email để sau |
| D-AI-6 | Thứ tự làm | STT → gợi ý ảnh → soạn lời chúc → bản tin tuần |
| D-AI-7 | Giữ lại dữ liệu đầu ra AI bao lâu? | Gợi ý/nháp không lưu; transcript lưu như nội dung người dùng; bản tin tuần giữ 12 tuần |
| D-AI-8 | Model mặc định (STT/vision/chat)? | Chọn sau spike; ưu tiên model rẻ, tiếng Việt tốt, có chính sách không huấn luyện |
