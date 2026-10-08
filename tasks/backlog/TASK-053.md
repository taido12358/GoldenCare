# TASK-053

## Title

Xoá kỷ niệm: thêm nút trên web, sửa thông báo lỗi gây hiểu nhầm, bổ sung test và thông báo cho người tạo

## Goal

Người dùng xoá được kỷ niệm ngay trên web theo đúng quyền đã thiết kế (người tạo **hoặc** quản trị gia đình), không còn hiểu nhầm rằng "quản trị cũng bị chặn", và hành vi này được test tự động.

## Hiện trạng (đã kiểm bằng code, 2026-10-08)

- **Server đã cho phép** người tạo **hoặc** admin gia đình xoá (`DELETE /v1/families/:fid/memories/:mid`, `server/src/routes/memory.ts`, F-016). Khi xoá: trừ dung lượng (ảnh + ghi âm), xoá file vật lý, `ON DELETE CASCADE` dọn bình luận/thả tim/liên kết người trên cây.
- **Web chưa có nút "Xoá kỷ niệm"**: `memoryService.deleteMemory` tồn tại nhưng không trang nào gọi. Nút "Xoá" trong `MemoryDetailPage` chỉ là xoá **ảnh**.
- **Thông báo lỗi 403 sai ý**: *"Bạn chỉ có thể xoá kỷ niệm do mình tạo"* — nghe như admin cũng bị chặn. Câu của lệnh sửa (`PATCH`) đã đúng: *"Chỉ người tạo hoặc quản trị gia đình mới sửa được kỷ niệm"*.
- **Chưa có test** nào cho route `DELETE` kỷ niệm.
- Xoá là **vĩnh viễn** (không thùng rác).

> Ghi chú đính chính: bản đầu của `docs/workflow/test-flows-by-role.md` ghi nhầm "admin không xoá được kỷ niệm của người khác"; đã sửa.

## Quyết định cần chủ dự án chốt (mặc định đề xuất in đậm)

| # | Câu hỏi | Lựa chọn |
|---|---|---|
| D1 | Ai được xoá kỷ niệm? | **Người tạo + quản trị gia đình (giữ nguyên server)** · chỉ người tạo · chỉ quản trị |
| D2 | Ông bà thấy nút xoá không? | **Không hiện** (Rule/05: ít lựa chọn, tránh bấm nhầm; con cháu xoá hộ) · hiện cho kỷ niệm do chính ông bà tạo, kèm xác nhận 2 bước |
| D3 | Xoá vĩnh viễn hay có thùng rác? | **Giữ vĩnh viễn nhưng xác nhận rõ (đề xuất giai đoạn này)** · thùng rác 30 ngày (cần bảng/cột `deleted_at`, dọn file hoãn, cron — task riêng, khoảng 1,5 ngày thêm) |
| D4 | Admin xoá kỷ niệm của người khác: báo cho người tạo? | **Có — thông báo trong ứng dụng "Quản trị … đã xoá kỷ niệm …"** · không |
| D5 | Kỷ niệm phạm vi **cả dòng họ** do nhánh khác tạo: admin nhánh mình có xoá được? | **Không** (server chỉ xoá khi `family_id` khớp; UI ẩn nút như ô sửa) |

## Scope (theo mặc định đề xuất)

**Server** (`server/src/routes/memory.ts`)
1. Đổi câu 403 thành: *"Chỉ người tạo hoặc quản trị gia đình mới xoá được kỷ niệm"* (đồng bộ với PATCH).
2. (D4) Khi `isAdmin && !isOwner`: tạo thông báo cho `created_by` (`createNotification`, type mới `memory_deleted` hoặc dùng `comment`-style tổng quát; thêm vào `NotificationType` server + web + icon), nội dung có tên người xoá và tiêu đề kỷ niệm. Không báo khi tự xoá.
3. Làm câu lệnh xoá an toàn hơn: lấy danh sách file/dung lượng và `DELETE` trong cùng một giao dịch (hiện tuần tự; nếu `DELETE` lỗi sau khi đã tính `freed` thì không trừ quota — đã đúng nhờ `affectedRows`, giữ nguyên, chỉ thêm test).
4. OpenAPI: mô tả rõ quyền (người tạo hoặc admin gia đình), mã 403/404.

