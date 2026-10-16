import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { cardApi, session } from './api'
import { PageLoader } from '../components/Spinner'

interface CardUser { id: string; name?: string; email?: string | null }

interface SessionValue {
  /** undefined = đang kiểm tra; null = chưa đăng nhập. */
  user: CardUser | null | undefined
  /** Gọi sau khi vừa lưu token mới để nạp lại thông tin người dùng. */
  refresh: () => Promise<void>
  logout: () => void
}

const Ctx = createContext<SessionValue>({ user: null, refresh: async () => {}, logout: () => {} })
export const useSession = () => useContext(Ctx)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CardUser | null | undefined>(session.has() ? undefined : null)

  const refresh = useCallback(async () => {
    if (!session.has()) { setUser(null); return }
    try {
      setUser(await cardApi.me())
    } catch (e) {
      const status = (e as { response?: { status?: number } }).response?.status
      // Chỉ bỏ phiên khi server từ chối token; lỗi mạng thì giữ nguyên để người dùng thử lại.
      if (status === 401 || status === 403) { session.clear(); setUser(null) } else setUser(prev => prev ?? null)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const value = useMemo<SessionValue>(() => ({
    user, refresh, logout: () => { session.clear(); setUser(null) },
  }), [user, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Bọc các trang cần đăng nhập; chưa đăng nhập thì chuyển sang /dang-nhap rồi quay lại đúng trang. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const location = useLocation()
  if (user === undefined) return <div className="flex h-[60vh] items-center justify-center"><PageLoader /></div>
  if (!user) return <Navigate to="/dang-nhap" state={{ from: location.pathname }} replace />
  return <>{children}</>
}
