# TASK-051

## Title

Cây dòng họ — QA đầu-cuối, tài liệu, OpenAPI và triển khai beta có kiểm soát

## Goal

Đưa tính năng lên production một cách an toàn: chạy thử đầu-cuối bằng dữ liệu thật của 1–2 dòng họ tình nguyện, có sao lưu và đường lui, rồi mới bật cờ cho số đông.

## Scope

- Kịch bản QA đầu-cuối (web, và mobile nếu TASK-048 xong): tạo dòng họ → dựng cây bằng wizard → thêm nhanh 4 đời → nối vợ/chồng/tái hôn → nhận nút bằng tài khoản thứ hai → xem xưng hô → giỗ/sinh nhật vào lịch → gắn kỷ niệm → xuất PDF/GEDCOM → xoá mềm/khôi phục; kiểm tra bằng ít nhất 3 vai trò.
- Hồi quy: các luồng cũ (gia đình, dòng họ, kỷ niệm, lịch, thông báo) không đổi khi cờ tắt **và** khi cờ bật.
- Tài liệu: `docs/api/openapi/openapi.yaml` (mọi route cây), cập nhật `docs/project/requirements.md`, `docs/architecture/` (sơ đồ DB), hướng dẫn người dùng ngắn (ảnh chụp), ghi chú vận hành (`.env.production.example`: `FAMILY_TREE_ENABLED`).
- Triển khai: backup DB trước migration (script `backup.sh`), thử migration trên MySQL tạm (đã làm ở các task trước), deploy với cờ **tắt**, bật cho 1 dòng họ beta bằng danh sách cho phép (`FAMILY_TREE_GROUP_ALLOWLIST` hoặc cột `family_groups.family_tree_enabled`), theo dõi log/lỗi 1 tuần, rồi mở rộng.
- Kế hoạch đường lui: tắt cờ (dữ liệu giữ nguyên); script xoá toàn bộ dữ liệu cây của một dòng họ theo yêu cầu (có xác nhận, có sao lưu).
- Cập nhật `server/STATUS.md`/log vận hành và `tasks/` (VERIFIED chỉ khi chạy thật).

## Dependencies

**Chặn bởi** TASK-038…046, 049, 050 (047/048 có thể sau nếu chủ dự án chọn).

## Affected Modules

`docs/`, `server/.env.production.example`, `server/src/config/features.ts`, quy trình triển khai.

## Acceptance Criteria

- Beta 1–2 dòng họ chạy ≥ 7 ngày không lỗi nghiêm trọng, không rò dữ liệu giữa dòng họ.
- Tắt cờ đưa hệ thống về trạng thái như trước (kiểm bằng smoke test).
- Mọi route cây có trong OpenAPI; tài liệu người dùng đã có.
- `tsc`, `npm test`, build web (và admin) xanh; migration chạy 2 lần trên MySQL tạm.

## Testing

QA thủ công theo kịch bản + smoke test sau deploy (tạo dòng họ → thêm người → xem cây) + theo dõi log 24 giờ đầu.

## Documentation

OpenAPI, requirements, hướng dẫn, nhật ký vận hành.

## Status

IMPLEMENTED (phần mã + tài liệu + công cụ, 2026-10-07) — **chưa VERIFIED** (còn các mục chỉ người/production làm được).

Đã làm và đã chạy thật:
- Danh sách cho phép beta theo dòng họ (`FAMILY_TREE_GROUP_ALLOWLIST`; `FAMILY_TREE_ENABLED=0` là công tắc khẩn; `family_tree_beta` trong `/auth/config`) — test đơn vị + chạy thật trên API + MySQL 8 tạm ở 4 chế độ (beta trong/ngoài danh sách, =0, =1).
- OpenAPI đủ 41 route cây (tag `FamilyTree`), có test chặn lệch giữa code và tài liệu.
- Script xoá dữ liệu cây của một dòng họ (`purgeFamilyTree.ts`: mặc định chỉ đếm; xoá thật cần `--execute`, `--confirm <id>`, file sao lưu < 24 giờ) — đã kiểm trên MySQL thật: dòng họ khác nguyên vẹn, sự kiện người dùng tự tạo còn nguyên.
- Smoke test `server/scripts/smoke-family-tree.sh` (cờ tắt / bật) — đã chạy thật như trên.
- Migration 044/045 chạy 2 lần liên tiếp trên MySQL 8 tạm: OK.
- Tài liệu: `docs/project/family-tree-rollout.md` (triển khai + theo dõi + đường lui), `family-tree-user-guide.md`, requirements, sơ đồ DB, module map, `.env.production.example`.

CHƯA làm (không tự động hoá được / cần quyết định của chủ dự án):
- QA thủ công 3 vai trò trên dữ liệu thật; ảnh chụp cho hướng dẫn người dùng.
- Merge `autodeploy`, deploy với cờ tắt, bật beta 1–2 dòng họ, theo dõi ≥ 7 ngày (tiêu chí nghiệm thu đầu tiên).
- Hồi quy "cờ bật" của các luồng cũ ngoài phần đã có test tự động; mobile (TASK-048) đang tạm dừng.
