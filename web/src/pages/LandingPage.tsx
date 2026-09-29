import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../components/Icon'
import { Logo } from '../components/Logo'
import { Button } from '../components/Button'
import { APP_NAME, APP_TAGLINE } from '../config/constants'

// ─── DATA ────────────────────────────────────────────────────────────────────

const NAV_LINKS = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Cách hoạt động', href: '/how-it-works' },
  { label: 'Về chúng tôi', href: '/about' },
  { label: 'Bảng giá', href: '/pricing' },
  { label: 'Hỗ trợ', href: '/support' },
]

const STATS = [
  { value: '10.000+', label: 'Gia đình tin dùng' },
  { value: '4.9★', label: 'Đánh giá trung bình' },
  { value: '< 1 phút', label: 'Để bắt đầu' },
]

const HOW_IT_WORKS: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'users',
    title: 'Tạo gia đình',
    desc: 'Tạo nhóm gia đình trong 30 giây, mời thành viên bằng mã hoặc link.',
  },
  {
    icon: 'images',
    title: 'Lưu kỷ niệm',
    desc: 'Đăng ảnh, viết câu chuyện, gắn ngày tháng — tự động sắp xếp theo dòng thời gian.',
  },
  {
    icon: 'moon',
    title: 'Nhớ ngày quan trọng',
    desc: 'Lịch Âm thông minh tự nhắc ngày giỗ, sinh nhật, lễ Tết đúng giờ.',
  },
  {
    icon: 'heart-pulse',
    title: 'Quan tâm sức khỏe',
    desc: 'Theo dõi bước chân, nhắc uống thuốc cho ông bà mỗi ngày.',
  },
]

interface FeatureShowcase {
  tag: string
  title: string
  desc: string
  bullets: { icon: IconName; text: string }[]
  flip: boolean
}

const FEATURE_SHOWCASES: FeatureShowcase[] = [
  {
    tag: 'Kỷ niệm',
    title: 'Dòng thời gian gia đình',
    desc: 'Lưu từng khoảnh khắc quý giá — sinh nhật, Tết, họp mặt — và chia sẻ với cả gia đình ngay lập tức.',
    bullets: [
      { icon: 'images', text: 'Album ảnh theo sự kiện, không bao giờ lộn xộn' },
      { icon: 'heart', text: 'Bình luận và thả tim ngay trên kỷ niệm' },
      { icon: 'shield', text: 'Ảnh gia đình an toàn, không bao giờ bị xoá' },
    ],
    flip: false,
  },
  {
    tag: 'Lịch',
    title: 'Lịch Âm & nhắc nhở thông minh',
    desc: 'Không bao giờ quên ngày giỗ, sinh nhật hay lễ truyền thống — ứng dụng tự tính và nhắc đúng ngày Âm.',
    bullets: [
      { icon: 'moon', text: 'Chuyển đổi Âm-Dương tự động, không cần tự tính' },
      { icon: 'layout', text: 'Widget màn hình chính, mở điện thoại là thấy' },
      { icon: 'lock', text: 'Ông bà không thấy thông báo rườm rà' },
    ],
    flip: true,
  },
  {
    tag: 'Sức khỏe',
    title: 'Quan tâm ông bà mỗi ngày',
    desc: 'Gửi lời chúc, theo dõi bước chân và nhắc uống thuốc — ông bà luôn biết mình được quan tâm.',
    bullets: [
      { icon: 'mail-heart', text: 'Lời chúc gửi trong vài giây, nhận trong vài nụ cười' },
      { icon: 'heart-pulse', text: 'Nhắc uống thuốc đúng giờ, theo dõi bước chân' },
      { icon: 'users', text: 'Giao diện tối giản, chữ to cho ông bà dùng dễ' },
    ],
    flip: false,
  },
]

