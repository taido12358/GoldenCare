import { ReactNode, useCallback, useMemo, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { RightPanelContext } from './RightPanel'
import { ROLES } from '../config/constants'

interface NavItem { to: string; icon: IconName; label: string; roles?: string[] }

// Icon theo Figma (bộ Phosphor): Trang chủ = layout, Lịch = calendar, Kỷ niệm = calendar-heart,
// Lời chúc = chat, Sức khỏe = heartbeat, Cài đặt = gear.
const NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: 'layout', label: 'Trang chủ' },
  { to: '/family-group', icon: 'users', label: 'Dòng họ' },
  { to: '/calendar', icon: 'calendar', label: 'Lịch' },
  { to: '/memories', icon: 'calendar-heart', label: 'Kỷ niệm' },
  { to: '/greetings', icon: 'mail-heart', label: 'Lời chúc' },
  { to: '/health', icon: 'heart-pulse', label: 'Sức khỏe' },
  { to: '/settings', icon: 'settings', label: 'Cài đặt' },
]

interface LayoutProps { children: ReactNode }

/**
 * Khung ứng dụng theo Figma (frame 1440 px): sidebar cam 180 px · vùng nội dung giữa (nền #F3F3F3)
 * · panel phải hồng đào 316 px (chỉ từ breakpoint `xl`). Dưới `md` sidebar thành ngăn kéo.
 */
export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [custom, setCustomState] = useState(false)
  const openSearch = useSearchModalStore(s => s.open)
  const setCustom = useCallback((v: boolean) => setCustomState(v), [])
  const panelCtx = useMemo(() => ({ slot, setCustom }), [slot, setCustom])

  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'
  const navItems = NAV_ITEMS
    // NavItem.roles trước đây được khai báo nhưng không bao giờ dùng để lọc — áp dụng lại đúng vai trò.
    .filter(item => !item.roles || (user?.role && item.roles.includes(user.role)))
    .map(item => (item.to === '/home' ? { ...item, to: homeUrl } : item))

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  const roleLabel = ROLES[user?.role ?? 'grandchild'].label

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto pt-10 pl-[18px] space-y-[30px]" aria-label="Điều hướng chính">
      {navItems.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-[13px] h-[48px] pl-[26px] pr-3 rounded-l-[23px] text-sm font-semibold transition-colors duration-200 ${
              isActive ? 'bg-surface text-primary' : 'text-warm-200 hover:text-white'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon name={item.icon} size={24} weight={isActive ? 'fill' : 'regular'} />
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <RightPanelContext.Provider value={panelCtx}>
      <div className="flex h-screen bg-bg overflow-hidden">
        {/* Sidebar — desktop */}
        <aside className="hidden md:flex flex-col w-[180px] bg-primary flex-shrink-0 relative z-20">
          <div className="pt-8 pl-[26px] pr-3 flex items-center gap-2.5 min-w-0">
            <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
            <p className="text-[11px] leading-tight font-semibold text-white min-w-0">
              Golden<br />Memories
            </p>
          </div>
          {renderNav()}
          {/* Khi panel phải ẩn (dưới xl) thì đăng xuất đặt ở đây */}
          <div className="xl:hidden px-[26px] pb-6 space-y-2">
            <button onClick={handleLogout} className="flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors">
              <Icon name="logout" size={20} /> Đăng xuất
            </button>
          </div>
        </aside>

        {/* Ngăn kéo — mobile */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMobileOpen(false)}>
            <div className="absolute inset-0 bg-ink/50 animate-fade-in" />
            <aside
              className="absolute left-0 top-0 bottom-0 w-[220px] bg-primary flex flex-col animate-slide-right"
              onClick={e => e.stopPropagation()}
            >
              <div className="pt-6 pl-[26px] pr-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
                  <p className="text-[11px] leading-tight font-semibold text-white">Golden<br />Memories</p>
                </div>
                <button onClick={() => setMobileOpen(false)} className="text-white/80 hover:text-white p-1" aria-label="Đóng menu">
                  <Icon name="x" size={22} />
                </button>
              </div>
              {renderNav(() => setMobileOpen(false))}
              <div className="px-[26px] pb-6 space-y-3">
                <div className="flex items-center gap-2.5 text-white">
                  <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{user?.name ?? 'Người dùng'}</p>
                    <p className="text-xs text-warm-200">{roleLabel}</p>
                  </div>
                </div>
                <button onClick={handleLogout} className="flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors">
                  <Icon name="logout" size={20} /> Đăng xuất
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Nội dung giữa */}
        <div className="flex-1 flex flex-col overflow-hidden relative z-10 min-w-0">
          {/* Header mobile */}
          <header className="md:hidden flex items-center justify-between px-4 py-3 bg-surface border-b border-border flex-shrink-0 relative z-20">
            <button onClick={() => setMobileOpen(true)} className="text-ink-soft p-1.5 rounded-xl active:scale-90 transition-transform" aria-label="Mở menu">
              <Icon name="menu" size={24} />
            </button>
            <p className="font-semibold text-primary text-base tracking-tight">Golden Memories</p>
            <div className="flex items-center gap-1.5">
              {user?.role !== 'elder' && (
                <>
                  <button onClick={openSearch} className="p-1.5 text-ink-soft rounded-xl active:scale-90 transition-transform" aria-label="Tìm kiếm">
                    <Icon name="search" size={20} />
                  </button>
                  <NotificationBell />
                </>
              )}
              <NavLink to="/settings/profile">
                <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
              </NavLink>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto focus:outline-none">
            {children}
          </main>
        </div>

        {/* Panel phải — Figma: cam 20% (= hồng đào), rộng 316px */}
        <aside className="hidden xl:flex flex-col w-[316px] bg-primary-light flex-shrink-0 relative z-10 overflow-y-auto">
          <div className="flex items-center justify-between px-[31px] pt-[41px] pb-2 flex-shrink-0">
            <button onClick={handleLogout} className="flex items-center gap-[10px] text-primary text-sm font-semibold hover:text-primary-dark transition-colors">
              <Icon name="logout" size={18} weight="bold" /> Đăng xuất
            </button>
            {user?.role !== 'elder' && <NotificationBell />}
          </div>
          <div className="flex-1 px-[31px] pb-8">
            {!custom && (
              <div className="flex flex-col items-center text-center pt-4">
                <div className="w-[130px] h-[130px] rounded-[15px] bg-primary text-primary-light flex items-center justify-center overflow-hidden mb-4">
                  {user?.avatar_url
                    ? <img src={user.avatar_url} alt={user?.name ?? ''} className="w-full h-full object-cover" />
                    : <Icon name="user" size={56} weight="fill" />}
                </div>
                <p className="text-lg font-semibold text-ink">{user?.name ?? 'Người dùng'}</p>
                <p className="text-sm font-medium text-primary mt-1">{roleLabel}</p>
                {currentFamily && <p className="text-xs font-medium text-ink-soft mt-1">{currentFamily.name}</p>}
              </div>
            )}
            <div ref={setSlot} />
          </div>
        </aside>
      </div>
    </RightPanelContext.Provider>
  )
}
