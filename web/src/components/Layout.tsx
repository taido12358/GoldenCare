import { ReactNode, useCallback, useMemo, useState } from 'react'
import { LayoutGroup, motion } from 'framer-motion'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useNotificationStore } from '../store/useNotificationStore'
import { useGreetingUnreadStore } from '../store/useGreetingUnreadStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { HeaderPicker } from './HeaderPicker'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { RightPanelContext } from './RightPanel'
import { useAppConfig } from '../hooks/useAppConfig'
import { useGreetingUnreadPolling } from '../hooks/useGreetingUnreadPolling'
import { getNameInitials } from '../utils/avatarGradient'

interface NavItem { to: string; icon: IconName; label: string; roles?: string[]; flag?: 'family_tree'; disabled?: boolean }

export const PHOTOS_PATH = '/photos'

// Desktop top-nav items (3 main routes matching Figma)
const TOP_NAV: NavItem[] = [
  { to: '/home', icon: 'layout', label: 'Trang chủ' },
  { to: '/calendar', icon: 'calendar', label: 'Lịch' },
  { to: '/family-tree', icon: 'share', label: 'Cây gia phả', flag: 'family_tree' },
]

// Full nav for mobile drawer/bottom bar
const ALL_NAV: NavItem[] = [
  { to: '/home', icon: 'layout', label: 'Trang chủ' },
  { to: '/calendar', icon: 'calendar', label: 'Lịch' },
  { to: PHOTOS_PATH, icon: 'image', label: 'Ảnh' },
  { to: '/greetings', icon: 'mail-heart', label: 'Lời chúc' },
  { to: '/family-group', icon: 'users', label: 'Gia đình' },
  { to: '/family-tree', icon: 'share', label: 'Cây gia đình', flag: 'family_tree' },
  { to: '/health', icon: 'heart-pulse', label: 'Sức khỏe' },
]

