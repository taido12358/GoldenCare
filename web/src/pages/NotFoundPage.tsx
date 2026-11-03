import { Link } from 'react-router-dom'
import PublicLayout, { SocialButtons } from '../components/public/PublicLayout'
import { Icon, type IconName } from '../components/Icon'
import { useAuthStore } from '../store/useAuthStore'

// Route "*" — trước đây chuyển thẳng về "/" (rồi /login) nên URL gõ sai không báo gì cho người dùng.
// Bố cục theo thiết kế `02 · Trang công khai` → "404".
export default function NotFoundPage() {
  const authed = useAuthStore(s => s.isAuthenticated)
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const home = !authed ? '/' : isElder ? '/elder-home' : '/home'

  // Ông bà không có Tab Lịch (ràng buộc i) — không đưa lối tắt Lịch.
  const shortcuts: { label: string; icon: IconName; to: string }[] = [
    { label: 'Ảnh gia đình', icon: 'image', to: '/photos' },
    ...(isElder ? [] : [{ label: 'Lịch', icon: 'calendar' as IconName, to: '/calendar' }]),
    { label: 'Cây gia phả', icon: 'share', to: '/family-tree' },
  ]

  return (
    <PublicLayout>
      <section className="px-4 pt-16 pb-20 md:pt-[100px] md:pb-[110px] flex flex-col items-center text-center animate-fade-in">
        <span className="inline-flex h-[72px] w-[72px] items-center justify-center rounded-full bg-figma-gradient text-white animate-bounce-in" style={{ opacity: 0 }} aria-hidden>
          <Icon name="search" size={22} />
        </span>
        <p className="mt-5 font-display text-[44px] font-extrabold text-primary-dark leading-none animate-slide-down" style={{ animationDelay: '100ms', opacity: 0 }}>404</p>
        <h1 className="mt-5 font-display text-[28px] md:text-[36px] font-extrabold text-ink leading-tight animate-slide-up" style={{ animationDelay: '160ms', opacity: 0 }}>Không tìm thấy trang này</h1>
        <p className="mt-5 text-base md:text-lg text-ink-faint max-w-[680px] leading-7">
          Có thể đường dẫn đã cũ, hoặc kỷ niệm này đã được xoá. Thử quay về trang chủ hoặc dùng các lối tắt bên dưới.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to={home} className="inline-flex h-[52px] items-center px-7 rounded-full bg-primary text-on-primary text-base font-bold hover:bg-primary-dark active:scale-95 transition btn-3d [--lip:rgb(var(--color-primary-lip))]">
            Về trang chủ
          </Link>
          <Link to="/support" className="inline-flex h-[52px] items-center px-7 rounded-full bg-surface border-[1.5px] border-primary text-primary-dark text-base font-bold hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            Liên hệ hỗ trợ
          </Link>
        </div>
        <div className="mt-5 w-full max-w-[452px] rounded-[20px] border-2 border-primary/35 bg-primary-light px-5 md:px-7 py-5 flex flex-col items-center gap-3">
          <h2 className="font-display text-[22px] font-extrabold text-ink">Theo dõi Golden Memories</h2>
          <p className="text-[15px] text-ink-soft">Mẹo giữ ký ức gia đình và tin mới mỗi tuần.</p>
          <SocialButtons size="lg" />
        </div>
        <nav aria-label="Lối tắt" className="mt-5 flex flex-wrap justify-center gap-3">
          {shortcuts.map(s => (
            <Link key={s.to} to={s.to} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface border-[1.5px] border-border text-sm font-bold text-ink hover:border-primary transition-colors">
              <Icon name={s.icon} size={18} className="text-primary-dark" /> {s.label}
            </Link>
          ))}
        </nav>
      </section>
    </PublicLayout>
  )
}
