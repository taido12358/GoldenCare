import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../components/Icon'
import { Logo } from '../components/Logo'
import { useAdminAuth } from './adminAuthStore'
import { adminService } from './adminService'

const NAV: { to: string; icon: IconName; label: string; end?: boolean }[] = [
  { to: '/', icon: 'chart-bar', label: 'Tổng quan', end: true },
  { to: '/users', icon: 'users', label: 'Người dùng' },
  { to: '/families', icon: 'house-line', label: 'Gia đình' },
  { to: '/greetings', icon: 'mail-heart', label: 'Thiệp chúc' },
  { to: '/partners', icon: 'envelope', label: 'Hợp tác' },
  { to: '/transactions', icon: 'coins', label: 'Thanh toán' },
]

/** Khung admin theo phong cách Figma: sidebar cam 180px (mục active = pill trắng) + nội dung nền #F3F3F3. */
export function AdminLayout() {
  const navigate = useNavigate()
  const email = useAdminAuth(s => s.email)
  const role = useAdminAuth(s => s.role)
  const setRole = useAdminAuth(s => s.setRole)
  const logout = useAdminAuth(s => s.logout)
  const [open, setOpen] = useState(false)

  // Vai trò do server quyết định — làm mới khi mở trang (phiên cũ chưa có role; đổi cấu hình có hiệu lực ngay).
  useEffect(() => { adminService.me().then(r => setRole(r.data.data.admin.role)).catch(() => {}) }, [setRole])

  const handleLogout = () => { logout(); navigate('/login', { replace: true }) }

  const nav = (onNavigate?: () => void) => (
    <nav className="pt-10 pl-[18px] space-y-[6px]" aria-label="Điều hướng quản trị">
      {NAV.map((item, i) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-[13px] h-[48px] pl-[26px] pr-3 rounded-l-[23px] text-sm font-semibold transition-all duration-200 animate-slide-right ${
              isActive
                ? 'bg-surface text-primary shadow-sm'
                : 'text-warm-200 hover:text-white hover:bg-white/10 hover:pl-[30px]'
            }`
          }
          style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}
        >
          {({ isActive }) => (<><Icon name={item.icon} size={24} weight={isActive ? 'fill' : 'regular'} className="flex-shrink-0" />{item.label}</>)}
        </NavLink>
      ))}
    </nav>
  )

  const footer = (
    <div className="px-[26px] pb-6 space-y-3 mt-auto">
      <p className="text-xs font-medium text-warm-200 break-all leading-snug">{email}</p>
      {role === 'viewer' && <span className="inline-block text-[11px] font-bold uppercase tracking-wide bg-white/20 text-white rounded-full px-2.5 py-0.5">Chỉ xem</span>}
      <button onClick={handleLogout} className="flex items-center gap-2.5 text-sm font-semibold text-warm-200 hover:text-white transition-colors">
        <Icon name="logout" size={20} /> Đăng xuất
      </button>
    </div>
  )

  const brand = (
    <div className="pt-8 pl-[26px] pr-3 flex items-center gap-2.5">
      <Logo sizeClass="w-9 h-9" rounded="rounded-xl" boxClass="bg-white/20 shadow-none" />
      <p className="text-[11px] leading-tight font-display font-semibold text-white">Golden Memories<br /><span className="text-warm-200 font-medium">Quản trị</span></p>
    </div>
  )

  return (
    <div className="admin-print-root flex h-screen bg-bg overflow-hidden">
      <aside className="print:hidden hidden md:flex flex-col w-[180px] bg-primary flex-shrink-0 animate-slide-right">
        {brand}
        {nav()}
        {footer}
      </aside>

      {open && (
        <div className="print:hidden fixed inset-0 z-50 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink/50" />
          <aside className="absolute left-0 top-0 bottom-0 w-[220px] bg-primary flex flex-col" onClick={e => e.stopPropagation()}>
            {brand}
            {nav(() => setOpen(false))}
            {footer}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="print:hidden md:hidden flex items-center justify-between px-4 py-3 bg-surface border-b border-border flex-shrink-0">
          <button onClick={() => setOpen(true)} className="p-1.5 text-ink-soft" aria-label="Mở menu"><Icon name="menu" size={24} /></button>
          <p className="font-semibold text-primary text-base">Quản trị</p>
          <span className="w-8" />
        </header>
        <main className="admin-print-scroll flex-1 overflow-y-auto focus:outline-none">
          <div className="max-w-[1100px] mx-auto px-5 md:px-[44px] py-6 md:py-[35px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
