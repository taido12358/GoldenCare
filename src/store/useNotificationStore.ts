import {create} from 'zustand';

/**
 * Số thông báo chưa đọc dùng chung giữa NotificationBell (chuông ở GrandchildHomeScreen) và
 * NotificationsScreen (màn danh sách) — trước đây mỗi nơi tự giữ state cục bộ riêng, không đồng
 * bộ: đọc/đánh dấu tất cả đã đọc ở NotificationsScreen không hề báo cho NotificationBell, badge vẫn
 * hiện số cũ tới tận lượt poll 60s kế tiếp (cùng lỗi đã sửa ở web NotificationBell.tsx/
 * NotificationsPage.tsx, xem web/src/store/useNotificationStore.ts). Đưa `unread` vào store dùng
 * chung để cả 2 nơi tự động khớp nhau ngay khi 1 trong 2 thay đổi.
 */
interface NotificationState {
  unread: number;
  setUnread: (n: number) => void;
  decrementUnread: (by?: number) => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  unread: 0,
  setUnread: (n) => set({unread: Math.max(0, n)}),
  decrementUnread: (by = 1) => set({unread: Math.max(0, get().unread - by)}),
}));
