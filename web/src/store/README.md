# web/src/store

Zustand stores — global state management.

## Danh sách stores

| File | State |
|------|-------|
| `useAuthStore.ts` | User hiện tại, token, trạng thái auth |
| `useFamilyStore.ts` | Nhóm gia đình đang chọn, danh sách thành viên |
| `useGreetingUnreadStore.ts` | Số lời chúc chưa đọc (badge) |
| `useHeaderStore.ts` | Ảnh/title header của trang hiện tại |
| `useNotificationStore.ts` | Danh sách thông báo, unread count |
| `useSearchModalStore.ts` | State modal tìm kiếm toàn cục |
| `useToastStore.ts` | Queue toast notifications |

## Nguyên tắc

- Chỉ dùng Zustand, không dùng Redux hay Context cho global state
- Mỗi store có slice riêng, không có "god store"
- Gọi API trong `services/`, không trong store actions
- Xem [ADR-0004](../../docs/decisions/ADR-0004-zustand-over-redux-context.md) để hiểu quyết định chọn Zustand
