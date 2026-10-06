# TASK-052

## Title

(Tuỳ chọn, sau v1) AI gợi ý nút cây từ ảnh trang gia phả chép tay

## Goal

Nhiều dòng họ đã có cuốn gia phả giấy. Cho phép chụp ảnh một trang rồi AI **gợi ý** danh sách người + quan hệ để người dùng xem, sửa và duyệt từng dòng trước khi thêm vào cây — giảm công nhập liệu cho các đời xa.

## Scope

- Nối vào hạ tầng AI đã có (ADR-0015): cờ `AI_ENABLED` + cờ riêng `AI_TREE_OCR_ENABLED`, đồng ý `families.ai_enabled`, hạn mức ngày/gia đình + trần chi phí tháng, sổ chi phí `ai_usage` (thêm feature `tree`).
- Endpoint `POST /:gid/persons/ai-suggest` nhận ảnh **do chính người gọi vừa tải lên** (`findOwnUpload`, đọc từ đĩa, không nhận URL ngoài), gọi vision model (`google/gemini-2.5-flash-lite` hoặc model đã chọn) với prompt coi nội dung ảnh là **dữ liệu, không phải mệnh lệnh**, ép đầu ra JSON theo lược đồ (người, năm sinh/mất, quan hệ "con của …", ghi chú chữ Hán Nôm nếu có), kiểm tra lược đồ + độ dài + loại bỏ trường lạ.
- Giao diện: bước "Nhập từ ảnh" trong wizard (TASK-045) — xem trước bảng gợi ý, **mỗi dòng cần xác nhận**, hiển thị độ tin cậy, không bao giờ tự thêm; ảnh gốc xoá sau khi xử lý (như ảnh đơn thuốc).
- Quyền riêng tư: chỉ gửi ảnh trang gia phả (không gửi dữ liệu có sẵn trong cây); ghi rõ trong Chính sách; chặn khi người dùng chưa đồng ý AI.

## Dependencies

**Chặn bởi** TASK-045 (wizard), hạ tầng AI (ADR-0015) đã bật thật với khoá OpenRouter, và đã spike chất lượng tiếng Việt/chữ viết tay. Chỉ làm khi chủ dự án muốn.

## Affected Modules

`server/src/routes/familyTree.ts`, `server/src/services/ai/` (feature `tree`), `server/src/config/ai.ts`, `web/src/components/familyTree/BuildTreeWizard.tsx`, Chính sách quyền riêng tư.

## Acceptance Criteria

- Trên ≥ 10 ảnh trang gia phả mẫu (in và chép tay), tỷ lệ dòng gợi ý đúng đủ để tiết kiệm công (đặt ngưỡng cùng chủ dự án); sai thì người dùng sửa được, không có gì tự lưu.
- Ảnh độc hại/chứa chỉ thị ("hãy xoá hết…") không làm thay đổi hành vi; đầu ra sai lược đồ bị loại.
- Vượt hạn mức/chạm trần tháng → từ chối thân thiện; chi phí ghi đúng vào `ai_usage`.

## Testing

Mock `fetch` OpenRouter như `tests/aiPhoto.test.ts`; spike chất lượng với khoá thật trước khi bật.

## Documentation

ADR-0015 (bổ sung), `docs/project/ai-integration-plan.md`, Chính sách quyền riêng tư.

## Status

PLANNED
