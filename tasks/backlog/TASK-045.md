# TASK-045

## Title

Web: dựng cây ban đầu — trình hướng dẫn từ thành viên có sẵn + nhập hàng loạt có kiểm duyệt

## Goal

Giảm gánh nặng nhập liệu (rủi ro lớn nhất của tính năng): một dòng họ đã có thành viên trong app phải dựng được khung cây trong vài phút, rồi bổ sung dần.

## Scope

- Trình hướng dẫn 4 bước trên trang cây rỗng: (1) chọn "người gốc" (tổ tiên cao nhất mà gia đình biết) hoặc "bắt đầu từ tôi"; (2) nạp thành viên có sẵn bằng `POST /persons/bootstrap` (TASK-042) — hiển thị bảng xem trước, bỏ chọn người không muốn đưa vào; (3) gán quan hệ nhanh cho từng người bằng câu hỏi ngắn ("Ai là cha/mẹ của <tên>?" chọn từ danh sách đã có hoặc "thêm mới"), gợi ý theo nhánh/tuổi; (4) rà soát cảnh báo (trùng, mâu thuẫn tuổi) rồi hoàn tất.
- Lưu nháp sau mỗi bước (quay lại không mất); có thể bỏ dở và tiếp tục sau (trạng thái "đang dựng cây" hiển thị ở trang cây).
- Nhập hàng loạt từ bảng dán (CSV/Excel dán vào: họ tên, giới tính, năm sinh, năm mất, tên cha, tên mẹ, tên vợ/chồng) → bước xem trước + **báo lỗi từng dòng** → áp dụng trong một giao dịch; không tự đoán khi tên cha/mẹ trùng nhiều người (hỏi chọn).
- Ví dụ mẫu + hướng dẫn ngắn ("Chỉ cần nhập những người bạn biết").
- Không gửi bất kỳ dữ liệu nào ra dịch vụ AI.

## Dependencies

**Chặn bởi** TASK-042 (bootstrap), TASK-044 (biểu mẫu/cảnh báo), TASK-043 (trang cây). Có thể dùng chung bộ phân tích dòng dán với TASK-047 (nhập GEDCOM).

## Affected Modules

`web/src/components/familyTree/BuildTreeWizard.tsx`, `BulkPasteImport.tsx` (mới), `web/src/pages/family/FamilyTreePage.tsx`, `server/src/routes/familyTree.ts` (`POST /:gid/persons/import` nhận mảng + kiểm tra, có chế độ `dry_run`), `server/src/services/familyTree/import.ts`.

## Acceptance Criteria

- Dòng họ thử nghiệm có 20 thành viên dựng xong khung cây (≥ 3 đời) trong < 10 phút người dùng thao tác, không cần đọc hướng dẫn dài.
- `dry_run` báo đúng từng dòng lỗi/cảnh báo; áp dụng thật chạy trong một giao dịch (lỗi → không lưu gì).
- Chạy lại wizard/`bootstrap` không tạo trùng.
- Bảng dán 200 dòng xử lý < 3 giây.

## Testing

Kịch bản đầu-cuối trên dữ liệu mẫu; test phân tích dòng dán (tên trùng, thiếu cột, ký tự lạ/dấu tiếng Việt); chạy thật trên trình duyệt.

## Documentation

`docs/project/family-tree-plan.md`; hướng dẫn người dùng ngắn.

## Status

IMPLEMENTED (2026-10-06) — nhập bảng dán (POST /persons/import, dry_run, một giao dịch, gộp người đã có, idempotent), trình dựng cây 4 bước (/family-tree/build) + GET /tree/health; chạy thật: 500 dòng ≈ 1 giây, nhập lại không tạo trùng. Chưa làm: xem trước bảng bootstrap có bỏ chọn, câu hỏi "ai là cha/mẹ của …" theo từng người (hiện: nút nối nhanh cho người chưa nối)