interface LayoutProps { children: ReactNode }

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const openSearch = useSearchModalStore(s => s.open)
  const greetingUnread = useGreetingUnreadStore(s => s.count)
  useGreetingUnreadPolling()

  const setCustom = useCallback((_custom: boolean) => {}, [])
  const panelCtx = useMemo(() => ({ slot, setCustom }), [slot, setCustom])

  const appConfig = useAppConfig()
  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'

  const resolveItems = (items: NavItem[]) =>
    items
      .filter(item => !item.roles || (user?.role && item.roles.includes(user.role)))
      .map(item => ({ ...item, disabled: !!(item.flag && !appConfig?.[item.flag]) }))
      .map(item => (item.to === '/home' ? { ...item, to: homeUrl } : item))

  const topNavItems = resolveItems(TOP_NAV)
  const allNavItems = resolveItems(ALL_NAV)

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  const userInitials = user?.name ? getNameInitials(user.name) : '?'

  return (
    <RightPanelContext.Provider value={panelCtx}>
      <div className="flex flex-col h-screen bg-bg overflow-hidden">

        {/* ── TOP NAVBAR ── */}
        <header className="hidden md:flex items-center justify-between h-[80px] px-20 bg-surface border-b border-border/60 flex-shrink-0 z-30">
          {/* Logo + brand */}
          <Link to="/landing" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity flex-shrink-0" aria-label="Golden Memories">
            <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="shadow-none" />
            <span className="text-sm font-extrabold text-ink leading-tight hidden lg:block">Golden<br />Memories</span>
          </Link>

          {/* Desktop nav links */}
          <LayoutGroup id="top-nav">
            <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
              {topNavItems.map(item =>
                item.disabled ? (
                  <span
                    key={item.to}
                    title="Sắp ra mắt"
                    className="px-4 py-2 rounded-2xl text-sm font-semibold text-muted/40 cursor-not-allowed select-none"
                  >
                    {item.label}
                  </span>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `relative px-4 py-2 rounded-2xl text-sm font-semibold transition-colors duration-150 ${
                        isActive ? 'text-primary-dark' : 'text-muted hover:text-ink'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="nav-pill"
                            className="absolute inset-0 bg-warm-100 rounded-2xl"
                            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                        {item.to === homeUrl && greetingUnread > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[9px] font-extrabold flex items-center justify-center z-20">
                            {greetingUnread > 9 ? '9+' : greetingUnread}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              )}
            </nav>
          </LayoutGroup>

          {/* Right actions */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={openSearch}
              className="p-2 rounded-xl text-ink-soft hover:bg-warm-50 hover:text-ink transition-colors"
              aria-label="Tìm kiếm"
            >
              <Icon name="search" size={18} />
            </button>
            {user?.role !== 'elder' && <NotificationBell />}
            {user?.role !== 'elder' && (
              <motion.button
                onClick={() => navigate('/family-group')}
                whileHover={{ scale: 1.04, boxShadow: '0 4px 16px rgba(226,92,49,.35)' }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                className="hidden lg:flex items-center gap-1.5 px-4 py-2 bg-primary hover:brightness-105 text-white text-sm font-bold rounded-full relative overflow-hidden"
              >
                <span className="absolute inset-0 -skew-x-[20deg] animate-sheen bg-white/20 pointer-events-none" />
                <span className="relative flex items-center gap-1.5">
                  <Icon name="plus" size={14} weight="bold" /> Thêm thành viên
                </span>
              </motion.button>
            )}
            <NavLink to="/settings/profile" className="flex-shrink-0">
              {user?.avatar_url ? (
                <Avatar src={user.avatar_url} name={user.name} size="sm" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white text-sm font-extrabold">
                  {userInitials}
                </div>
              )}
            </NavLink>
          </div>
        </header>

        {/* ── MOBILE HEADER ── */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-surface border-b border-border/60 flex-shrink-0 z-20">
          <button
            onClick={() => setMobileOpen(true)}
            className="text-ink-soft p-1.5 rounded-xl active:scale-90 transition-transform"
            aria-label="Mở menu"
          >
            <Icon name="menu" size={24} />
          </button>
          <Link to="/landing" className="flex items-center gap-2">
            <Logo sizeClass="w-7 h-7" rounded="rounded-lg" boxClass="shadow-none" />
            <span className="font-semibold text-primary text-base tracking-tight">Golden Memories</span>
          </Link>
          <div className="flex items-center gap-1.5">
            {user?.role !== 'elder' && (
              <button onClick={openSearch} className="p-1.5 text-ink-soft rounded-xl active:scale-90" aria-label="Tìm kiếm">
                <Icon name="search" size={20} />
              </button>
            )}
            {user?.role !== 'elder' && <NotificationBell />}
            <NavLink to="/settings/profile">
              <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
            </NavLink>
          </div>
        </header>

        {/* ── MOBILE DRAWER ── */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMobileOpen(false)}>
            <div className="absolute inset-0 bg-ink/50 animate-fade-in" />
            <aside
              className="absolute left-0 top-0 bottom-0 w-[240px] bg-primary flex flex-col animate-slide-right"
              onClick={e => e.stopPropagation()}
            >
              <div className="pt-6 pl-6 pr-3 flex items-center justify-between">
                <Link to="/landing" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
                  <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
                  <p className="text-[11px] leading-tight font-semibold text-white">Golden<br />Memories</p>
                </Link>
                <button onClick={() => setMobileOpen(false)} className="text-white/80 hover:text-white p-1" aria-label="Đóng menu">
                  <Icon name="x" size={22} />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto pt-8 pl-4 space-y-1" aria-label="Menu di động">
                {allNavItems.map(item =>
                  item.disabled ? null : (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-3 rounded-l-3xl text-sm font-semibold transition-colors ${
                          isActive ? 'bg-surface text-primary' : 'text-warm-200 hover:text-white'
                        }`
                      }
                    >
                      <Icon name={item.icon} size={22} />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                )}
              </nav>
              <div className="px-4 pb-8 space-y-3 border-t border-white/20 pt-4">
                <NavLink
                  to="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors"
                >
                  <Icon name="settings" size={20} /> Cài đặt
                </NavLink>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors"
                >
                  <Icon name="logout" size={20} /> Đăng xuất
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* ── CONTENT ── */}
        <main
          className="flex-1 overflow-y-auto focus:outline-none"
          style={{ paddingBottom: 'max(64px, calc(64px + env(safe-area-inset-bottom)))' }}
        >
          {children}
        </main>

        {/* ── MOBILE BOTTOM NAV ── */}
        <BottomNav navItems={allNavItems} homeUrl={homeUrl} />
      </div>
      <HeaderPicker />
      {/* Keep slot ref available for pages that use RightPanel */}
      <div ref={setSlot} className="hidden" />
    </RightPanelContext.Provider>
  )
}

function BottomNav({ navItems, homeUrl }: { navItems: NavItem[]; homeUrl: string }) {
  const unread = useNotificationStore(s => s.unread)
  const greetingUnread = useGreetingUnreadStore(s => s.count)
  const PRIORITY = [homeUrl, '/home', '/elder-home', '/calendar', PHOTOS_PATH, '/greetings', '/health', '/family-group']
  const items = [...navItems]
    .filter(item => !item.disabled)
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
