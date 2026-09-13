import { ReactNode, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'

interface NavItem { to: string; icon: IconName; label: string; roles?: string[] }

const NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: 'home', label: 'Trang chủ' },
  { to: '/calendar', icon: 'calendar', label: 'Lịch Âm' },
  { to: '/memories', icon: 'image', label: 'Kỷ niệm' },
  { to: '/greetings', icon: 'mail-heart', label: 'Lời chúc' },
  { to: '/health', icon: 'heart-pulse', label: 'Sức khỏe' },
  { to: '/settings', icon: 'settings', label: 'Cài đặt' },
]

interface LayoutProps { children: ReactNode }

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const openSearch = useSearchModalStore(s => s.open)

  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'
  const navItems = [
    ...NAV_ITEMS
      // NavItem.roles trước đây được khai báo nhưng không bao giờ dùng để lọc — mọi mục hiện ra
      // cho mọi role kể cả khi được đánh dấu roles. Áp dụng lại đúng vai trò của nó ở đây.
      .filter(item => !item.roles || (user?.role && item.roles.includes(user.role)))
      .map(item => (item.to === '/home' ? { ...item, to: homeUrl } : item)),
    // Quản trị hệ thống — hiện với is_admin (đầy đủ quyền) hoặc can_view_reports (chỉ xem báo cáo)
    ...(user?.is_admin || user?.can_view_reports ? [{ to: '/admin', icon: 'shield' as IconName, label: 'Quản trị' }] : []),
  ]

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-wood overflow-hidden">
      {/* Sidebar — desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-wood-soft border-r border-border/80 flex-shrink-0 shadow-sm relative z-20">
        {/* Logo */}
        <div className="px-6 py-6 border-b border-border/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <Logo sizeClass="w-10 h-10" boxClass="text-base animate-pulse-subtle" />
              <div className="min-w-0">
                <p className="font-display font-bold text-ink text-base tracking-tight leading-none text-gradient-primary">Golden Memories</p>
                <p className="text-xs font-medium text-muted mt-1 truncate max-w-[130px]">{currentFamily?.name ?? 'Chưa có gia đình'}</p>
              </div>
            </div>
            {user?.role !== 'elder' && (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={openSearch}
                  className="p-2 rounded-xl text-ink-soft hover:bg-primary-light/40 hover:text-primary active:scale-90 transition-[background-color,color,transform]"
                  aria-label="Tìm kiếm (⌘K)"
                  title="Tìm kiếm (⌘K)"
                >
                  <Icon name="search" size={19} />
                </button>
                <NotificationBell />
              </div>
            )}
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-1">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-sweep group flex items-center gap-3.5 pl-5 pr-4 py-3 rounded-2xl text-sm font-semibold transition-[background-color,color,box-shadow] duration-200 ${
                  isActive
                    ? 'is-active bg-primary-light text-primary shadow-sm shadow-primary/5'
                    : 'text-ink-soft hover:bg-primary-light/40 hover:text-ink'
                }`
              }
            >
              <Icon name={item.icon} size={20} className="transition-transform duration-200 group-hover:scale-110" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t border-border/60 bg-warm-100/50 dark:bg-[#342819]/50">
          <NavLink to="/settings/profile" className="flex items-center gap-3.5 px-4 py-2.5 rounded-2xl hover:bg-white dark:hover:bg-[#342819] hover:shadow-sm border border-transparent hover:border-border/50 transition-[background-color,box-shadow,border-color] duration-200 cursor-pointer mb-2">
            <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-ink truncate leading-tight">{user?.name ?? 'Người dùng'}</p>
              <p className="text-xs text-muted mt-0.5 font-medium">{user?.role === 'elder' ? '👴 Ông bà' : '🧑 Con cháu'}</p>
            </div>
          </NavLink>
          <button 
            onClick={handleLogout} 
            className="w-full flex items-center gap-3.5 px-4 py-2.5 rounded-2xl text-sm font-semibold text-danger hover:bg-danger-light active:scale-95 transition-[background-color,transform] duration-200"
          >
            <Icon name="logout" size={19} /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm animate-fade-in" />
          <aside
            className="absolute left-0 top-0 bottom-0 w-72 bg-wood-soft flex flex-col shadow-lg border-r border-border/50 animate-slide-right"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 py-6 border-b border-border/60 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
                <p className="font-display font-bold text-ink text-gradient-primary">Golden Memories</p>
              </div>
              <button onClick={() => setMobileOpen(false)} className="text-muted hover:text-ink p-1 bg-warm-100 dark:bg-[#342819] rounded-xl active:scale-90 transition-[background-color,color,transform]">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
              {navItems.map(item => (
                <NavLink key={item.to} to={item.to} onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => `nav-sweep flex items-center gap-3.5 pl-5 pr-4 py-3 rounded-2xl text-sm font-semibold transition-[background-color,color] duration-200 ${isActive ? 'is-active bg-primary-light text-primary' : 'text-ink-soft hover:bg-primary-light/40'}`}>
                  <Icon name={item.icon} size={20} />{item.label}
                </NavLink>
              ))}
            </nav>
            <div className="px-3 py-4 border-t border-border/60 bg-warm-100/50 dark:bg-[#342819]/50">
              <div className="flex items-center gap-3.5 px-4 py-2.5 mb-2">
                <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
                <div>
                  <p className="text-sm font-bold text-ink truncate leading-tight">{user?.name ?? 'Người dùng'}</p>
                  <p className="text-xs text-muted font-medium mt-0.5">{user?.role === 'elder' ? '👴 Ông bà' : '🧑 Con cháu'}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3.5 px-4 py-2.5 rounded-2xl text-sm font-semibold text-danger hover:bg-danger-light active:scale-95 transition-[background-color,transform]"
              >
                <Icon name="logout" size={19} /> Đăng xuất
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden relative z-10">
        {/* Mobile header */}
        <header className="md:hidden flex items-center justify-between px-5 py-4 bg-surface/80 backdrop-blur-md border-b border-border/60 flex-shrink-0 relative z-20">
          <button onClick={() => setMobileOpen(true)} className="text-ink-soft p-1.5 hover:bg-warm-100 dark:hover:bg-[#342819] rounded-xl active:scale-90 transition-[background-color,transform]">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <p className="font-display font-bold text-ink text-base tracking-tight text-gradient-primary">Golden Memories</p>
          <div className="flex items-center gap-1.5">
            {user?.role !== 'elder' && (
              <>
                <button onClick={openSearch} className="p-1.5 text-ink-soft hover:bg-warm-100 dark:hover:bg-[#342819] rounded-xl active:scale-90 transition-[background-color,transform]" aria-label="Tìm kiếm">
                  <Icon name="search" size={18} />
                </button>
                <NotificationBell />
              </>
            )}
            <NavLink to="/settings/profile">
              <Avatar src={user?.avatar_url} name={user?.name} size="sm" className="hover:ring-2 hover:ring-primary/20 transition-shadow" />
            </NavLink>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
