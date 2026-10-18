import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { Icon } from '../Icon'
import { Logo } from '../Logo'
import { Button } from '../Button'
import { APP_NAME, APP_TAGLINE, FACEBOOK_PAGE_URL, INSTAGRAM_PAGE_URL } from '../../config/constants'

const NAV_LINKS = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Cách hoạt động', href: '/how-it-works' },
  { label: 'Về chúng tôi', href: '/about' },
  { label: 'Bảng giá', href: '/pricing' },
  { label: 'Hỗ trợ', href: '/support' },
]

const FOOTER_LINKS = [
  { label: 'Bảng giá', href: '/pricing' },
  { label: 'Về chúng tôi', href: '/about' },
  { label: 'Cách hoạt động', href: '/how-it-works' },
  { label: 'Hỗ trợ', href: '/support' },
  { label: 'Chính sách bảo mật', href: '/privacy' },
  { label: 'Điều khoản sử dụng', href: '/terms' },
]

export function PublicHeader() {
  const navigate = useNavigate()
  const authed = useAuthStore(s => s.isAuthenticated)
  // Người đã đăng nhập: "/" tự chuyển vào ứng dụng, nên trang giới thiệu của họ nằm ở "/landing".
  const homeHref = authed ? '/landing' : '/'
  return (
    <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-border/60">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => navigate(homeHref)}
          className="flex items-center gap-2.5 flex-shrink-0"
        >
          <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
          <p className="font-display font-bold text-ink text-lg tracking-tight">{APP_NAME}</p>
        </button>

        <nav className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map(link => (
            <button
              key={link.href}
              onClick={() => navigate(link.href === '/' ? homeHref : link.href)}
              className="text-sm font-medium text-ink-soft hover:text-primary transition-colors"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {!authed && (
            <button
              onClick={() => navigate('/login')}
              className="hidden sm:block text-sm font-semibold text-primary hover:text-primary-dark transition-colors"
            >
              Đăng nhập
            </button>
          )}
          <Button size="sm" className="whitespace-nowrap" onClick={() => navigate(authed ? '/' : '/login')}>
            {authed ? 'Vào ứng dụng' : 'Bắt đầu miễn phí'}
          </Button>
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  const navigate = useNavigate()
  return (
    <footer className="border-t border-border/60 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-10">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-8">
          <div className="flex items-center gap-2.5">
            <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
            <div>
              <p className="font-display font-bold text-ink text-base">{APP_NAME}</p>
              <p className="text-xs text-ink-faint">{APP_TAGLINE}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {FOOTER_LINKS.map(link => (
              <button
                key={link.href}
                onClick={() => navigate(link.href)}
                className="text-xs font-medium text-ink-faint hover:text-primary transition-colors"
              >
                {link.label}
              </button>
            ))}
            <a
              href={FACEBOOK_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Fanpage Facebook ${APP_NAME} (mở tab mới)`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-faint hover:text-primary transition-colors"
            >
              <Icon name="facebook" size={16} />
              Fanpage Facebook
            </a>
            <a
              href={INSTAGRAM_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram ${APP_NAME} (mở tab mới)`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-faint hover:text-primary transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                <circle cx="12" cy="12" r="4"/>
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>
              </svg>
              Instagram
            </a>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-border/60 text-center text-xs text-ink-faint">
          © {new Date().getFullYear()} {APP_NAME}. Tất cả quyền được bảo lưu.
        </div>
      </div>
    </footer>
  )
}

export function PublicCtaSection() {
  const navigate = useNavigate()
  return (
    <section className="bg-figma-gradient">
      <div className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-24 text-center text-white">
        <h2 className="font-display text-2xl md:text-[36px] font-bold tracking-tight">
          Bắt đầu {APP_NAME} hôm nay
        </h2>
        <p className="mt-3 text-sm md:text-base text-white/80 font-medium">
          Miễn phí, chỉ mất một phút để tạo gia đình đầu tiên.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
            Bắt đầu miễn phí
          </Button>
          <button
            onClick={() => navigate('/login')}
            className="flex items-center gap-2 px-7 py-3.5 rounded-[16px] border border-white/40 text-white text-base font-semibold hover:bg-white/10 transition-colors"
          >
            <Icon name="device-mobile-camera" size={18} />
            Tải ứng dụng
          </button>
        </div>
      </div>
    </section>
  )
}

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>{children}</main>
      <PublicFooter />
    </div>
  )
}
