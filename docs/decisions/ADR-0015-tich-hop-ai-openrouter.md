# ADR-0015: Tích hợp AI qua OpenRouter (giọng nói, ảnh, chữ)

Date: 2026-10-06
Status: Accepted (phần TTS đã làm; các hạng mục còn lại là lộ trình, chưa làm)

## Context

Dự án đã dùng OpenRouter cho quét đơn thuốc bằng ảnh (`server/src/services/visionOcr.ts`, biến `OPENROUTER_API_KEY`). Nhắc bằng giọng nói trước đây chỉ có đường Supertonic tự dựng (`TTS_PROVIDER=http`) cần service riêng + thư mục engine ngoài repo; trên VPS (4,3 GB RAM) service này **chưa bật**, nên `audio_url` luôn `null` và ông bà chỉ thấy chữ.

Kiểm tra VPS ngày 2026-10-06: `TTS_PROVIDER=none`, **chưa đặt `OPENROUTER_API_KEY`** (nghĩa là cả quét đơn thuốc lẫn TTS qua OpenRouter đều đang tắt).

## Decision

1. **Dùng OpenRouter làm cổng AI duy nhất** (một khoá, một hoá đơn, đổi model bằng biến môi trường). Giữ Supertonic như phương án tự host, không xoá.
2. **TTS: `TTS_PROVIDER=openrouter`** (đã làm, `server/src/services/ttsService.ts`):
   - Gọi `POST https://openrouter.ai/api/v1/audio/speech` (tương thích OpenAI Audio Speech). OpenRouter chỉ trả **mp3 hoặc pcm**, không có wav → file lưu `.mp3`; mọi nơi tìm cache dùng `findAudioFile()` (chấp nhận cả mp3 lẫn wav).
   - Biến: `OPENROUTER_API_KEY`, `OPENROUTER_TTS_MODEL` (mặc định `openai/gpt-4o-mini-tts-2025-12-15`), `OPENROUTER_TTS_VOICE` (mặc định `alloy`).
   - Chặn văn bản rỗng hoặc dài hơn 1000 ký tự (tính tiền theo ký tự), từ chối phản hồi không phải audio / rỗng / lớn hơn 5 MB. Lỗi → trả `null`, client tự đọc bằng giọng trình duyệt.
   - Tên file giọng nhắc thuốc có mã băm nội dung (`med-voice-<thuốc>-<giờ>-<hash8>`): đổi tên thuốc/liều thì sinh bản mới.
3. **Luôn có đường dự phòng không cần AI:** `VoiceReminderCard` đọc bằng `speechSynthesis` (vi-VN) khi server không có audio hoặc file lỗi.
4. **Mọi tính năng AI đều: có cờ bật/tắt riêng, giới hạn số lần gọi theo gia đình, có cache, có phương án dự phòng, và không bao giờ tự đưa ra lời khuyên y khoa.**

## Quyền riêng tư (ràng buộc cho mọi hạng mục)

- Nội dung gửi tới OpenRouter và nhà cung cấp model là dữ liệu **thật của gia đình**. Với TTS: lời nhắc sự kiện công khai (đã loại sự kiện riêng tư — `publicOnly`) và **tên thuốc + liều lượng** của lời nhắc thuốc. Với quét đơn thuốc: **ảnh đơn thuốc**.
- Phải ghi rõ trong Chính sách quyền riêng tư trước khi bật cho người dùng thật; dữ liệu sức khoẻ chỉ gửi khi người dùng đã đồng ý (`health_consent_at`).
- Không gửi dữ liệu thô nếu chỉ cần số liệu tổng hợp; không ghi khoá API hay nội dung nhạy cảm vào log.

> Kế hoạch triển khai chi tiết từng hạng mục (API, dữ liệu, migration, test, hạn mức, quyền riêng tư): [docs/project/ai-integration-plan.md](../project/ai-integration-plan.md).

## Lộ trình tích hợp AI vào web (chưa làm — theo thứ tự đề xuất)

