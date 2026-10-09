import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '../services/authService'
import { clearPageCache } from '../utils/pageCache'

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  login: (user: User, accessToken: string, refreshToken: string) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  setUser: (user: Partial<User>) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    set => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      // Đăng nhập/đăng xuất đều xoá bộ nhớ đệm trang — dữ liệu của người trước không được hiện cho người sau.
      login: (user, accessToken, refreshToken) => { clearPageCache(); set({ user, accessToken, refreshToken, isAuthenticated: true }) },
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: userData => set(state => ({ user: state.user ? { ...state.user, ...userData } : null })),
      logout: () => { clearPageCache(); set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false }) },
    }),
    {
      name: 'gm-auth',
      partialize: state => ({ user: state.user, accessToken: state.accessToken, refreshToken: state.refreshToken, isAuthenticated: state.isAuthenticated }),
    },
  ),
)

// Đồng bộ đăng xuất/đăng nhập giữa các tab: tab khác ghi localStorage → nạp lại state ở tab này
// (zustand persist không tự lắng nghe sự kiện 'storage'). Trước đây đăng xuất ở tab A, tab B vẫn
// giữ token cũ đến khi tải lại trang.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key === 'gm-auth') void useAuthStore.persist.rehydrate()
  })
}
