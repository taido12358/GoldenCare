import { create } from 'zustand'

/**
 * Toast dùng chung toàn web app — thay dần `alert()` cho các thông báo KHÔNG
 * cần xác nhận (lưu thất bại, tải lên lỗi...). Giữ `window.confirm`/dialog xác
 * nhận riêng cho hành động phá huỷ (xoá thành viên, xoá thuốc...) — xem
 * docs/project/ui-ux-upgrade-plan.md mục 3.2 "Thay toast tự chế/alert() bằng
 * 1 hệ Toast chuẩn".
 *
 * Không dùng React Context vì cần gọi `toast.error(...)` từ bất kỳ đâu (kể cả
 * trong `catch` của 1 service, ngoài component) — cùng cách `useAuthStore`
 * đã được đọc qua `getState()` ở nơi khác trong web app.
 */
export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

interface ToastState {
  toasts: ToastItem[]
  show: (message: string, variant: ToastVariant) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (message, variant) =>
    set((s) => ({ toasts: [...s.toasts, { id: nextId++, message, variant }] })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** API gọi trực tiếp — dùng trong page/service: `toast.error('Tải lên thất bại')`. */
export const toast = {
  success: (message: string) => useToastStore.getState().show(message, 'success'),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
  info: (message: string) => useToastStore.getState().show(message, 'info'),
  warning: (message: string) => useToastStore.getState().show(message, 'warning'),
}
