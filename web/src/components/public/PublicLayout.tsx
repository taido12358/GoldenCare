import { ReactNode } from 'react'
import { MotionLayer } from '../MotionLayer'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { Icon, type IconName } from '../Icon'
import { Logo } from '../Logo'
import { Button } from '../Button'
import { CARD_SITE_URL } from './Banner2010'
import { APP_NAME, FACEBOOK_PAGE_URL, INSTAGRAM_PAGE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from '../../config/constants'

// Thiết kế `02 · Trang công khai` — <Public Header / Desktop>: 4 mục, mục đang mở là viên kem.
const NAV_LINKS = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Cách hoạt động', href: '/how-it-works' },
  { label: 'Giới thiệu', href: '/about' },
  { label: 'Bảng giá', href: '/pricing' },
  { label: 'Hợp tác', href: '/#hop-tac' },
]

/** Logo + chữ "Golden Memories" hai dòng, dùng ở đầu và chân trang. */
function BrandMark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="flex items-center gap-2.5 flex-shrink-0">
      <Logo sizeClass={size === 'lg' ? 'w-11 h-11' : 'w-9 h-9'} rounded="rounded-full" boxClass="text-sm" />
      <span className={`font-display font-extrabold text-primary-dark leading-[0.95] ${size === 'lg' ? 'text-[22px]' : 'text-lg'}`}>
        Golden<br />Memories
      </span>
    </span>
  )
}

