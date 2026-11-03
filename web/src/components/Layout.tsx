import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MotionLayer } from './MotionLayer'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useGreetingUnreadStore } from '../store/useGreetingUnreadStore'
import { authService } from '../services/authService'
import { Avatar } from './Avatar'
import { FamilySwitchList, HeaderFamilySwitcher, useMyFamilies } from './FamilySwitcher'
import { HeaderPicker } from './HeaderPicker'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { Icon, IconName } from './Icon'
import { useSearchModalStore } from '../store/useSearchModalStore'
import { RightPanelContext } from './RightPanel'
import { useAppConfig } from '../hooks/useAppConfig'
import { useGreetingUnreadPolling } from '../hooks/useGreetingUnreadPolling'
import { useRefreshCurrentFamily } from '../hooks/useRefreshCurrentFamily'

interface NavItem { to: string; icon: IconName; label: string; short: string; flag?: 'family_tree'; disabled?: boolean }

// Đủ 7 mục chính (Bên A chốt: giữ đủ mục dù thiết kế desktop chỉ vẽ 3). Thanh dưới mobile lấy 5 mục `inBottomNav`.
export const PHOTOS_PATH = '/photos'
const NAV_ITEMS: (NavItem & { inBottomNav?: boolean })[] = [
  { to: '/home', icon: 'home', label: 'Trang chủ', short: 'Nhà', inBottomNav: true },
  { to: '/calendar', icon: 'calendar', label: 'Lịch', short: 'Lịch', inBottomNav: true },
  { to: PHOTOS_PATH, icon: 'image', label: 'Ảnh', short: 'Ảnh', inBottomNav: true },
  { to: '/greetings', icon: 'mail-heart', label: 'Lời chúc', short: 'Lời chúc', inBottomNav: true },
  { to: '/family-group', icon: 'users', label: 'Gia đình', short: 'Gia đình' },
  { to: '/family-tree', icon: 'share', label: 'Cây gia phả', short: 'Gia phả', flag: 'family_tree', inBottomNav: true },
  { to: '/health', icon: 'heart-pulse', label: 'Sức khoẻ', short: 'Sức khoẻ' },
]

interface LayoutProps { children: ReactNode }

// navCompact: ở 1024–1279px thanh 7 mục chỉ vừa khít với cỡ chữ Vừa — chữ "Golden Memories" (rem) to lên theo
// cỡ chữ Lớn/Rất lớn và đẩy menu đè lên logo, nên khoảng đó chỉ hiện biểu tượng (Rất lớn: tới 1535px,
// xem .brand-wordmark-nav trong index.css).
function BrandLink({ to, big = false, compact = false, navCompact = false }: { to: string; big?: boolean; compact?: boolean; navCompact?: boolean }) {
  return (
    <Link to={to} aria-label="Golden Memories — trang chủ" className="flex items-center gap-2.5 flex-shrink-0">
      <Logo sizeClass={big ? 'w-12 h-12' : 'w-9 h-9'} rounded="rounded-full" />
      <span className={`font-display font-extrabold text-primary-dark leading-[0.95] ${big ? 'text-2xl' : 'text-lg'} ${compact ? 'hidden sm:inline' : ''} ${navCompact ? 'brand-wordmark-nav lg:hidden xl:inline' : ''}`}>Golden<br />Memories</span>
    </Link>
  )
}

/**
 * Khung ứng dụng.
 * - Con cháu/phụ huynh: <App Header / Desktop> ngang (thiết kế `04 · Trang chủ & 2 vai`) với đủ 7 mục từ 1024px;
 *   dưới 1024px là thanh đầu gọn + <App Bottom Nav / Mobile> 5 mục, Gia đình/Sức khoẻ nằm trong menu avatar.
 * - Ông bà: <Elder Header> — chỉ logo (+ "Về trang chính" ở trang con), không thanh điều hướng (ràng buộc i, ii).
 */
