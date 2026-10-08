# TASK-050

## Title

Hiệu năng cây dòng họ ở quy mô 500–2000 người (server + trình duyệt)

## Goal

Dòng họ thật có thể vài trăm đến vài nghìn người. Đảm bảo trang cây vẫn mở nhanh, kéo mượt, không làm nghẽn tiến trình Node duy nhất (đang dùng chung cho toàn hệ thống).

## Scope

- Server: đo và tối ưu truy vấn CTE đệ quy của `GET /tree` (chỉ mục `person_parents(parent_id)`, `person_unions(person_a_id)`/`(person_b_id)`, `persons(family_group_id, deleted_at)`); giới hạn độ sâu/số nút; cache ngắn hạn theo `(gid, root, direction, depth, updated_at lớn nhất)`; tránh N+1 khi dựng hồ sơ; kiểm tra bộ nhớ khi trả 500 nút.
- Client: ảo hoá render (chỉ vẽ nút trong khung nhìn), gộp lớp vẽ đường nối, tách bố cục sang Web Worker nếu cần, tải theo nhánh khi mở rộng, `React.memo`/ổn định tham chiếu; tránh render lại toàn cây khi chọn người.
- Bộ dữ liệu giả 500/2000/5000 người (sinh từ TASK-036) và script đo (thời gian API, thời gian bố cục, FPS, bộ nhớ trình duyệt).
- Ngân sách hiệu năng ghi trong tài liệu và thành test/kiểm tra CI nhẹ (vd: truy vấn tree ≤ 300 ms với 2000 người trên MySQL thật).
- Kiểm tra tác động lên cron/ API khác khi một dòng họ lớn tải cây liên tục (hạn mức tốc độ).

## Dependencies

**Chặn bởi** TASK-040, 043. Làm sau khi cây dùng được, trước TASK-051.

## Affected Modules

`server/src/services/familyTree/tree.ts`, migration chỉ mục bổ sung (`046_family_tree_indexes.sql` nếu cần), `web/src/components/familyTree/TreeCanvas.tsx`, `server/tests/perf/` (mới, không chạy trong CI mặc định).

## Acceptance Criteria

- 2000 người: `GET /tree` (depth ≤ 4) ≤ 300 ms; mở trang cây ≤ 2 giây (mạng nội bộ); kéo/thu phóng ≥ 30 FPS; bộ nhớ trình duyệt hợp lý (< 300 MB).
- 5000 người: không treo tiến trình server; trả `truncated` đúng và UI dẫn người dùng sang chế độ tập trung.
- Số liệu trước/sau ghi vào `docs/project/family-tree-plan.md`.

## Testing

Chạy script đo trên MySQL tạm với dữ liệu giả; đo trình duyệt bằng Edge headless/DevTools trace; so với ngân sách.

## Documentation

`docs/project/family-tree-plan.md` (bảng số đo).

## Status

IMPLEMENTED (2026-10-07) — đo trên MySQL thật 500/2000/5000 người; sửa truy vấn unions (JOIN_ORDER) + bộ nhớ đệm đồ thị; số liệu trong docs/project/family-tree-plan.md mục 7. Chưa: đo FPS trên thiết bị thật, cache theo (root,direction,depth) cho phản hồi JSON (hiện chỉ cache đồ thị)
