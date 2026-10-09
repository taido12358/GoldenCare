import { ReactNode, useCallback, useMemo, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useNotificationStore } from '../store/useNotificationStore'
import { useGreetingUnreadStore } from '../store/useGreetingUnreadStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { RightPanelContext } from './RightPanel'
import { ROLES } from '../config/constants'
import { useAppConfig } from '../hooks/useAppConfig'

interface NavItem { to: string; icon: IconName; label: string; roles?: string[]; /** chỉ hiện khi cờ tính năng này bật (GET /auth/config) */ flag?: 'family_tree' }

// Icon theo Figma (bộ Phosphor): Trang chủ = layout, Lịch = calendar, Kỷ niệm = calendar-heart,
// Lời chúc = chat, Sức khỏe = heartbeat, Cài đặt = gear.
const NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: 'layout', label: 'Trang chủ' },
  { to: '/family-group', icon: 'users', label: 'Dòng họ' },
  { to: '/family-tree', icon: 'share', label: 'Cây dòng họ', flag: 'family_tree' },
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

  const appConfig = useAppConfig()
  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'
  const navItems = NAV_ITEMS
    // NavItem.roles trước đây được khai báo nhưng không bao giờ dùng để lọc — áp dụng lại đúng vai trò.
    .filter(item => !item.roles || (user?.role && item.roles.includes(user.role)))
    .filter(item => !item.flag || !!appConfig?.[item.flag])
    .map(item => (item.to === '/home' ? { ...item, to: homeUrl } : item))

  const greetingUnread = useGreetingUnreadStore(s => s.count)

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
              <span className="flex-1">{item.label}</span>
              {item.to === '/greetings' && greetingUnread > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-primary text-[10px] font-extrabold flex items-center justify-center flex-shrink-0">
                  {greetingUnread > 9 ? '9+' : greetingUnread}
                </span>
              )}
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

          <main className="flex-1 overflow-y-auto focus:outline-none md:pb-0" style={{ paddingBottom: 'max(64px, calc(64px + env(safe-area-inset-bottom)))' }}>
            {children}
          </main>

          {/* Bottom nav — mobile only, thay thế cho drawer navigation */}
          <BottomNav navItems={navItems} homeUrl={homeUrl} />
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

/* ── Bottom navigation bar (mobile only) ──
   Hiển thị 5 mục quan trọng nhất để di chuyển nhanh mà không cần mở drawer.
   Ẩn hoàn toàn trên md+ (sidebar thay thế). Người thân vẫn không thấy (sidebar của họ
   dùng cùng navItems sau khi lọc role). */
function BottomNav({ navItems, homeUrl }: { navItems: NavItem[]; homeUrl: string }) {
  const unread = useNotificationStore(s => s.unread)
  const greetingUnread = useGreetingUnreadStore(s => s.count)
  // Chọn 5 mục ưu tiên cao nhất cho bottom nav: Trang chủ, Lịch, Kỷ niệm, Lời chúc, Cài đặt
  const PRIORITY = [homeUrl, '/home', '/elder-home', '/calendar', '/memories', '/greetings', '/health', '/settings']
  const items = [...navItems]
    .sort((a, b) => {
      const ai = PRIORITY.indexOf(a.to)
      const bi = PRIORITY.indexOf(b.to)
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    })
    .slice(0, 5)

  if (items.length === 0) return null

  return (
    <nav
      aria-label="Điều hướng nhanh"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-border/60 flex items-stretch safe-area-bottom"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {items.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-bold transition-colors relative ${
              isActive ? 'text-primary' : 'text-muted'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative">
                <Icon name={item.icon} size={22} weight={isActive ? 'fill' : 'regular'} />
                {item.to === '/notifications' && unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-danger text-white text-[9px] font-extrabold flex items-center justify-center leading-none">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
                {item.to === '/greetings' && greetingUnread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-primary text-white text-[9px] font-extrabold flex items-center justify-center leading-none">
                    {greetingUnread > 9 ? '9+' : greetingUnread}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
