import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePreference = 'light' | 'dark'

interface ThemeState {
  preference: ThemePreference
  toggle: () => void
}

/**
 * Lựa chọn dark mode của Con cháu — lưu localStorage, áp dụng thật ở App.tsx (gắn/gỡ
 * class `.dark` trên `<html>`). CHỈ là lựa chọn thẩm mỹ — không liên quan gì tới dữ
 * liệu/quyền. Ông bà luôn bị ép giao diện sáng bất kể `preference` đã lưu là gì (xem
 * App.tsx — đọc `useAuthStore` khi áp class, không chỉ đọc store này), theo đúng
 * Rule/05-ux-ong-ba.md — quan trọng trên thiết bị dùng chung, tránh rớt cờ dark mode
 * của Con cháu sang phiên đăng nhập Ông bà kế tiếp trên cùng trình duyệt.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      preference: 'light',
      toggle: () => set({preference: get().preference === 'dark' ? 'light' : 'dark'}),
    }),
    {name: 'gm-theme'},
  ),
)
