import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/** 'admin' = toàn quyền; 'viewer' = CHỈ XEM (server từ chối mọi thao tác ghi — UI chỉ ẩn nút cho gọn). */
export type AdminRole = 'admin' | 'viewer'

/**
 * Phiên đăng nhập ADMIN — lưu trong sessionStorage (mất khi đóng tab), khoá riêng `gm-admin-auth`,
 * KHÔNG dùng chung `gm-auth` của web người dùng. Token admin sống ngắn (mặc định 60 phút, không
 * refresh dài hạn) nên hết hạn là phải đăng nhập lại.
 */
interface AdminAuthState {
  token: string | null
  email: string | null
  /** Vai trò do SERVER quyết định (đăng nhập/`/auth/me`); null = chưa biết (phiên cũ) → UI coi như chưa được phép thao tác ghi. */
  role: AdminRole | null
  /** Thời điểm hết hạn (ms epoch) — tính từ expires_in server trả về. */
  expiresAt: number | null
  login: (token: string, email: string, expiresInSec: number, role: AdminRole) => void
  setRole: (role: AdminRole) => void
  logout: () => void
}

export const useAdminAuth = create<AdminAuthState>()(
  persist(
    set => ({
      token: null,
      email: null,
      role: null,
      expiresAt: null,
      login: (token, email, expiresInSec, role) => set({ token, email, role, expiresAt: Date.now() + expiresInSec * 1000 }),
      setRole: role => set({ role }),
      logout: () => set({ token: null, email: null, role: null, expiresAt: null }),
    }),
    { name: 'gm-admin-auth', storage: createJSONStorage(() => sessionStorage) },
  ),
)

/** Phiên còn hiệu lực (có token và chưa quá hạn theo đồng hồ trình duyệt). */
export function hasValidAdminSession(): boolean {
  const { token, expiresAt } = useAdminAuth.getState()
  return !!token && !!expiresAt && expiresAt > Date.now()
}
