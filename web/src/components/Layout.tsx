import { ReactNode, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'

interface NavItem { to: string; icon: string; label: string; roles?: string[] }

const NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: '🏠', label: 'Trang chủ' },
  { to: '/memories', icon: '📸', label: 'Kỷ niệm' },
  { to: '/calendar', icon: '📅', label: 'Lịch Âm' },
  { to: '/greetings', icon: '💌', label: 'Lời chúc' },
  { to: '/health', icon: '💊', label: 'Sức khỏe' },
  { to: '/settings', icon: '⚙️', label: 'Cài đặt' },
]

interface LayoutProps { children: ReactNode }

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'
  const navItems = NAV_ITEMS.map(item => item.to === '/home' ? { ...item, to: homeUrl } : item)

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      {/* Sidebar — desktop */}
      <aside className="hidden md:flex flex-col w-60 bg-surface border-r border-border flex-shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white text-sm font-bold">G</div>
            <div>
              <p className="font-semibold text-ink text-sm leading-none">Golden Memories</p>
              <p className="text-xs text-muted mt-0.5">{currentFamily?.name ?? 'Chưa có gia đình'}</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors mb-0.5 ${
                  isActive ? 'bg-primary-light text-primary' : 'text-ink-soft hover:bg-bg hover:text-ink'
                }`
              }
            >
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="px-3 py-3 border-t border-border">
          <NavLink to="/settings/profile" className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-bg transition-colors cursor-pointer">
            <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink truncate">{user?.name ?? 'Người dùng'}</p>
              <p className="text-xs text-muted">{user?.role === 'elder' ? 'Ông bà' : 'Con cháu'}</p>
            </div>
          </NavLink>
          <button onClick={handleLogout} className="mt-1 w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-danger hover:bg-danger-light transition-colors">
            <span>🚪</span> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-surface flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-5 border-b border-border flex items-center justify-between">
              <p className="font-semibold text-ink">Golden Memories</p>
              <button onClick={() => setMobileOpen(false)} className="text-muted"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            <nav className="flex-1 py-3 px-2">
              {navItems.map(item => (
                <NavLink key={item.to} to={item.to} onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium mb-0.5 transition-colors ${isActive ? 'bg-primary-light text-primary' : 'text-ink-soft hover:bg-bg'}`}>
                  <span className="text-lg">{item.icon}</span>{item.label}
                </NavLink>
              ))}
            </nav>
            <div className="px-3 py-3 border-t border-border">
              <div className="flex items-center gap-3 px-3 py-2 mb-1">
                <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
                <p className="text-sm font-medium text-ink truncate">{user?.name ?? 'Người dùng'}</p>
              </div>
              <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-danger hover:bg-danger-light">
                <span>🚪</span> Đăng xuất
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-surface border-b border-border flex-shrink-0">
          <button onClick={() => setMobileOpen(true)} className="text-ink-soft">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <p className="font-semibold text-ink">Golden Memories</p>
          <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
        </header>

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
