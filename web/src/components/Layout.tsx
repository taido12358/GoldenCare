import { ReactNode, useCallback, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useNotificationStore } from '../store/useNotificationStore'
import { useGreetingUnreadStore } from '../store/useGreetingUnreadStore'
import { useHeaderStore } from '../store/useHeaderStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { AvatarUploader } from './AvatarUploader'
import { HeaderPicker } from './HeaderPicker'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { RightPanelContext } from './RightPanel'
import { useAppConfig } from '../hooks/useAppConfig'
import { useHeaderImage } from '../hooks/useHeaderImage'
import { useGreetingUnreadPolling } from '../hooks/useGreetingUnreadPolling'

interface NavItem { to: string; icon: IconName; label: string; roles?: string[]; flag?: 'family_tree'; disabled?: boolean }

// Menu gọn: 7 mục chính. "Cài đặt" nằm ở thẻ người dùng (bên phải) và cuối thanh bên trái.
// Icon theo Figma (bộ Phosphor).
export const PHOTOS_PATH = '/photos'
const NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: 'layout', label: 'Trang chủ' },
  { to: '/calendar', icon: 'calendar', label: 'Lịch' },
  { to: PHOTOS_PATH, icon: 'image', label: 'Ảnh' },
  { to: '/greetings', icon: 'mail-heart', label: 'Lời chúc' },
  { to: '/family-group', icon: 'users', label: 'Gia đình' },
  { to: '/family-tree', icon: 'share', label: 'Cây gia đình', flag: 'family_tree' },
  { to: '/health', icon: 'heart-pulse', label: 'Sức khỏe' },
]

interface LayoutProps { children: ReactNode }

function familyRoleLabel(role: string | undefined): string {
  if (role === 'admin') return 'Quản trị gia đình'
  if (role === 'elder') return 'Người thân lớn tuổi'
  return 'Thành viên'
}

/**
 * Khung ứng dụng theo Figma (frame 1440 px): sidebar cam 180 px · vùng nội dung giữa (nền #F3F3F3)
 * · panel phải 316 px (chỉ từ breakpoint `xl`) luôn là thẻ người dùng. Dưới `md` sidebar thành ngăn kéo.
 */
