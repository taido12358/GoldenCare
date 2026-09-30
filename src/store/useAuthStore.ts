import {create} from 'zustand';
import {createJSONStorage, persist} from 'zustand/middleware';
import {zustandStorage} from './storage';
import type {UserRole} from '../services/authService';

interface User {
  id: string;
  name: string | null;
  phone: string | null;
  email?: string | null;
  avatar_url?: string | null;
  birth_date?: string | null;
  role: UserRole | null;
  font_size: 'normal' | 'large' | 'x-large';
  // Chia sẻ sức khỏe (ADR-0010/0012) — mỗi người tự bật/tắt cho CHÍNH MÌNH, không phụ thuộc role.
  share_health?: boolean;
  health_consent_at?: string | null;
  // 'family' (mặc định) = chỉ nhánh mình xem được; 'group' = cả dòng họ (ADR-0012).
  health_share_scope?: 'family' | 'group';
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  /** true cho tới khi persist nạp xong từ MMKV — tránh nháy màn hình. */
  hasHydrated: boolean;
  login: (user: User, accessToken: string, refreshToken: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: Partial<User>) => void;
  logout: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    set => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      hasHydrated: false,
      login: (user, accessToken, refreshToken) =>
        set({user, accessToken, refreshToken, isAuthenticated: true}),
      setTokens: (accessToken, refreshToken) => set({accessToken, refreshToken}),
      setUser: userData =>
        set(state => ({
          user: state.user ? {...state.user, ...userData} : null,
        })),
      logout: () =>
        set({user: null, accessToken: null, refreshToken: null, isAuthenticated: false}),
      setHasHydrated: value => set({hasHydrated: value}),
    }),
    {
      name: 'auth-store',
      storage: createJSONStorage(() => zustandStorage),
      // Chỉ persist dữ liệu phiên đăng nhập, không persist cờ hydrate.
      partialize: state => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => state => state?.setHasHydrated(true),
    },
  ),
);