const BENEFITS: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'layout',
    title: 'Widget màn hình chính',
    desc: 'Mở điện thoại lên là thấy ngay hôm nay gia đình có gì — không cần mở app, không cần tìm.',
  },
  {
    icon: 'images',
    title: 'Dòng thời gian kỷ niệm',
    desc: 'Lưu ảnh, gom theo từng sự kiện để không khoảnh khắc nào bị quên.',
  },
  {
    icon: 'moon',
    title: 'Lịch Âm thông minh',
    desc: 'Ngày giỗ, lễ truyền thống tự động nhắc đúng ngày Âm — không phải tự tính, không lo quên.',
  },
  {
    icon: 'mail-heart',
    title: 'Lời chúc & sức khỏe',
    desc: 'Gửi lời chúc trong vài giây, theo dõi bước chân và giờ uống thuốc ông bà mỗi ngày.',
  },
  {
    icon: 'shield',
    title: 'Ảnh gia đình luôn an toàn',
    desc: 'Hết dung lượng chỉ khoá upload ảnh mới — ảnh cũ không bao giờ bị xoá.',
  },
  {
    icon: 'lock',
    title: 'Riêng tư theo từng gia đình',
    desc: 'Chỉ người trong gia đình mình mới xem được nội dung, không công khai ra ngoài.',
  },
]

const TESTIMONIALS = [
  {
    name: 'Nguyễn Thị Lan',
    role: 'Mẹ của 3 con',
    body: 'Từ khi dùng Golden Memories, cả gia đình mình không còn quên ngày giỗ hay sinh nhật nữa. Mấy đứa nhỏ cũng hay đăng ảnh lên, ông bà vui lắm!',
  },
  {
    name: 'Trần Văn Minh',
    role: 'Làm việc xa nhà',
    body: 'Mình ở Sài Gòn, gia đình ở Hà Nội. Golden Memories giúp mình luôn biết hôm nay mẹ có khỏe không, đã uống thuốc chưa. Yên tâm hơn nhiều.',
  },
  {
    name: 'Bà Phạm Thị Hoa',
    role: 'Bà nội 72 tuổi',
    body: 'Tui già rồi nhưng dùng ứng dụng này cũng được vì chữ to, đơn giản. Mỗi sáng thấy lời chúc của con cháu là vui cả ngày.',
  },
]

// ─── PHONE MOCKUP ────────────────────────────────────────────────────────────

