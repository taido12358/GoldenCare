# TASK-005

## Title

Trung tâm thông báo trong app (Notification Inbox) — Giai đoạn B, mục 5 của kế hoạch nâng cấp UI/UX

## Goal

Có nơi xem lại thông báo trong app (lời chúc, tim, kỷ niệm mới) — trước đây backend có `push_token` nhưng không lưu lịch sử, thông báo bỏ lỡ là mất luôn. Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P0) và mục 6 Giai đoạn B, mục 5.

## Scope

- **DB**: bảng `notifications` mới (`server/migrations/013_notifications.sql`, đồng bộ vào `db/001_schema.sql`) — `user_id, family_id, type, title, body, data (JSON), is_read, created_at`.
- **Backend**:
  - `server/src/utils/notify.ts` — `createNotification()` (nuốt lỗi, không làm hỏng thao tác chính) + `notifyOtherFamilyMembers()` (báo mọi thành viên khác trừ người vừa hành động).
  - `server/src/routes/notification.ts` (mount `/v1/notifications`, chỉ `requireAuth` — thông báo thuộc 1 user, không theo 1 gia đình cụ thể vì user có thể ở nhiều gia đình): `GET /` (danh sách + `unread_count`), `GET /unread-count` (riêng cho badge, nhẹ hơn tải cả danh sách), `POST /:id/read`, `POST /read-all`, `DELETE /:id`.
  - Gắn tạo thông báo vào 2 luồng đã có: gửi lời chúc/tim (`familyGreetingRouter.post('/:fid/greetings')` — phân biệt `type: 'heart'` khi `occasion==='goal_achieved'` (SendHeartScreen), còn lại `type: 'greeting'`) và tạo kỷ niệm (`POST /:fid/memories` → `notifyOtherFamilyMembers`, tất cả thành viên khác kể cả Ông bà — đúng tinh thần sản phẩm "báo Ông/Bà khi có ảnh mới" đã ghi trong `PermissionScreen.tsx`).
- **App di động**: `src/services/notificationService.ts`, `src/components/NotificationBell.tsx` (poll `unread-count` mỗi 60s — chưa có push thật), `src/screens/notifications/NotificationsScreen.tsx`. Gắn bell vào header `GrandchildHomeScreen.tsx` (cạnh avatar). Thêm `Notifications` vào `HomeStackParamList` — **chỉ ở nhánh Con cháu** của `HomeStackNavigator`, không thêm cho Ông bà.
- **Web**: `web/src/services/notificationService.ts`, `web/src/components/NotificationBell.tsx`, `web/src/pages/notifications/NotificationsPage.tsx` (route `/notifications`, trong nhóm `RequireNotElder`). Gắn bell vào `Layout.tsx` (sidebar desktop + header mobile), ẩn khi `user.role==='elder'`.
- **KHÔNG có UI trung tâm thông báo cho Ông bà** — dữ liệu vẫn được ghi cho elder (vô hại, có thể dùng sau) nhưng chưa có màn hình/nút bấm nào lộ ra ở giao diện Ông bà, đúng nguyên tắc mục 3.3 của kế hoạch UI/UX và Rule 05.

## Dependencies

Không thêm dependency mới. Độc lập với TASK-002/003/004 nhưng cùng Giai đoạn B.

## Affected Modules

`server/` (bảng mới + route mới + hook vào 2 route có sẵn), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` trên file mới/sửa: không có lỗi/warning mới (đối chiếu trước/sau bằng `git stash`).
- Gửi lời chúc/tim hoặc tạo kỷ niệm → người nhận/thành viên khác có thêm 1 dòng `notifications` đúng `type`/`data`.
- Bấm vào thông báo → tự đánh dấu đã đọc (optimistic update UI + gọi API), điều hướng đúng theo `type` (`memory` → chi tiết kỷ niệm; `greeting`/`heart` → Trang chủ, vì app chưa có màn hộp thư lời chúc riêng).
- Chuông + màn danh sách **không xuất hiện** ở bất kỳ đâu thuộc giao diện Ông bà.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần, `npm run build` (web) thành công, `eslint` trên file mới/sửa không có lỗi/warning mới (so sánh bằng `git stash`). **Chưa** test với dữ liệu thật (cần DB đã chạy migration 013 + gửi lời chúc/tạo kỷ niệm thật để thấy thông báo xuất hiện) và **chưa** chạy trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P0 mục 5 + Giai đoạn B mục 5 → IMPLEMENTED) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa chạy `npm run migrate` + test với dữ liệu thật, chưa chạy trên thiết bị/trình duyệt).