**Web** (`web/src/pages/timeline/MemoryDetailPage.tsx`, `memoryService.ts`)
5. Thêm nút **"Xoá kỷ niệm"** (kiểu nguy hiểm, đặt cuối trang hoặc trong thẻ chỉnh sửa) khi: `memory.family_id === currentFamily.id` **và** (`memory.created_by.id === user.id` **hoặc** `currentFamily.my_role === 'admin'`) **và** (D2) tài khoản không phải Ông bà.
6. `ConfirmModal` nêu rõ hậu quả: *"Xoá “{tiêu đề}”? Sẽ mất {N} ảnh, {M} lời kể, {K} bình luận. Không thể hoàn tác."*; nếu admin xoá của người khác: thêm *"Kỷ niệm này do {tên} tạo."*
7. Thành công: toast "Đã xoá kỷ niệm" → `navigate('/memories')`; dòng thời gian tự tải lại. Lỗi 403/404: toast thân thiện ("Bạn không còn quyền xoá…", "Kỷ niệm đã bị xoá trước đó").
8. Cập nhật dung lượng hiển thị (nếu trang hiển thị `storage_used`) — làm mới `currentFamily` sau khi xoá.

**Test**
9. Server `tests/memoryDelete.test.ts` (mới, thêm vào `npm test`): người tạo xoá được; admin xoá được kỷ niệm của người khác; thành viên thường 403 (câu mới); ông bà không phải người tạo 403; gia đình khác → 404 (không lộ tồn tại); kỷ niệm không tồn tại 404; dung lượng được trừ đúng (ảnh + ghi âm); file vật lý bị xoá; xoá hai lần → lần 2 là 404; thông báo gửi cho người tạo khi admin xoá và **không** gửi khi tự xoá.
10. Kiểm trên MySQL thật (throwaway): cascade xoá `memory_comments`, `memory_reactions`, `memory_audio`, `memory_persons`; `storage_used_bytes` đúng.
11. Web: kiểm thủ công bằng Edge headless (rig CDP đã có) với 3 vai trò A/B/D + ảnh chụp.
12. Cập nhật `docs/workflow/test-flows-by-role.md` (MEM-08/09 chuyển từ "API" sang "giao diện"), `docs/project/requirements.md` (mục quyền kỷ niệm).

## Dependencies

Không. Không cần migration (nếu chọn D3 = thùng rác thì cần migration `deleted_at` + task riêng).

## Affected Modules

`server/src/routes/memory.ts`, `server/src/utils/notify.ts` (type thông báo), `web/src/pages/timeline/MemoryDetailPage.tsx`, `web/src/services/memoryService.ts`, `web/src/pages/notifications/NotificationsPage.tsx`, `docs/api/openapi/openapi.yaml`, tests.

## Acceptance Criteria

- Người tạo và quản trị gia đình xoá được kỷ niệm ngay trên web; thành viên thường và ông bà (nếu D2 mặc định) không thấy nút; server vẫn chặn khi gọi API trực tiếp.
- Câu 403 mới đúng nghĩa; không còn câu "chỉ người tạo" gây hiểu nhầm.
- Xoá xong dung lượng giảm đúng, file vật lý bị dọn, kỷ niệm biến khỏi dòng thời gian không cần tải lại tay.
- Admin xoá của người khác ⇒ người tạo nhận thông báo; tự xoá ⇒ không thông báo.
- `tsc`, `npm test`, `npm run build` (web) xanh; có test cho mọi nhánh quyền nêu trên.

## Risks

- Xoá nhầm không khôi phục được → mô tả hậu quả trong hộp xác nhận, ẩn với ông bà, cân nhắc thùng rác (D3) ở đợt sau.
- Kỷ niệm phạm vi dòng họ của nhánh khác: UI phải ẩn nút (so `family_id`).

## Effort

Khoảng 0,5–1 ngày (không tính thùng rác).

## Status

IMPLEMENTED (2026-10-08, nhánh `feat/memory-permissions`, theo các lựa chọn đề xuất mặc định đã được chủ dự án đồng ý) — đã kiểm: `tsc`, 429 test, web build, MySQL 8 thật (23 kiểm tra quyền/cascade/dung lượng/thông báo), trình duyệt Edge 5 vai trò + xoá thật. **Chưa deploy** (chờ chủ dự án).
