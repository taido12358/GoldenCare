# web/src/admin

Admin panel — giao diện quản trị hệ thống, tách biệt với user app.

## Điểm vào

`web/src/admin/main.tsx` — entry point riêng (Vite multi-page).

Truy cập qua: `admin.goldenmemories.vn` (domain riêng).

## Files chính

| File | Mô tả |
|------|-------|
| `AdminApp.tsx` | Root component admin app |
| `AdminLayout.tsx` | Layout sidebar + header |
| `adminApi.ts` | Admin API client |
| `adminService.ts` | Admin service functions |
| `adminAuthStore.ts` | Auth state cho admin |
| `pages/` | Các trang admin |

## Trang admin

| Trang | Mô tả |
|-------|-------|
| Dashboard | Tổng quan thống kê hệ thống |
| Users | Danh sách người dùng, filter demo |
| Families | Danh sách nhóm gia đình |
| Subscriptions | Gói dịch vụ, doanh thu |
| Greetings | Thống kê lời chúc, thiệp |

## Quyền

Admin chỉ có thể **xem** — không thao tác dữ liệu gia đình.

Xem [ADR-0008](../../docs/decisions/ADR-0008-admin-tach-domain-rieng.md) về quyết định tách admin domain.