export function PublicHeader() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const authed = useAuthStore(s => s.isAuthenticated)
  // Người đã đăng nhập: "/" tự chuyển vào ứng dụng, nên trang giới thiệu của họ nằm ở "/landing".
  const homeHref = authed ? '/landing' : '/'
  const isActive = (href: string) => (href === '/' ? pathname === '/' || pathname === '/landing' : pathname.startsWith(href))

  return (
    <>
    <MotionLayer />
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-primary-light">
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-4">
        <Link to={homeHref} aria-label={`${APP_NAME} — trang chủ`}>
          <BrandMark />
        </Link>

        <nav className="hidden lg:flex items-center gap-2" aria-label="Điều hướng trang công khai">
          {NAV_LINKS.map((link, i) => (
            <Link
              key={link.href}
              to={link.href === '/' ? homeHref : link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={`px-4 py-2 rounded-full text-[15px] font-bold transition-all duration-200 animate-fade-in hover:-translate-y-0.5 ${
                isActive(link.href) ? 'bg-primary-light text-primary-dark' : 'text-ink-soft hover:text-primary-dark'
              }`}
              style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* ≥1024: "Đăng nhập" dạng chữ + nút "Dùng thử miễn phí". Dưới 1024: chỉ một nút "Đăng nhập". */}
        <div className="flex items-center gap-4">
          {authed ? (
            <Button size="sm" className="whitespace-nowrap" onClick={() => navigate('/')}>Vào ứng dụng</Button>
          ) : (
            <>
              <Link to="/login" className="hidden lg:block text-sm font-bold text-ink-soft hover:text-primary-dark hover:-translate-y-0.5 transition-all duration-200">
                Đăng nhập
              </Link>
              <Button size="sm" className="hidden lg:inline-flex whitespace-nowrap" onClick={() => navigate('/login')}>
                Dùng thử miễn phí
              </Button>
              <Button size="sm" className="lg:hidden whitespace-nowrap" onClick={() => navigate('/login')}>
                Đăng nhập
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
    </>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-ink-soft">{title}</p>
      <ul className="space-y-3 text-sm text-ink">{children}</ul>
    </div>
  )
}

const footerLink = 'hover:text-primary-dark transition-colors'

const SOCIAL_LINKS: { label: string; href: string; icon: IconName }[] = [
  { label: 'Fanpage Facebook', href: FACEBOOK_PAGE_URL, icon: 'facebook' },
  { label: 'Instagram', href: INSTAGRAM_PAGE_URL, icon: 'instagram' },
]

/** Hai nút tròn chỉ có icon — cuối chân trang (`sm` 36px) và dưới thẻ Đăng nhập (`lg` 44px). */
export function SocialIconLinks({ size }: { size: 'sm' | 'lg' }) {
  return (
    <div className={`flex ${size === 'lg' ? 'gap-3' : 'gap-2.5'}`}>
      {SOCIAL_LINKS.map(s => (
        <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.label} ${APP_NAME} (mở tab mới)`}
          className={`inline-flex items-center justify-center rounded-full bg-primary text-on-primary hover:bg-primary-dark transition-colors ${size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'} btn-3d [--lip:rgb(var(--color-primary-lip))]`}>
          <Icon name={s.icon} size={size === 'lg' ? 22 : 18} />
        </a>
      ))}
    </div>
  )
}

/** Hai nút viên cam Fanpage Facebook + Instagram — chân trang (`sm`) và khối "Theo dõi" ở 404 (`lg`). */
export function SocialButtons({ size }: { size: 'sm' | 'lg' }) {
  // 404 ở 400px: hai nút xếp dọc, giãn hết bề ngang khối (thiết kế `404 — Mobile 400`).
  const box = size === 'lg' ? 'h-[52px] px-7 gap-2 justify-center text-base' : 'py-2 pl-3.5 pr-4 gap-2 text-[13px]'
  return (
    <div className={size === 'lg' ? 'w-full sm:w-auto flex flex-col sm:flex-row gap-2.5' : 'flex flex-wrap gap-2.5'}>
      {SOCIAL_LINKS.map(s => (
        <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.label} ${APP_NAME} (mở tab mới)`}
          className={`inline-flex items-center rounded-full bg-primary text-on-primary font-bold whitespace-nowrap hover:bg-primary-dark transition-colors ${box} btn-3d [--lip:rgb(var(--color-primary-lip))]`}>
          <Icon name={s.icon} size={size === 'lg' ? 20 : 18} /> {s.label}
        </a>
      ))}
    </div>
  )
}

/**
 * <Public Footer>: 4 cột ở ≥1024 · 2 hàng × 2 cột ở 768 (không để mất cột Pháp lý và Hỗ trợ) ·
 * xếp dọc ở 400. Email/điện thoại hỗ trợ chỉ hiện khi có biến build tương ứng.
 */
export function PublicFooter() {
  return (
    <footer className="bg-warm-50 border-t border-warm-200">
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr] gap-x-10 gap-y-8">
          <div className="space-y-3 lg:max-w-[340px]">
            <BrandMark size="lg" />
            <p className="text-sm text-ink-soft leading-relaxed">
              Nơi cả nhà cùng giữ ký ức, nhắc nhau từng ngày và không ai bị bỏ lại phía sau.
            </p>
            <SocialButtons size="sm" />
          </div>

          <FooterColumn title="Sản phẩm">
            <li><Link to="/how-it-works" className={footerLink}>Cách hoạt động</Link></li>
            <li><Link to="/about" className={footerLink}>Giới thiệu</Link></li>
            <li><Link to="/pricing" className={footerLink}>Bảng giá</Link></li>
            <li><a href={CARD_SITE_URL} target="_blank" rel="noopener noreferrer" className={footerLink}>Thiệp lời chúc QR</a></li>
          </FooterColumn>

          <FooterColumn title="Pháp lý">
            <li><Link to="/terms" className={footerLink}>Điều khoản sử dụng</Link></li>
            <li><Link to="/privacy" className={footerLink}>Chính sách bảo mật</Link></li>
          </FooterColumn>

          <FooterColumn title="Hỗ trợ">
            <li><Link to="/support" className={footerLink}>Trung tâm hỗ trợ</Link></li>
            {SUPPORT_EMAIL && <li><a href={`mailto:${SUPPORT_EMAIL}`} className={`${footerLink} break-all`}>{SUPPORT_EMAIL}</a></li>}
            {SUPPORT_PHONE && <li><a href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`} className={footerLink}>{SUPPORT_PHONE}</a></li>}
          </FooterColumn>
        </div>

        <div className="mt-9 pt-6 border-t border-warm-200 flex items-center justify-between gap-4">
          <p className="text-xs font-semibold text-ink-soft">© {new Date().getFullYear()} {APP_NAME}.</p>
          <SocialIconLinks size="sm" />
        </div>
      </div>
    </footer>
  )
}

/** Đầu trang công khai: nhãn nhỏ chữ cam đậm + tiêu đề Baloo 44px + câu dẫn 18px, nền `bg`. */
export function PublicPageHero({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  children,
}: {
  eyebrow: string
  title: ReactNode
  subtitle?: ReactNode
  align?: 'center' | 'left'
  children?: ReactNode
}) {
  return (
    <section className="bg-bg px-4 md:px-6 lg:px-8 pt-12 md:pt-16 pb-10 md:pb-12">
      <div className={`max-w-[1176px] mx-auto ${align === 'center' ? 'text-center' : ''}`}>
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-dark">{eyebrow}</p>
        <h1 className="mt-3 font-display text-[32px] md:text-[44px] font-extrabold text-ink leading-[1.12]">{title}</h1>
        {subtitle && <p className={`mt-4 text-base md:text-lg text-ink-soft leading-relaxed ${align === 'center' ? 'max-w-2xl mx-auto' : 'max-w-2xl'}`}>{subtitle}</p>}
        {children}
      </div>
    </section>
  )
}

/** Khối kêu gọi cuối trang: thẻ cam gradient bo 28, tiêu đề trắng + nút trắng chữ cam. */
export function PublicCtaSection({
  title,
  subtitle,
  cta,
  onClick,
}: {
  title: string
  subtitle?: string
  cta: string
  onClick: () => void
}) {
  return (
    <section className="px-4 md:px-6 lg:px-8 py-12 md:py-16">
      <div className="max-w-[1176px] mx-auto rounded-4xl bg-figma-gradient px-6 py-12 md:py-16 text-center">
        <h2 className="font-display text-[28px] md:text-[36px] font-extrabold text-white leading-tight">{title}</h2>
        {subtitle && <p className="mt-3 text-base text-white/90 max-w-2xl mx-auto">{subtitle}</p>}
        <button
          type="button"
          onClick={onClick}
          className="mt-6 inline-flex items-center justify-center px-7 py-3 rounded-full bg-surface text-primary-dark text-[15px] font-bold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm active:scale-95 transition-all duration-200"
        >
          {cta}
        </button>
      </div>
    </section>
  )
}

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>{children}</main>
      <PublicFooter />
    </div>
  )
}
