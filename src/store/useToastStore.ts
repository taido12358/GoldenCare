import {create} from 'zustand';

/**
 * Toast/Snackbar dùng chung toàn app — thay dần `Alert.alert` cho các thông báo
 * KHÔNG cần xác nhận (lưu thành công, gửi thất bại...). Giữ `Alert.alert` cho
 * hành động phá huỷ cần xác nhận (xoá thành viên, xoá sự kiện...) và action-sheet
 * nhiều lựa chọn (chụp ảnh/chọn thư viện) — xem docs/project/ui-ux-upgrade-plan.md
 * mục 3.1 "Toast/Snackbar component mới".
 *
 * Không dùng React Context vì `toast.success(...)` cần gọi được từ bất kỳ đâu
 * (kể cả ngoài component, trong service/catch block) — giống cách `useAuthStore`
 * đã được đọc qua `getState()` ở nơi khác trong app.
 */
export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastState {
  toast: ToastItem | null;
  show: (message: string, variant: ToastVariant) => void;
  hide: () => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>(set => ({
  toast: null,
  show: (message, variant) => set({toast: {id: nextId++, message, variant}}),
  hide: () => set({toast: null}),
}));

/** API gọi trực tiếp — dùng trong screen/service: `toast.success('Đã lưu!')`. */
export const toast = {
  success: (message: string) => useToastStore.getState().show(message, 'success'),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
  info: (message: string) => useToastStore.getState().show(message, 'info'),
  warning: (message: string) => useToastStore.getState().show(message, 'warning'),
};
