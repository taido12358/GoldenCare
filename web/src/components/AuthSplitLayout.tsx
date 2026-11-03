import { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { Icon, type IconName } from './Icon'
import { SocialIconLinks } from './public/PublicLayout'

interface AuthSplitLayoutProps {
  /** Giữ cho tương thích chỗ gọi cũ — thiết kế mới dùng một <Auth Brand Panel> chung, không đổi theo màn. */
  eyebrow?: string
  /** Giữ cho tương thích chỗ gọi cũ — xem `eyebrow`. */
  headline?: string
  children: ReactNode
  /** Hiện khối "Theo dõi Golden Memories" dưới thẻ — chỉ màn Đăng nhập. */
  showSocial?: boolean
}

const BRAND_POINTS: { icon: IconName; text: string }[] = [
  { icon: 'calendar', text: 'Lịch âm – dương song song, không bỏ lỡ ngày giỗ' },
  { icon: 'heart', text: 'Ông bà chỉ cần bấm 1 nút để báo đã uống thuốc' },
  { icon: 'users', text: 'Cây gia phả thấy rõ từng đời F1, F2, F3' },
]

/**
 * Khung chung cho luồng xác thực & onboarding (thiết kế `03 · Xác thực & Onboarding`):
 * <Auth Brand Panel> cam gradient bên trái (chỉ từ 1024px — ẩn ở 768 và 400) + thẻ nội dung trắng
 * bo 28, padding 40, đặt trên nền `bg`.
 */
export function AuthSplitLayout({ children, showSocial }: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen flex bg-bg">
      <aside className="hidden lg:flex lg:w-[40%] max-w-[580px] flex-shrink-0 bg-figma-gradient text-white animate-slide-right">
        <div className="flex flex-col justify-center gap-6 px-12 xl:px-16 py-12 w-full">
          <Link to="/" className="flex items-center gap-2.5 animate-slide-down" style={{ animationDelay: '120ms', opacity: 0 }} aria-label="Golden Memories — trang giới thiệu">
            <Logo sizeClass="w-11 h-11" rounded="rounded-full" />
            <span className="font-display font-extrabold text-[22px] leading-[0.95]">Golden<br />Memories</span>
          </Link>
          <h1 className="font-display text-[32px] xl:text-[36px] font-extrabold leading-tight animate-slide-up" style={{ animationDelay: '180ms', opacity: 0 }}>Cả nhà mình,<br />một nơi để nhớ về nhau</h1>
          <p className="text-base text-white/90 leading-relaxed">
            Ký ức, lịch giỗ chạp theo âm lịch, lời chúc và nhắc thuốc cho ông bà — gom về một chỗ, ai cũng dùng được.
          </p>
          <ul className="space-y-3 animate-slide-up" style={{ animationDelay: '250ms', opacity: 0 }}>
            {BRAND_POINTS.map((p, i) => (
              <li key={p.text} className="flex items-center gap-3 text-sm font-semibold animate-slide-right" style={{ animationDelay: `${290 + i * 50}ms`, opacity: 0 }}>
                <span className="inline-flex h-7 w-10 items-center justify-center rounded-full bg-white/20 flex-shrink-0"><Icon name={p.icon} size={18} /></span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex-1 flex flex-col items-center justify-center px-4 md:px-6 py-8 md:py-12 overflow-y-auto">
        {/* Logo nhỏ khi bảng thương hiệu bị ẩn (768 / 400) */}
        <Link to="/" className="lg:hidden flex items-center gap-2.5 mb-6" aria-label="Golden Memories — trang giới thiệu">
          <Logo sizeClass="w-10 h-10" rounded="rounded-full" />
          <span className="font-display font-extrabold text-primary-dark text-lg leading-[0.95]">Golden<br />Memories</span>
        </Link>
        <div className="w-full max-w-[480px] bg-surface border border-border rounded-4xl p-6 md:p-10 animate-fade-in">
          {children}
        </div>
        {/* Thiết kế "Đăng nhập — *": khối "Theo dõi Golden Memories" nằm dưới thẻ. */}
        {showSocial && (
          <div className="mt-5 flex flex-col items-center gap-2.5">
            <p className="text-[13px] font-semibold text-ink-soft">Theo dõi Golden Memories</p>
            <SocialIconLinks size="lg" />
          </div>
        )}
      </main>
    </div>
  )
}