| # | Hạng mục | Mô hình dữ liệu / điểm gắn | Rủi ro | Điều kiện trước |
|---|---|---|---|---|
| 1 | **Chuyển giọng nói thành chữ cho "Kể chuyện"** (OpenRouter có endpoint nhận dạng giọng nói) | Bảng `memory_audio` đã có cột `transcript`; gọi sau khi upload, ghi vào `transcript`, cho phép sửa | Thấp: chỉ thêm chữ cho nội dung có sẵn | Có khoá + giới hạn thời lượng; ghi chú quyền riêng tư (giọng nói gửi ra ngoài) |
| 2 | **Gợi ý tiêu đề/mô tả cho ảnh kỷ niệm** (vision) | Form tạo kỷ niệm: nút "Gợi ý"; người dùng sửa trước khi lưu | Thấp-vừa: ảnh gia đình gửi ra ngoài | Chỉ ảnh người dùng chủ động bấm; không tự chạy hàng loạt |
| 3 | **Soạn nháp lời chúc** theo dịp/người nhận | Màn gửi lời chúc: gợi ý văn bản, con cháu chỉnh rồi gửi | Thấp: chỉ gửi tên + dịp | Không đưa nội dung riêng tư vào prompt |
| 4 | **Bản tin tuần cho con cháu** | Số liệu (uống thuốc, check-in, hoạt động) do code tính; AI chỉ diễn đạt thành đoạn văn | Vừa: số liệu sức khoẻ tổng hợp gửi ra ngoài | Chỉ khi ông bà bật `share_health` + người nhận bật nhận bản tin; có nút tắt |
| 5 | **Trợ lý hỏi–đáp dùng LLM** | Hiện cố ý **không LLM** (thứ tự: an toàn → dữ liệu của chính họ → FAQ → chuyển con cháu). Nếu thêm: chỉ ở cuối chuỗi (trò chuyện/FAQ) | Cao: nội dung y khoa | **Chưa làm**; tuyệt đối không tư vấn y khoa, giữ lớp an toàn quy tắc đứng trước |

Không cần AI cho: phát hiện bất thường (quy tắc đủ), nhắc thuốc đúng giờ (cron), tính tuân thủ.

## Việc phải làm trước khi bật AI cho người dùng thật

1. Vá `POST /health/prescriptions/scan-image` đang `fetch(image_url)` từ URL tuỳ ý (SSRF, mục F-017 trong `review/06_FINDINGS.md`) và quyết định có xoá ảnh đơn thuốc sau khi parse (D5) — vì cùng đi qua OpenRouter.
2. Đặt `OPENROUTER_API_KEY` vào `.env` trên VPS (hiện chưa có), đặt hạn mức chi tiêu trên OpenRouter.
3. Thử giọng tiếng Việt với vài câu thật rồi mới đặt `TTS_PROVIDER=openrouter`. Nếu chưa tự nhiên: thử `google/gemini-3.8-flash-lite-tts` hoặc `mistralai/voxtral-mini-tts-2603` (tên giọng khác nhau theo model).
4. Cập nhật Chính sách quyền riêng tư (mục Quyền riêng tư ở trên).
5. Tuỳ chọn: giới hạn số lượt TTS/ngày/gia đình nếu chi phí tăng (hiện chặn bằng cache theo ngày + theo nội dung).

## Alternatives Considered

- **Chỉ giọng trình duyệt (`speechSynthesis`)**: miễn phí, không gửi dữ liệu ra ngoài, nhưng chất lượng giọng tiếng Việt phụ thuộc thiết bị; giữ làm dự phòng, không đủ làm đường chính cho ông bà.
- **Tự host Supertonic**: không gửi dữ liệu ra ngoài, nhưng cần RAM/CPU (service giới hạn 2 GB trên VPS 4,3 GB) và engine ngoài repo; giữ làm tuỳ chọn (`TTS_PROVIDER=http`).
- **Nhiều nhà cung cấp AI trực tiếp (OpenAI, Google…)**: nhiều khoá và hoá đơn; OpenRouter gom lại và cho đổi model bằng biến môi trường.

## Consequences

- Thêm phụ thuộc bên thứ ba có tính phí theo ký tự; luôn phải có đường dự phòng khi OpenRouter lỗi hoặc hết hạn mức.
- File `.mp3` mới nằm cùng `uploads/` (`/static`, `Cache-Control` ngắn cho `voice-*`); dọn `voice-*` cũ bằng cron sẵn có, `med-voice-*` tích luỹ chậm theo số lần đổi thuốc.