export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore()
  const { currentFamily, clearFamily } = useFamilyStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const openSearch = useSearchModalStore(s => s.open)
  useGreetingUnreadPolling()
  useRefreshCurrentFamily()
  // Panel phải đã bỏ theo thiết kế mới; giữ context (slot rỗng) cho tương thích <RightPanel>.
  const setCustom = useCallback(() => {}, [])
  const panelCtx = useMemo(() => ({ slot: null, setCustom }), [setCustom])

  const appConfig = useAppConfig()
  const isElder = user?.role === 'elder'
  const navItems = NAV_ITEMS.map(item => ({ ...item, disabled: !!(item.flag && !appConfig?.[item.flag]) }))
  const greetingUnread = useGreetingUnreadStore(s => s.count)

  const handleLogout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    logout()
    clearFamily()
    navigate('/login')
  }

  // Ông bà: <Elder Header> — chỉ logo, ở trang con có nút lớn "Về trang chính". KHÔNG thanh bên, KHÔNG thanh
  // dưới, KHÔNG Cài đặt (ràng buộc i, ii); điều hướng duy nhất là 3 mục trên Trang chủ Ông bà. Luôn nền sáng (vii).
  if (isElder) {
    const atHome = pathname === '/elder-home'
    return (
      <RightPanelContext.Provider value={panelCtx}>
        <div className="min-h-screen bg-bg">
          <header className="sticky top-0 z-40 bg-surface border-b border-border">
            <div className="max-w-[960px] mx-auto px-4 md:px-8 min-h-[80px] flex items-center justify-between gap-3 sm:gap-4">
              {/* Trang con trên màn hẹp: chỉ logo, để nút "Về trang chính" (chữ 24px) nằm vừa một dòng ở 375px. */}
              <BrandLink to="/elder-home" big compact={!atHome} />
              {!atHome && (
                <Link to="/elder-home" className="inline-flex items-center gap-2 min-h-[64px] px-3 sm:px-5 rounded-3xl border-2 border-primary text-2xl font-extrabold text-primary-dark whitespace-nowrap hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
                  <Icon name="home" size={28} /> Về trang chính
                </Link>
              )}
            </div>
          </header>
          <main className="focus:outline-none">{children}</main>
        </div>
      </RightPanelContext.Provider>
    )
  }

  const badge = (to: string) =>
    to === '/greetings' && greetingUnread > 0 ? (
      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[10px] font-extrabold flex items-center justify-center leading-none">
        {greetingUnread > 9 ? '9+' : greetingUnread}
      </span>
    ) : null

  return (
    <RightPanelContext.Provider value={panelCtx}>
      <div className="min-h-screen bg-bg">
        <header className="sticky top-0 z-40 bg-surface border-b border-border">
          <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center gap-4">
            {/* Trái: logo │ nhà đang xem (ngữ cảnh). Giữa: 7 mục. Phải: tìm · chuông · + thành viên · ảnh đại diện. */}
            <div className="flex items-center gap-3 flex-shrink-0 min-w-0">
              <BrandLink to="/home" navCompact />
              <HeaderFamilySwitcher />
            </div>

            <nav aria-label="Điều hướng chính" data-tour="nav" className="hidden lg:flex flex-1 items-center justify-center gap-[4px] min-w-0">
              {navItems.map((item, ni) =>
                item.disabled ? (
                  <span key={item.to} aria-disabled="true" title="Sắp có" className="px-[12px] py-[8px] rounded-full text-[15px] font-bold text-ink-soft/50 cursor-not-allowed animate-fade-in" style={{ animationDelay: `${ni * 40}ms`, opacity: 0 }}>
                    {item.label}
                  </span>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-[6px] px-[12px] py-[8px] rounded-full text-[15px] font-bold whitespace-nowrap transition-all duration-200 animate-fade-in ${
                        isActive ? 'bg-primary-light text-primary-dark scale-[1.02]' : 'text-ink-soft hover:text-primary-dark hover:bg-primary-light/60 hover:scale-[1.02]'
                      }`
                    }
                    style={{ animationDelay: `${ni * 40}ms`, opacity: 0 }}
                  >
                    {item.label}
                    {badge(item.to)}
                  </NavLink>
                ),
              )}
            </nav>

            <div className="ml-auto lg:ml-0 flex items-center gap-[6px] md:gap-[10px] flex-shrink-0">
              <button type="button" onClick={openSearch} aria-label="Tìm kiếm" className="p-[8px] rounded-full text-ink-soft hover:text-ink hover:bg-warm-50 hover:scale-105 transition-all duration-200">
                <Icon name="search" size={22} />
              </button>
              <NotificationBell />
              <span aria-hidden className="hidden lg:block h-7 w-px bg-border mx-0.5" />
              <Link
                to="/family-group"
                title="Thêm thành viên"
                aria-label="Thêm thành viên"
                className="hidden lg:inline-flex items-center justify-center h-[40px] w-[40px] rounded-full bg-primary text-on-primary text-sm font-bold hover:bg-primary-dark whitespace-nowrap btn-3d [--lip:rgb(var(--color-primary-lip))]"
              >
                <Icon name="plus" size={20} />
              </Link>
              <AccountMenu
                name={user?.name}
                avatarUrl={user?.avatar_url}
                familyName={currentFamily?.name}
                onLogout={handleLogout}
                extraLinks={navItems.filter(i => !i.inBottomNav)}
              />
            </div>
          </div>
        </header>

        <main className="focus:outline-none pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
        {/* Chuyển động tự động — chỉ khung con cháu; khung ông bà ở trên không gắn (ràng buộc ii). */}
        <MotionLayer />

        <BottomNav items={navItems.filter(i => i.inBottomNav)} badge={badge} />
      </div>
      <HeaderPicker />
    </RightPanelContext.Provider>
  )
}

/** Menu avatar: hồ sơ, Gia đình/Sức khoẻ (ở mobile — không có chỗ trên thanh dưới), Cài đặt, Đăng xuất. */
function AccountMenu({ name, avatarUrl, familyName, onLogout, extraLinks }: {
  name?: string | null
  avatarUrl?: string | null
  familyName?: string
  onLogout: () => void
  extraLinks: NavItem[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const itemClass = 'w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-ink hover:bg-warm-50 text-left'
  // Chỉ tải danh sách nhà khi mở menu; có từ 2 nhà trở lên mới hiện mục chuyển.
  const switcher = useMyFamilies(open)

  return (
    <div ref={ref} className="relative" data-tour="user">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Tài khoản" className="rounded-full focus-visible:ring-2 focus-visible:ring-primary">
        <Avatar src={avatarUrl} name={name} size="md" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 bg-surface border border-border rounded-3xl shadow-lg py-2 z-40">
          <div className="px-4 py-2 border-b border-border mb-1">
            <p className="text-sm font-bold text-ink truncate">{name ?? 'Người dùng'}</p>
            {familyName && <p className="text-xs text-ink-soft truncate">{familyName}</p>}
          </div>
          {switcher.options && switcher.options.length > 1 && (
            <div className="border-b border-border pb-1 mb-1">
              <p className="px-4 pt-1 pb-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">Gia đình của tôi</p>
              <FamilySwitchList compact options={switcher.options} currentId={switcher.currentId} onPick={f => { setOpen(false); switcher.switchFamily(f) }} />
            </div>
          )}
          <Link role="menuitem" to="/settings/profile" className={itemClass}><Icon name="user" size={20} className="text-ink-soft" /> Hồ sơ của tôi</Link>
          {extraLinks.map(l => (
            <Link key={l.to} role="menuitem" to={l.to} className={`${itemClass} lg:hidden`}><Icon name={l.icon} size={20} className="text-ink-soft" /> {l.label}</Link>
          ))}
          <Link role="menuitem" to="/family-group" className={`${itemClass} lg:hidden`}><Icon name="plus" size={20} className="text-ink-soft" /> Thêm thành viên</Link>
          <Link role="menuitem" to="/settings" className={itemClass}><Icon name="settings" size={20} className="text-ink-soft" /> Cài đặt</Link>
          <Link role="menuitem" to="/landing" className={itemClass}><Icon name="info" size={20} className="text-ink-soft" /> Trang giới thiệu</Link>
          <button role="menuitem" type="button" onClick={onLogout} className={`${itemClass} border-t border-border mt-1`}><Icon name="logout" size={20} className="text-ink-soft" /> Đăng xuất</button>
        </div>
      )}
    </div>
  )
}

/** <App Bottom Nav / Mobile>: 5 mục (Nhà, Lịch, Ảnh, Lời chúc, Gia phả), chỉ dưới 1024px. */
function BottomNav({ items, badge }: { items: NavItem[]; badge: (to: string) => ReactNode }) {
  return (
    <nav
      aria-label="Điều hướng nhanh"
      data-tour="nav"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-border flex items-stretch"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {items.map((item, bi) =>
        item.disabled ? (
          <span key={item.to} aria-disabled="true" className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold text-ink-soft/50 animate-slide-up" style={{ animationDelay: `${bi * 40}ms`, opacity: 0 }}>
            <Icon name={item.icon} size={24} />
            <span>{item.short}</span>
          </span>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition-all duration-200 active:scale-90 animate-slide-up ${isActive ? 'text-primary-dark' : 'text-ink-soft'}`
            }
            style={{ animationDelay: `${bi * 40}ms`, opacity: 0 }}
          >
            {({ isActive }) => (
              <>
                <span className={`relative transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
                  <Icon name={item.icon} size={24} weight={isActive ? 'fill' : 'regular'} />
                  <span className="absolute -top-1.5 -right-2.5">{badge(item.to)}</span>
                </span>
                <span className="truncate max-w-full px-0.5">{item.short}</span>
              </>
            )}
          </NavLink>
        ),
      )}
    </nav>
  )
}
