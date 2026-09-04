# TASK-011

## Title

Insight nhắc gắn kết gia đình — Giai đoạn D, mục 13 của kế hoạch nâng cấp UI/UX

## Goal

Nhắc nhẹ admin gia đình khi có con cháu lâu chưa mở app/gửi lời chúc — đúng tinh thần sản phẩm kết nối gia đình nhiều thế hệ, không phán xét. Theo [`../../docs/project/ui-ux-upgrade-plan.md`](../../docs/project/ui-ux-upgrade-plan.md) mục 5 (P2) và mục 6 Giai đoạn D, mục 13.

## Scope

- **Backend** (`server/src/routes/family.ts`): `GET /:fid/engagement-insight`, gắn `requireFamilyRole('admin')` (middleware có sẵn) — **chỉ admin CHÍNH gia đình đó** xem được, không phải admin hệ thống. Tính trực tiếp lúc gọi API (không cần cron/job định kỳ riêng — dữ liệu nguồn (`users.last_active_at`, `greetings.created_at`) đã có sẵn, tính theo yêu cầu là đủ nhanh với quy mô 1 gia đình):
  - Chỉ xét thành viên vai trò `admin`/`member` (con cháu) — **không xét Ông bà** (không phải đối tượng "cần nhắc gửi lời chúc").
  - `days_since_active` = số ngày từ `users.last_active_at`; `days_since_greeting` = số ngày từ lần gửi lời chúc gần nhất (`MAX(greetings.created_at)` theo `sender_id`).
  - `needs_attention = true` khi > 14 ngày chưa mở app **hoặc** > 30 ngày chưa gửi lời chúc (hoặc chưa từng có dữ liệu — `null`).
- **Web**: `familyService.getEngagementInsight()`, `web/src/components/EngagementInsightCard.tsx` (tự fetch, tự ẩn nếu không ai cần nhắc). Gắn vào `MemberManagementPage.tsx`, chỉ hiện khi `isAdmin` (theo `currentFamily.my_role`).
- **App di động**: `familyService.getEngagementInsight()`, `src/components/EngagementInsightCard.tsx` (cùng pattern). Gắn vào `MemberManagementScreen.tsx`, chỉ hiện khi `isAdmin` (theo `myRole` từ `useFamilyStore`).

## Dependencies

Không thêm dependency mới. Không cần bảng mới (dùng dữ liệu đã có ở `users`/`greetings`).

## Affected Modules

`server/` (route mới), `src/` (app di động), `web/` (web app).

## Acceptance Criteria

- `npx tsc --noEmit` sạch ở `server/`, root (`src/`), và `web/`.
- `npm run build` (web) chạy sạch.
- `npx eslint` (app) trên file mới/sửa: không có lỗi/warning mới.
- Thành viên KHÔNG phải admin gọi endpoint → 403 (đúng hành vi `requireFamilyRole('admin')` có sẵn).
- Ông bà không xuất hiện trong danh sách nhắc (chỉ tính `admin`/`member`).
- Thẻ tự ẩn hoàn toàn (không hiện khung rỗng) khi không có ai `needs_attention`.

## Testing

Đã chạy: `tsc --noEmit` sạch cả 3 phần, `npm run build` (web) thành công, `eslint` (app) trên file mới/sửa không có lỗi/warning mới (3 warning `no-void` còn lại trong `MemberManagementScreen.tsx` đã có từ trước, không liên quan thay đổi này). **Chưa** test với dữ liệu thật (cần nhiều tài khoản với `last_active_at`/lịch sử lời chúc khác nhau để thấy đúng danh sách) và **chưa** chạy trên thiết bị/trình duyệt thật.

## Documentation

Đã cập nhật `docs/project/ui-ux-upgrade-plan.md` (P2 mục 5 + Giai đoạn D mục 13 → IMPLEMENTED phần insight) và `tasks/state/current-state.md`.

## Status

IMPLEMENTED — code đã viết, type-check/lint/build sạch. Chưa VERIFIED (chưa test với dữ liệu thật nhiều tài khoản, chưa chạy trên thiết bị/trình duyệt).