function PhoneMockup() {
  return (
    <div className="relative mx-auto w-fit">
      <div className="w-[200px] md:w-[240px] h-[400px] md:h-[480px] rounded-[36px] border-[8px] border-ink/10 bg-surface shadow-lg overflow-hidden">
        <div className="h-full flex flex-col bg-gradient-to-b from-warm-100 to-surface">
          <div className="bg-primary h-14 flex items-center justify-center gap-2">
            <Logo sizeClass="w-7 h-7" boxClass="text-xs" />
            <span className="text-white text-xs font-semibold">{APP_NAME}</span>
          </div>
          <div className="flex-1 p-3 flex flex-col gap-2.5 overflow-hidden">
            <div className="bg-surface rounded-2xl p-3 shadow-card">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                  <Icon name="calendar-heart" size={14} className="text-primary" />
                </div>
                <div className="h-2 w-1/2 bg-warm-100 rounded" />
              </div>
              <div className="h-2 w-3/4 bg-warm-100 rounded" />
            </div>
            <div className="bg-primary/10 rounded-2xl p-3 flex items-center justify-center" style={{ height: 80 }}>
              <Icon name="images" size={28} className="text-primary/50" />
            </div>
            <div className="bg-surface rounded-2xl p-3 shadow-card">
              <div className="h-2 w-2/3 bg-warm-100 rounded mb-2" />
              <div className="h-2 w-1/2 bg-warm-100 rounded mb-2" />
              <div className="h-2 w-3/4 bg-warm-100 rounded" />
            </div>
            <div className="bg-surface rounded-2xl p-3 shadow-card flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-secondary-light flex items-center justify-center flex-shrink-0">
                <Icon name="heart-pulse" size={14} className="text-secondary" />
              </div>
              <div className="flex-1">
                <div className="h-2 w-full bg-warm-100 rounded mb-1.5" />
                <div className="h-2 w-2/3 bg-warm-100 rounded" />
              </div>
            </div>
          </div>
          {/* Bottom tab bar */}
          <div className="h-12 border-t border-border/40 flex items-center justify-around px-2">
            {(['home', 'calendar', 'images', 'heart-pulse', 'settings'] as IconName[]).map((ic, i) => (
              <div key={ic} className={`flex flex-col items-center gap-0.5 ${i === 0 ? 'text-primary' : 'text-ink-faint'}`}>
                <Icon name={ic} size={16} />
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Glow beneath phone */}
      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-28 h-6 bg-primary/20 blur-xl rounded-full" />
    </div>
  )
}

// ─── SECTIONS ────────────────────────────────────────────────────────────────

function LandingHeader({ onNavigate }: { onNavigate: (href: string) => void }) {
  return (
    <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-border/60">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 flex-shrink-0"
        >
          <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
          <p className="font-display font-bold text-ink text-lg tracking-tight">{APP_NAME}</p>
        </button>

        <nav className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map(link => (
            <button
              key={link.href}
              onClick={() => onNavigate(link.href)}
              className="text-sm font-medium text-ink-soft hover:text-primary transition-colors"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('/login')}
            className="hidden sm:block text-sm font-semibold text-primary hover:text-primary-dark transition-colors"
          >
            Đăng nhập
          </button>
          <Button size="sm" onClick={() => onNavigate('/login')}>
            Bắt đầu miễn phí
          </Button>
        </div>
      </div>
    </header>
  )
}

function HeroSection({ onNavigate }: { onNavigate: (href: string) => void }) {
  return (
    <section className="bg-warm-50 overflow-hidden">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-14 md:pt-20 pb-14 md:pb-0 flex flex-col md:flex-row items-center gap-10 md:gap-16">
        {/* Text side */}
        <div className="flex-1 text-center md:text-left animate-fade-in md:pb-20">
          <span className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-5 tracking-wide uppercase">
            {APP_TAGLINE}
          </span>
          <h1 className="font-display text-[34px] leading-[1.18] md:text-5xl md:leading-tight font-bold text-ink tracking-tight">
            Thu hẹp khoảng cách.{' '}
            <span className="text-primary">Gặp gỡ gia đình</span>{' '}
            mọi lúc mọi nơi
          </h1>
          <p className="mt-5 text-base md:text-lg text-ink-soft font-medium max-w-md mx-auto md:mx-0 leading-relaxed">
            Dù mỗi người ở mỗi nơi, {APP_NAME} giúp bạn lưu kỷ niệm, nhớ ngày giỗ Tết
            và quan tâm sức khỏe ông bà — tất cả trong một nơi.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
            <Button size="lg" onClick={() => onNavigate('/login')}>
              Bắt đầu miễn phí
            </Button>
            <Button size="lg" variant="outline" onClick={() => onNavigate('/login')}>
              Mình đã có tài khoản
            </Button>
          </div>
          <p className="mt-4 text-xs text-ink-faint">
            Miễn phí · Không cần thẻ tín dụng · Tạo ngay trong 1 phút
          </p>
        </div>

        {/* Phone side — float up on desktop */}
        <div className="flex-shrink-0 md:translate-y-6">
          <PhoneMockup />
        </div>
      </div>
    </section>
  )
}

function StatsSection() {
  return (
    <section className="border-b border-border/60 bg-surface">
      <div className="max-w-4xl mx-auto px-5 md:px-8 py-10">
        <div className="grid grid-cols-3 gap-4 text-center">
          {STATS.map(s => (
            <div key={s.label}>
              <p className="font-display text-2xl md:text-3xl font-bold text-primary">{s.value}</p>
              <p className="mt-1 text-xs md:text-sm text-ink-soft font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorksSection() {
  return (
    <section className="py-16 md:py-24 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className="text-center mb-14">
          <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Cách hoạt động</p>
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            {APP_NAME} hoạt động thế nào?
          </h2>
          <p className="mt-3 text-sm md:text-base text-ink-soft font-medium max-w-md mx-auto">
            Chỉ 4 bước đơn giản để cả gia đình kết nối và giữ kỷ niệm cùng nhau.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {HOW_IT_WORKS.map((step, i) => (
            <div key={step.title} className="flex flex-col items-center text-center">
              <div className="relative mb-5">
                <span className="w-16 h-16 rounded-2xl bg-primary-light text-primary flex items-center justify-center">
                  <Icon name={step.icon} size={28} />
                </span>
                <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shadow-sm">
                  {i + 1}
                </span>
              </div>
              <h3 className="text-base font-semibold text-ink mb-2">{step.title}</h3>
              <p className="text-sm text-ink-soft font-medium leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeatureShowcaseSection({
  feature,
  onNavigate,
  bgClass = '',
}: {
  feature: FeatureShowcase
  onNavigate: (href: string) => void
  bgClass?: string
}) {
  const textContent = (
    <div className="flex-1">
      <span className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-5 uppercase tracking-wide">
        {feature.tag}
      </span>
      <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight leading-tight mb-4">
        {feature.title}
      </h2>
      <p className="text-base text-ink-soft font-medium leading-relaxed max-w-md mb-7">
        {feature.desc}
      </p>
      <ul className="flex flex-col gap-4 mb-8">
        {feature.bullets.map(b => (
          <li key={b.text} className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
              <Icon name={b.icon} size={18} />
            </span>
            <span className="text-sm text-ink font-medium leading-relaxed pt-1">{b.text}</span>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => onNavigate('/login')}>
        Dùng thử miễn phí
      </Button>
    </div>
  )

  const phoneContent = (
    <div className="flex-shrink-0 flex items-center justify-center">
      <PhoneMockup />
    </div>
  )

  return (
    <section className={`py-16 md:py-24 ${bgClass}`}>
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div
          className={`flex flex-col gap-12 md:gap-16 ${
            feature.flip ? 'md:flex-row-reverse' : 'md:flex-row'
          } items-center`}
        >
          {textContent}
          {phoneContent}
        </div>
      </div>
    </section>
  )
}

function BenefitsSection() {
  return (
    <section className="bg-warm-50 py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className="text-center mb-12">
          <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Tính năng</p>
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            Điều gì {APP_NAME} đem lại cho gia đình
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {BENEFITS.map(b => (
            <div key={b.title} className="bg-surface rounded-card shadow-card p-6 flex gap-4 items-start">
              <span className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Icon name={b.icon} size={22} />
              </span>
              <div>
                <h3 className="text-base font-semibold text-ink leading-tight mb-1.5">{b.title}</h3>
                <p className="text-sm text-ink-soft font-medium leading-relaxed">{b.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function TestimonialsSection() {
  return (
    <section className="py-16 md:py-24 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className="text-center mb-12">
          <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Đánh giá</p>
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            Trải nghiệm từ người dùng
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map(t => (
            <div key={t.name} className="bg-warm-50 rounded-card p-6 flex flex-col gap-4">
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map(i => (
                  <Icon key={i} name="star" size={16} weight="fill" className="text-primary" />
                ))}
              </div>
              <p className="text-sm text-ink font-medium leading-relaxed flex-1">"{t.body}"</p>
              <div className="flex items-center gap-3 pt-2 border-t border-border/40">
                <div className="w-10 h-10 rounded-full bg-primary-light text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">{t.name}</p>
                  <p className="text-xs text-ink-faint">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CtaSection({ onNavigate }: { onNavigate: (href: string) => void }) {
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
          <Button size="lg" variant="dark" onClick={() => onNavigate('/login')}>
            Bắt đầu miễn phí
          </Button>
          <button
            onClick={() => onNavigate('/login')}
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

function LandingFooter({ onNavigate }: { onNavigate: (href: string) => void }) {
  const footerLinks = [
    { label: 'Bảng giá', href: '/pricing' },
    { label: 'Về chúng tôi', href: '/about' },
    { label: 'Cách hoạt động', href: '/how-it-works' },
    { label: 'Hỗ trợ', href: '/support' },
    { label: 'Chính sách bảo mật', href: '/privacy' },
    { label: 'Điều khoản sử dụng', href: '/terms' },
  ]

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
            {footerLinks.map(link => (
              <button
                key={link.href}
                onClick={() => onNavigate(link.href)}
                className="text-xs font-medium text-ink-faint hover:text-primary transition-colors"
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-border/60 text-center text-xs text-ink-faint">
          © {new Date().getFullYear()} {APP_NAME}. Tất cả quyền được bảo lưu.
        </div>
      </div>
    </footer>
  )
}

// ─── PAGE ────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const navigate = useNavigate()
  const go = (href: string) => navigate(href)

  return (
    <div className="min-h-screen bg-surface">
      <LandingHeader onNavigate={go} />
      <main>
        <HeroSection onNavigate={go} />
        <StatsSection />
        <HowItWorksSection />
        {FEATURE_SHOWCASES.map((feature, i) => (
          <FeatureShowcaseSection
            key={feature.title}
            feature={feature}
            onNavigate={go}
            bgClass={i % 2 === 1 ? 'bg-warm-50' : 'bg-surface'}
          />
        ))}
        <BenefitsSection />
        <TestimonialsSection />
        <CtaSection onNavigate={go} />
      </main>
      <LandingFooter onNavigate={go} />
    </div>
  )
}
