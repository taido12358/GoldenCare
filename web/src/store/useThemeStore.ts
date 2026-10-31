import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Lựa chọn "Giao diện tối" (Phụ lục 4 hợp đồng) — chỉ cho con cháu/phụ huynh, ông bà luôn ép sáng
 * (ràng buộc vii, áp ở App.tsx bất kể giá trị lưu ở đây).
 *
 * Tạm lưu trên trình duyệt, tách theo từng người dùng (máy dùng chung giữa ông bà và con cháu vẫn
 * đúng). Hồ sơ người dùng ở server chưa có field cho lựa chọn này — đã ghi vào mục "Cần backend bổ
 * sung" của progress.md; khi có field thì chuyển sang đọc/ghi qua authService.updateProfile.
 */
interface ThemeState {
  darkByUser: Record<string, boolean>
  setDark: (userId: string, on: boolean) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      darkByUser: {},
      setDark: (userId, on) => set(s => ({ darkByUser: { ...s.darkByUser, [userId]: on } })),
    }),
    { name: 'gm-theme' },
  ),
)
