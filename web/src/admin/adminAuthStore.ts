import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * Phiên đăng nhập ADMIN — lưu trong sessionStorage (mất khi đóng tab), khoá riêng `gm-admin-auth`,
 * KHÔNG dùng chung `gm-auth` của web người dùng. Token admin sống ngắn (mặc định 60 phút, không
 * refresh dài hạn) nên hết hạn là phải đăng nhập lại.
 */
interface AdminAuthState {
  token: string | null
  email: string | null
  /** Thời điểm hết hạn (ms epoch) — tính từ expires_in server trả về. */
  expiresAt: number | null
  login: (token: string, email: string, expiresInSec: number) => void
  logout: () => void
}

export const useAdminAuth = create<AdminAuthState>()(
  persist(
    set => ({
      token: null,
      email: null,
      expiresAt: null,
      login: (token, email, expiresInSec) => set({ token, email, expiresAt: Date.now() + expiresInSec * 1000 }),
      logout: () => set({ token: null, email: null, expiresAt: null }),
    }),
    { name: 'gm-admin-auth', storage: createJSONStorage(() => sessionStorage) },
  ),
)

/** Phiên còn hiệu lực (có token và chưa quá hạn theo đồng hồ trình duyệt). */
export function hasValidAdminSession(): boolean {
  const { token, expiresAt } = useAdminAuth.getState()
  return !!token && !!expiresAt && expiresAt > Date.now()
}
