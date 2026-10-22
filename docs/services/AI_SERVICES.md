# AI Services

## Tổng quan

Golden Memories tích hợp AI qua OpenRouter — một gateway cho nhiều AI model.

Xem [ADR-0015](../decisions/ADR-0015-tich-hop-ai-openrouter.md) để biết quyết định chọn OpenRouter.

## Các tính năng AI

### Weekly Digest

- Mỗi thứ Hai, AI tóm tắt hoạt động gia đình tuần qua
- Model: giá rẻ (Haiku hoặc tương đương) — tốc độ quan trọng hơn chất lượng
- File: `server/src/services/weeklyDigest.ts`

### Lời chúc tự động

- AI gợi ý lời chúc dựa trên sự kiện (sinh nhật, lễ tết)
- File: `server/src/routes/aiGreeting.ts`

### Gợi ý ảnh

- Gợi ý ảnh đẹp để đăng kỷ niệm
- File: `server/src/routes/aiSuggest.ts`

### OCR ảnh

- Nhận dạng text trong ảnh (đơn thuốc, giấy tờ)
- File: `server/src/services/visionOcr.ts`

### AI Assistant (FAQ)

- Chatbot trả lời câu hỏi về tính năng ứng dụng
- File: `server/src/services/assistant/`

## Quản lý chi phí

- Dùng model rẻ nhất phù hợp với task
- Digest chỉ chạy 1 lần/tuần/gia đình
- Cache kết quả AI trong ngày
- Xem [ADR-0011](../decisions/ADR-0011...md) về đổi model AI rẻ hơn

## Privacy

AI không nhận dữ liệu nhận dạng cá nhân. Prompt chỉ chứa summary, không tên/ảnh.
