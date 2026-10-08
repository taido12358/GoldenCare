# TASK-055

## Title

Ảnh trong kỷ niệm: ai được thêm/xoá ảnh? (thống nhất với quyền sửa/xoá kỷ niệm)

## Goal

Quyền với **ảnh** nhất quán với quyền với **kỷ niệm**, không để một thành viên (kể cả ông bà) xoá nhầm ảnh của người khác.

## Hiện trạng (đã kiểm bằng code, 2026-10-08)

- `POST …/memories/:mid/photos` và `DELETE …/memories/:mid/photos/:pid` **chỉ yêu cầu là thành viên gia đình** (`requireFamilyMember`), **không** kiểm người tạo kỷ niệm / người tải ảnh / admin. Trong khi sửa tiêu đề/mô tả kỷ niệm yêu cầu *người tạo hoặc admin* và xoá kỷ niệm yêu cầu *người tạo hoặc admin*.
- Cột `photos.uploaded_by` đã có nên biết ai tải.
- Giao diện: nút xoá ảnh trong trình xem ảnh hiện cho mọi người xem kỷ niệm của gia đình.
- Hệ quả: một thành viên (hoặc ông bà bấm nhầm) có thể xoá ảnh gốc của người khác; ảnh xoá là **vĩnh viễn** (file bị dọn) — mất ảnh kỷ niệm không khôi phục được.

## Quyết định cần chủ dự án chốt (mặc định đề xuất in đậm)

| # | Câu hỏi | Lựa chọn |
|---|---|---|
| D10 | Ai được **thêm** ảnh vào kỷ niệm có sẵn? | **Mọi thành viên (cộng tác — giữ nguyên, giúp cả nhà cùng bổ sung ảnh)** · chỉ người tạo + admin |
| D11 | Ai được **xoá** ảnh? | **Người tải ảnh đó, người tạo kỷ niệm, hoặc admin gia đình** · giữ nguyên (mọi thành viên) · chỉ người tạo kỷ niệm + admin |
| D12 | Ông bà có xoá ảnh được không? | **Chỉ ảnh do chính ông bà tải**, và nút xoá không hiện ở giao diện ông bà đơn giản |

## Scope (theo mặc định đề xuất)

1. Server: `DELETE …/photos/:pid` kiểm `uploaded_by = me` **hoặc** `memories.created_by = me` **hoặc** `req.familyRole = 'admin'` ⇒ ngược lại 403 *"Chỉ người tải ảnh, người tạo kỷ niệm hoặc quản trị gia đình mới xoá được ảnh"*. `POST` giữ nguyên (D10).
2. Web: nút xoá ảnh chỉ hiện đúng đối tượng ở trên (dùng `photo.uploaded_by.id` đã có trong dữ liệu).
3. Test server: ma trận (người tải / người tạo kỷ niệm / admin / thành viên khác / ông bà / gia đình khác) và quota được trừ đúng; test web cho điều kiện hiển thị.
4. Cập nhật `docs/workflow/test-flows-by-role.md` (MEM-10), OpenAPI, requirements.
5. (Tuỳ chọn, đợt sau) Thùng rác ảnh/kỷ niệm 30 ngày — xem D3 ở TASK-053.

## Dependencies

Nên làm cùng TASK-053 (cùng file `memory.ts`, cùng tài liệu quyền).

## Affected Modules

`server/src/routes/memory.ts`, `web/src/pages/timeline/MemoryDetailPage.tsx`, tests, tài liệu.

## Acceptance Criteria

- Thành viên không liên quan không xoá được ảnh của người khác (API và giao diện đều không cho); người tải/người tạo/admin xoá được.
- Dung lượng và file vật lý vẫn được dọn đúng.
- Test + build xanh.

## Effort

Khoảng 0,25–0,5 ngày.

## Status

IMPLEMENTED (2026-10-08, nhánh `feat/memory-permissions`, theo các lựa chọn đề xuất mặc định đã được chủ dự án đồng ý) — đã kiểm: `tsc`, 429 test, web build, MySQL 8 thật (23 kiểm tra quyền/cascade/dung lượng/thông báo), trình duyệt Edge 5 vai trò + xoá thật. **Chưa deploy** (chờ chủ dự án).
