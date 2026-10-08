# TASK-040

## Title

Backend: API quan hệ (cha mẹ–con, vợ chồng) + API cây (tải theo nhánh/độ sâu) + kiểm tra ràng buộc

## Goal

Cho phép nối/gỡ quan hệ an toàn và lấy dữ liệu cây theo cách không phải tải cả dòng họ. Đây là phần dễ sai nhất về dữ liệu — mọi ràng buộc phải do service kiểm, không tin client.

## Scope

- Quan hệ:
  - `POST /:gid/persons/:pid/parents {parent_id, kind}` / `DELETE …/parents/:parentId`; `POST /:gid/persons/:pid/children {child_id, kind}`.
  - `POST /:gid/persons/:pid/unions {partner_id, kind, started_at?}`, `PATCH /:gid/unions/:uid` (kết thúc: ly hôn/mất), `DELETE /:gid/unions/:uid`.
  - Lối tắt nhanh (tạo người mới + nối trong 1 giao dịch): `POST /:gid/persons/:pid/add-parent|add-child|add-spouse|add-sibling` — dùng cho luồng "thêm người thân" ở giao diện.
- Ràng buộc do service kiểm (trả 409/422 kèm giải thích tiếng Việt): cùng dòng họ; không tự nối với chính mình; **không tạo vòng lặp** tổ tiên–hậu duệ (kiểm bằng CTE đệ quy có giới hạn độ sâu); tối đa 2 cha/mẹ `biological` (khác giới hoặc cho phép cùng giới — theo D-TREE, mặc định cảnh báo không chặn); cha/mẹ phải lớn tuổi hơn con ≥ 12 năm (cảnh báo, người dùng xác nhận bằng `force=true`); vợ chồng không phải ông/bà–cháu, anh em ruột (cảnh báo); không trùng cạnh.
- Cây:
  - `GET /:gid/tree?root=&direction=descendants|ancestors|both&depth=` trả `{ persons[], parents[], unions[], truncated }` — mặc định root = người gốc dòng họ (`family_groups.root_person_id` — thêm cột nếu cần, hoặc suy ra người cao đời nhất), `depth` ≤ 6, tối đa ~500 nút/lần, `truncated` + danh sách "nút còn mở rộng được" để tải thêm theo yêu cầu.
  - `GET /:gid/tree/path?from=&to=` trả đường nối hai người (dùng cho xưng hô, TASK-041).
  - Tính `generation` (đời thứ n) khi trả về — không lưu.
- Mọi thay đổi quan hệ ghi `person_audit_log`; gỡ quan hệ không xoá người.

## Dependencies

**Chặn bởi** TASK-039. **Chặn** TASK-041, 042, 043, 044, 050.

## Affected Modules

`server/src/routes/familyTree.ts`, `server/src/services/familyTree/relations.ts`, `server/src/services/familyTree/tree.ts` (mới), `docs/api/openapi/openapi.yaml`.

## Acceptance Criteria

- Test bắt đủ: vòng lặp (A→B→C→A) bị chặn; 3 cha/mẹ ruột bị chặn; cặp vợ chồng trùng/đảo thứ tự bị chặn; cha nhỏ tuổi hơn con → cảnh báo, `force=true` mới qua.
- `GET /tree` với dữ liệu mẫu (TASK-036) trả đúng tập nút/cạnh theo hướng/độ sâu; `truncated` đúng; chỉ chứa người cùng dòng họ; người đã xoá mềm không xuất hiện.
- Lối tắt `add-child` tạo người + cạnh trong **một** giao dịch (lỗi giữa chừng không để lại người mồ côi).
- Truy vấn chạy được trên dòng họ 2000 người dưới 300 ms cho `depth ≤ 4` (đo trên MySQL thật).

## Testing

Mock DB cho luật nghiệp vụ + MySQL tạm với dữ liệu mẫu 500/2000 người cho SQL thật và hiệu năng (CTE đệ quy).

## Documentation

OpenAPI; mô tả luật ràng buộc trong `docs/project/family-tree-plan.md`.

## Status

IMPLEMENTED (2026-10-06) — xem commit; verify trên MySQL tạm + test tự động
