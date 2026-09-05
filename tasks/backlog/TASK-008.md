# TASK-008

## Title

Bình luận + thả tim trên từng kỷ niệm — Giai đoạn C, mục 8 của kế hoạch nâng cấp UI/UX (phần "bình luận/thả tim")

## Goal

Tăng tương tác nhiều thế hệ ngoài lời chúc — con cháu bình luận qua lại dưới 1 kỷ niệm, cả nhà (kể cả Ông bà) thả tim cho kỷ niệm. Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P1) và mục 6 Giai đoạn C, mục 8.

## Scope

- **DB**: `server/migrations/014_memory_comments.sql` (đồng bộ `db/001_schema.sql`) — bảng `memory_comments` (1 kỷ niệm nhiều bình luận) và `memory_reactions` (PRIMARY KEY kép `(memory_id, user_id)` — 1 người chỉ 1 cảm xúc/kỷ niệm, bấm lại cùng cảm xúc để bỏ).
- **Backend** (`server/src/routes/memory.ts`):
  - `GET /:fid/memories/:mid` (đã có) nay trả thêm `comment_count`, `reaction_count`, `user_reaction`.
  - `GET /:fid/memories/:mid/comments`, `POST /:fid/memories/:mid/comments` (báo cho **chính người tạo kỷ niệm** qua `createNotification` type `'comment'` mới — không báo cả gia đình, tránh spam khi nhiều người bình luận qua lại), `DELETE /:fid/memories/:mid/comments/:cid` (chỉ chính người bình luận xoá được).
  - `POST /:fid/memories/:mid/reaction` — toggle (`ON DUPLICATE KEY UPDATE`), báo cho người tạo kỷ niệm khi có cảm xúc MỚI (type `'heart'`, không báo khi bỏ cảm xúc).
  - `server/src/utils/notify.ts`: `NotificationType` thêm `'comment'`.
- **App di động + Web**: `memoryService` thêm `getComments/addComment/deleteComment/toggleReaction`, `MemoryDetail` thêm 3 trường ở trên. UI ở `MemoryDetailScreen.tsx`/`MemoryDetailPage.tsx`:
  - Nút thả tim (🤍/❤️ + số lượng) — **hiện cho cả 2 vai** (giống nút tim đã có sẵn ở `SendHeartScreen`/`PhotoViewer` — 1 chạm, đúng tinh thần Rule 05).
  - Danh sách bình luận + ô nhập — **chỉ Con cháu** (Ông bà ngại gõ chữ theo đúng định hướng sản phẩm đã ghi trong `PermissionScreen.tsx`; chỉ có nút thả tim cho Ông bà).
  - `notificationService`/`NotificationsScreen.tsx`/`NotificationsPage.tsx`: thêm icon 💬 cho type `'comment'`; sửa lại điều hướng khi bấm thông báo — kiểm tra `data.memory_id` có mặt (đúng cho cả `memory`/`comment`/`heart`-trên-kỷ-niệm) thay vì chỉ dựa vào `type==='memory'` như cũ.

## Chưa làm (để lại cho lượt sau)

- **Video ngắn trong Timeline** (phần còn lại của mục 8 trong kế hoạch) — cần thiết kế kỹ trước khi code: giới hạn thời lượng/dung lượng, nén video (chưa có thư viện nén video nào cài sẵn, khác ảnh), tính vào quota lưu trữ hiện có (`subscriptions.storage_used_bytes`), có thể cần bảng riêng hoặc mở rộng `photos`. Rủi ro/khối lượng công việc lớn hơn nhiều so với phần bình luận/thả tim — tách task riêng khi được duyệt.

## Dependencies

Không thêm dependency mới.

## Affected Modules

`server/` (bảng mới + route mới), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` (app) trên file mới/sửa: không có lỗi/warning mới.
- Bấm thả tim 2 lần liên tiếp → bật rồi tắt (toggle đúng), số lượng cập nhật đúng.
- Bình luận của người khác không xoá được (chỉ nút Xoá hiện với bình luận của chính mình trên web; app chưa có nút xoá bình luận trong bản này — chỉ xem/gửi).
- Bình luận/thả tim kỷ niệm của chính mình → **không** tự nhận thông báo (chỉ người khác thao tác mới báo cho chủ kỷ niệm).
- Màn hình Ông bà: không thấy ô nhập bình luận hay danh sách bình luận, chỉ thấy nút thả tim.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần, `npm run build` (web) thành công, `eslint` (app) trên file mới/sửa không có lỗi/warning mới (`npm run lint` ở web có ~3850 warning "Missing semicolon" nhưng đã xác nhận đây là baseline có sẵn từ trước — pre/post diff chỉ +63 warning tỉ lệ thuận với dung lượng code mới, tất cả cùng loại "semi" do cấu hình eslint web không khớp phong cách "không chấm phẩy" thật sự của codebase; không phải lỗi mới phát sinh). **Chưa** test với dữ liệu thật (bình luận/thả tim thật, xem thông báo có đúng người nhận) và **chưa** chạy trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P1 mục 5 + Giai đoạn C mục 8 → IMPLEMENTED một phần) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa test với dữ liệu thật, chưa chạy trên thiết bị/trình duyệt). Phần "video ngắn" của mục 8 CHƯA làm — xem mục "Chưa làm" ở trên.
