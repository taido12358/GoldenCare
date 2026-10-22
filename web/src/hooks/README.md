# web/src/hooks

Custom React hooks cho web app.

## Danh sách hooks

| Hook | Mô tả |
|------|-------|
| `useAppConfig.ts` | Đọc config feature flags từ server |
| `useAvatarUpload.ts` | Upload ảnh đại diện với progress |
| `useCachedState.ts` | State với cache localStorage |
| `useCountUp.ts` | Animation đếm số |
| `useDebouncedValue.ts` | Debounce giá trị input |
| `useGreetingUnreadPolling.ts` | Polling số lời chúc chưa đọc |
| `useHeaderImage.ts` | Quản lý ảnh header trang |
| `useHomeTasks.ts` | Load tasks cho trang chủ |
| `useMountTransition.ts` | Transition animation khi mount/unmount |
| `usePlanGate.ts` | Kiểm tra giới hạn gói dịch vụ |
| `usePolling.ts` | Generic polling helper |
| `usePostLogin.ts` | Xử lý sau khi đăng nhập thành công |
| `useReveal.ts` | Animation reveal khi scroll vào viewport |

## Quy tắc

- Hooks không gọi API trực tiếp — dùng qua `services/`
- Tên bắt đầu bằng `use`
- Không có side effects không được cleanup