export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const openSearch = useSearchModalStore(s => s.open)
  const openHeaderPicker = useHeaderStore(s => s.openPicker)
  const coverSrc = useHeaderImage()
  useGreetingUnreadPolling()
  // Panel phải luôn có thẻ người dùng; trang nào cần thêm nội dung thì đặt vào ô bên dưới qua <RightPanel>.
  const setCustom = useCallback(() => {}, [])
  const panelCtx = useMemo(() => ({ slot, setCustom }), [slot, setCustom])

  const appConfig = useAppConfig()
  const homeUrl = user?.role === 'elder' ? '/elder-home' : '/home'
  const navItems = NAV_ITEMS
    .filter(item => !item.roles || (user?.role && item.roles.includes(user.role)))
    // Nếu có flag: giữ item nhưng đánh dấu disabled khi flag tắt (thay vì ẩn hẳn → nav nhất quán)
    .map(item => ({ ...item, disabled: !!(item.flag && !appConfig?.[item.flag]) }))
    .map(item => (item.to === '/home' ? { ...item, to: homeUrl } : item))

  const greetingUnread = useGreetingUnreadStore(s => s.count)

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  const roleText = familyRoleLabel(currentFamily?.my_role)

  const settingsLink = (onNavigate?: () => void) => (
    <NavLink
      to="/settings"
      onClick={onNavigate}
      className={({ isActive }) => `flex items-center gap-2.5 text-sm font-semibold transition-colors ${isActive ? 'text-white' : 'text-warm-200 hover:text-white'}`}
    >
      <Icon name="settings" size={20} /> Cài đặt
    </NavLink>
  )

  const renderNav = (onNavigate?: () => void) => (
    <nav data-tour="nav" className="flex-1 overflow-y-auto pt-10 pl-[18px] space-y-[30px]" aria-label="Điều hướng chính">
      {navItems.map(item =>
        item.disabled ? (
          <div
            key={item.to}
            title="Sắp ra mắt"
            aria-disabled="true"
            className="flex items-center gap-[13px] h-[48px] pl-[26px] pr-3 rounded-l-[23px] text-sm font-semibold text-warm-200/40 cursor-not-allowed select-none"
          >
            <Icon name={item.icon} size={24} />
            <span className="flex-1">{item.label}</span>
            <span className="text-[9px] font-bold uppercase tracking-wide bg-white/15 text-white/60 rounded-full px-2 py-0.5 mr-2">Soon</span>
          </div>
        ) : (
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
        )
      )}
    </nav>
  )

  return (
    <RightPanelContext.Provider value={panelCtx}>
      <div className="flex h-screen bg-bg overflow-hidden">
        {/* Sidebar — desktop */}
        <aside className="hidden md:flex flex-col w-[180px] bg-primary flex-shrink-0 relative z-20">
          <Link to="/landing" aria-label="Golden Memories — về trang giới thiệu" title="Về trang giới thiệu" className="pt-8 pl-[26px] pr-3 flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity">
            <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
            <p className="text-[11px] leading-tight font-semibold text-white min-w-0">
              Golden<br />Memories
            </p>
          </Link>
          {renderNav()}
          {/* Profile nhỏ + cài đặt + đăng xuất ở cuối sidebar */}
          <div className="px-[18px] pb-6 space-y-3">
            <NavLink to="/settings/profile" className="flex items-center gap-2.5 rounded-2xl bg-white/10 hover:bg-white/20 transition-colors px-3 py-2.5">
              <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate leading-tight">{user?.name ?? 'Người dùng'}</p>
                <p className="text-[11px] text-warm-200 truncate">{roleText}</p>
              </div>
              {user?.role !== 'elder' && (
                <span className="2xl:hidden text-white [&_*]:!text-white"><NotificationBell /></span>
              )}
            </NavLink>
            {settingsLink()}
            <button onClick={handleLogout} className="2xl:hidden flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors">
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
                <Link to="/landing" onClick={() => setMobileOpen(false)} aria-label="Golden Memories — về trang giới thiệu" className="flex items-center gap-2.5">
                  <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
                  <p className="text-[11px] leading-tight font-semibold text-white">Golden<br />Memories</p>
                </Link>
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
                    <p className="text-xs text-warm-200">{roleText}</p>
                  </div>
                </div>
                {settingsLink(() => setMobileOpen(false))}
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
            <Link to="/landing" aria-label="Golden Memories — về trang giới thiệu" className="flex items-center gap-2 min-w-0">
              <Logo sizeClass="w-7 h-7" rounded="rounded-lg" boxClass="shadow-none" />
              <span className="font-semibold text-primary text-base tracking-tight">Golden Memories</span>
            </Link>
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

        {/* Panel phải: thẻ người dùng đầy đủ — chỉ hiện trên màn hình rất rộng (≥1536px) */}
        <aside className="hidden 2xl:flex flex-col w-[316px] bg-primary-light flex-shrink-0 relative z-10 overflow-y-auto">
          <div className="relative h-[190px] flex-shrink-0">
            <img src={coverSrc} alt="" aria-hidden decoding="async" className="absolute inset-0 w-full h-full object-cover" />
            <div aria-hidden className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(180deg, rgba(58,22,8,0.35) 0%, rgba(58,22,8,0.05) 55%, #F9DED6 100%)' }} />
            <div className="relative flex items-center justify-between px-5 pt-5">
              <button
                type="button"
                onClick={openHeaderPicker}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur px-3 py-2 text-xs font-bold text-white transition-colors"
              >
                <Icon name="camera" size={14} /> Đổi ảnh bìa
              </button>
              {user?.role !== 'elder' && <span className="rounded-full bg-black/35 backdrop-blur text-white [&_*]:!text-white"><NotificationBell /></span>}
            </div>
          </div>
          <div className="px-6 -mt-[62px] relative flex flex-col items-center text-center">
            <div data-tour="user"><AvatarUploader size={112} /></div>
            <p className="text-lg font-semibold text-ink mt-3 break-words max-w-full">{user?.name ?? 'Người dùng'}</p>
            {currentFamily && <p className="text-sm font-medium text-primary mt-0.5">{currentFamily.name}</p>}
            <p className="text-xs font-medium text-ink-soft mt-0.5">{roleText}</p>
            <div className="flex gap-2 mt-4 w-full">
              <NavLink to="/settings" className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-surface hover:bg-white text-primary text-sm font-semibold py-2.5 shadow-sm transition-colors">
                <Icon name="settings" size={16} /> Cài đặt
              </NavLink>
              <button onClick={handleLogout} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-surface hover:bg-white text-ink-soft hover:text-primary text-sm font-semibold py-2.5 shadow-sm transition-colors">
                <Icon name="logout" size={16} /> Đăng xuất
              </button>
            </div>
          </div>
          <div className="px-6 pb-8 mt-5">
            <div ref={setSlot} />
          </div>
        </aside>
      </div>
      <HeaderPicker />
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
  // 5 mục ưu tiên cao nhất: Trang chủ, Lịch, Ảnh, Lời chúc, Sức khỏe (daily med check > nav gia đình)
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
      data-tour="nav"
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
