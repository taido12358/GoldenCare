# TASK-036

## Title

Cây dòng họ — chốt quyết định kiến trúc + wireframe + bộ dữ liệu mẫu

## Goal

Biến ADR-0016 từ "Proposed" thành "Accepted" và có đủ thiết kế để các task sau làm không phải đoán: trả lời các câu hỏi D-TREE-1…8, vẽ wireframe các màn chính, và chuẩn bị bộ dữ liệu mẫu (≥ 60 người, ≥ 4 đời, có tái hôn, con nuôi, người đã mất, ngày thiếu/âm lịch) dùng chung cho spike, test và demo.

Kế hoạch tổng: [`family-tree-plan.md`](../../docs/project/family-tree-plan.md). Quyết định: [ADR-0016](../../docs/decisions/ADR-0016-cay-gia-pha.md).

## Scope

- Chủ dự án trả lời D-TREE-1, 2, 3, 4, 7 (D-TREE-8 do TASK-037); cập nhật ADR-0016 → Accepted, ghi quyết định đã chốt.
- Wireframe (ảnh hoặc ASCII trong `docs/project/family-tree-plan.md`): trang cây (toàn cảnh + chế độ tập trung), hồ sơ người, luồng "thêm cha/mẹ/con/vợ chồng", trình hướng dẫn dựng cây, màn **ông bà** (chữ to, chỉ cha mẹ–con–cháu của chính mình).
- Bộ dữ liệu mẫu `server/tests/fixtures/familyTree.ts` (hoặc JSON) mô tả một dòng họ giả: người, cạnh cha/mẹ, cạnh vợ/chồng, kèm "đáp án" xưng hô cho ≥ 40 cặp người (dùng cho TASK-041).
- Cập nhật `docs/project/family-hierarchy-plan.md` mục 3 trỏ sang kế hoạch cây.

## Dependencies

Không. **Chặn** mọi task còn lại (038 cần D-TREE-1…4 đã chốt).

## Affected Modules

`docs/decisions/ADR-0016-cay-gia-pha.md`, `docs/project/family-tree-plan.md`, `docs/project/family-hierarchy-plan.md`, `server/tests/fixtures/` (mới).

## Acceptance Criteria

- ADR-0016 có trạng thái Accepted và mục "Đã chốt" ghi rõ từng quyết định D-TREE.
- Wireframe được chủ dự án xem và đồng ý (ghi vào ADR/plan).
- Bộ dữ liệu mẫu nạp được bằng một hàm `buildSampleTree()` trả cấu trúc người/cạnh; có ≥ 1 trường hợp: tái hôn, con riêng của vợ/chồng, con nuôi, người chỉ biết năm sinh, ngày giỗ ghi âm lịch (có tháng nhuận).

## Testing

Rà soát tài liệu với chủ dự án (nhờ 1–2 người lớn tuổi trong họ xác nhận cách xưng hô trong dữ liệu mẫu đúng).

## Documentation

ADR-0016, family-tree-plan.md.

## Status

IMPLEMENTED (2026-10-06) — xem commit; verify trên MySQL tạm + test tự động
