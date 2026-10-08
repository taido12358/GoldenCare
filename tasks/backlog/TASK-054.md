# TASK-054

## Title

Bình luận kỷ niệm: đồng bộ quy tắc "ông bà không bình luận" giữa giao diện và server, dọn các điểm lệch

## Goal

Quy tắc *"thả cảm xúc cho cả hai vai, bình luận chỉ dành cho Con cháu"* được áp dụng **giống hệt** ở giao diện và server, không còn trường hợp giao diện cho gõ rồi server từ chối (hoặc ngược lại).

## Hiện trạng (đã kiểm bằng code, 2026-10-08)

- **Giao diện đã ẩn ô viết bình luận** cho ông bà (`MemoryDetailPage.tsx`: `user?.role !== 'elder'`), tức theo **vai trò tài khoản**. Bản đầu của tài liệu test ghi nhầm là giao diện chưa ẩn; đã sửa.
- **Server chặn theo vai trò trong gia đình**: `req.familyRole === 'elder'` ⇒ 403 *"Tính năng này dành cho Con cháu"*.
- ⇒ **Hai nguồn sự thật khác nhau**, sinh ra ca lệch:
  1. Tài khoản **Ông bà tự tạo gia đình** (vai trò gia đình `admin`): giao diện **ẩn** ô, nhưng gọi API trực tiếp thì server **cho phép** bình luận.
  2. Tài khoản **Con cháu bị admin đổi vai trò gia đình thành `elder`**: giao diện **hiện** ô, gửi thì bị 403 (người dùng thấy lỗi khó hiểu).
- Ông bà vẫn thấy dòng gợi ý *"Chưa có bình luận nào — hãy là người đầu tiên!"* dù không thể bình luận.
- `DELETE …/comments/:cid` luôn trả 200 "Đã xoá bình luận" kể cả khi không xoá được gì (người khác gọi), và admin gia đình không gỡ được bình luận không phù hợp của người khác.

## Quyết định cần chủ dự án chốt (mặc định đề xuất in đậm)

| # | Câu hỏi | Lựa chọn |
|---|---|---|
| D6 | "Là ông bà" xác định bằng gì? | **Cả hai: vai trò tài khoản `elder` HOẶC vai trò gia đình `elder` ⇒ không được bình luận** (chặt nhất, không có kẽ hở) · chỉ vai trò gia đình · chỉ vai trò tài khoản |
| D7 | Ông bà có **đọc** được bình luận không? | **Có, chỉ đọc** (ông bà vui khi thấy con cháu bình luận; vẫn thả cảm xúc được) · ẩn cả phần bình luận |
| D8 | Admin gia đình có được xoá bình luận của người khác (kiểm duyệt)? | **Có** (và người bình luận vẫn xoá được của mình) · không |
| D9 | Ông bà có nhận thông báo khi con cháu bình luận kỷ niệm của mình? | **Giữ nguyên (có)** — đây là thông báo "ấm áp", không phải thanh toán/dung lượng |

## Scope (theo mặc định đề xuất)

**Server** (`server/src/routes/memory.ts`)
1. `POST …/comments`: từ chối khi `req.familyRole === 'elder'` **hoặc** `users.role === 'elder'` (tra DB, không tin JWT cũ) — dùng chung một hàm `isElderActor(req)` để nơi khác (thả cảm xúc không đổi) tái sử dụng.
2. `DELETE …/comments/:cid`: trả `404` khi không có dòng nào bị xoá; cho phép **admin gia đình** xoá bình luận của người khác (D8); chặn thành viên thường xoá của người khác bằng `403` có thông điệp rõ.
3. Giữ nguyên `GET …/comments` cho mọi vai trò (D7) — kiểm không trả dữ liệu gia đình khác.
4. OpenAPI: ghi rõ ai bình luận/xoá bình luận được.

**Web** (`web/src/pages/timeline/MemoryDetailPage.tsx`)
5. Điều kiện hiện ô bình luận dùng **cùng quy tắc với server**: `user.role !== 'elder' && currentFamily.my_role !== 'elder'` (hàm tiện ích `canComment(user, family)` ở `web/src/utils`, có test).
6. Với ông bà: không hiện ô viết; danh sách bình luận hiển thị chỉ đọc; thay dòng gợi ý trống bằng *"Chưa có bình luận nào."* (không mời bình luận); thanh "💬 Bình luận" chỉ là số đếm, không nút "Bình luận" kéo xuống ô nhập.
7. Nút **Xoá** ở mỗi bình luận hiện cho: chủ bình luận **và** admin gia đình (D8); trên thiết bị cảm ứng phải **luôn hiện** (hiện chỉ hiện khi rê chuột — `opacity-0 group-hover`, ông bà/điện thoại không bấm được).
8. Xử lý lỗi 403/404 bằng toast thân thiện (không im lặng).

**Test**
9. Server `tests/memoryComments.test.ts` (mới): Con cháu/Bố mẹ bình luận được; ông bà (vai trò gia đình `elder`) 403; ông bà đã **tạo gia đình** (vai trò gia đình `admin`, tài khoản `elder`) 403; người ngoài gia đình 403/404; nội dung rỗng 400; >1000 ký tự bị cắt; thông báo gửi cho người tạo kỷ niệm, **không** gửi khi tự bình luận; xoá: chủ bình luận ✅, admin ✅ (D8), thành viên khác 403, id không tồn tại 404.
10. Web: unit test `canComment` (bảng vai trò) + kiểm thủ công bằng Edge headless với 4 tài khoản (Con cháu, Bố mẹ, Ông bà do con cháu tạo hộ, Ông bà tự tạo gia đình).
11. Cập nhật `docs/workflow/test-flows-by-role.md` (MEM-11/12), `docs/project/requirements.md`.

## Dependencies

Không. Không cần migration.

## Affected Modules

`server/src/routes/memory.ts`, `web/src/pages/timeline/MemoryDetailPage.tsx`, `web/src/utils/` (hàm quyền mới), `docs/api/openapi/openapi.yaml`, tests.

## Acceptance Criteria

- Mọi tổ hợp (vai trò tài khoản × vai trò gia đình) cho cùng kết quả ở giao diện và server; không còn ô nhập hiện ra rồi bị từ chối, hay bị ẩn nhưng API vẫn cho.
- Ông bà đọc được bình luận, thả cảm xúc được, không thấy lời mời bình luận.
- Nút xoá bình luận dùng được trên điện thoại; admin gỡ được bình luận của người khác; xoá không hợp lệ không còn trả 200 giả.
- `tsc`, `npm test`, `npm run build` xanh; test cho toàn bộ ma trận.

## Effort

Khoảng 0,5 ngày.

## Status

IMPLEMENTED (2026-10-08, nhánh `feat/memory-permissions`, theo các lựa chọn đề xuất mặc định đã được chủ dự án đồng ý) — đã kiểm: `tsc`, 429 test, web build, MySQL 8 thật (23 kiểm tra quyền/cascade/dung lượng/thông báo), trình duyệt Edge 5 vai trò + xoá thật. **Chưa deploy** (chờ chủ dự án).
