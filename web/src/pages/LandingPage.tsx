import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../components/Icon'
import { Button } from '../components/Button'
import { APP_NAME, APP_TAGLINE } from '../config/constants'
import { PublicHeader, PublicFooter } from '../components/public/PublicLayout'
import { PhoneMockup } from '../components/public/PhoneMockup'

// ─── DATA ────────────────────────────────────────────────────────────────────

const STATS = [
  { value: '10.000+', label: 'Gia đình tin dùng' },
  { value: '4.9★', label: 'Đánh giá trung bình' },
  { value: '< 1 phút', label: 'Để bắt đầu' },
]

interface FeatureCard {
  icon: IconName
  title: string
  desc: string
  colorBg: string
  colorText: string
}

const FEATURE_CARDS: FeatureCard[] = [
  {
    icon: 'images',
    title: 'Dòng thời gian kỷ niệm',
    desc: 'Lưu ảnh, viết câu chuyện, gắn ngày tháng — tự động sắp xếp theo dòng thời gian.',
    colorBg: 'bg-primary-light',
    colorText: 'text-primary',
  },
  {
    icon: 'moon',
    title: 'Lịch Âm & nhắc nhở',
    desc: 'Tự tính và nhắc ngày giỗ, sinh nhật, lễ Tết theo Âm lịch — không bao giờ quên.',
    colorBg: 'bg-secondary-light',
    colorText: 'text-secondary',
  },
  {
    icon: 'heart-pulse',
    title: 'Quan tâm sức khỏe',
    desc: 'Theo dõi bước chân, nhắc uống thuốc cho ông bà — mỗi ngày một cái nhìn.',
    colorBg: 'bg-sage-light',
    colorText: 'text-sage',
  },
  {
    icon: 'layout',
    title: 'Widget màn hình chính',
    desc: 'Mở điện thoại lên là thấy ngay gia đình có gì — không cần mở app.',
    colorBg: 'bg-primary/10',
    colorText: 'text-primary',
  },
]

interface FeatureShowcase {
  tag: string
  title: string
  desc: string
  bullets: { icon: IconName; text: string }[]
  flip: boolean
  bgClass: string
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
    bgClass: 'bg-surface',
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
    bgClass: 'bg-warm-50',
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
    bgClass: 'bg-surface',
  },
]

const TESTIMONIALS = [
  {
    name: 'Nguyễn Thị Lan',
    role: 'Mẹ của 3 con',
    initial: 'L',
    body: 'Từ khi dùng Golden Memories, cả gia đình mình không còn quên ngày giỗ hay sinh nhật nữa. Mấy đứa nhỏ cũng hay đăng ảnh lên, ông bà vui lắm!',
  },
  {
    name: 'Trần Văn Minh',
    role: 'Làm việc xa nhà',
    initial: 'M',
    body: 'Mình ở Sài Gòn, gia đình ở Hà Nội. Golden Memories giúp mình luôn biết hôm nay mẹ có khỏe không, đã uống thuốc chưa. Yên tâm hơn nhiều.',
  },
  {
    name: 'Bà Phạm Thị Hoa',
    role: 'Bà nội 72 tuổi',
    initial: 'H',
    body: 'Tui già rồi nhưng dùng ứng dụng này cũng được vì chữ to, đơn giản. Mỗi sáng thấy lời chúc của con cháu là vui cả ngày.',
  },
]

// ─── SECTIONS ────────────────────────────────────────────────────────────────

function HeroSection({ onCtaClick }: { onCtaClick: () => void }) {
  return (
    <section className="bg-warm-50 overflow-hidden">
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-16 md:pt-24 pb-16 md:pb-0 flex flex-col md:flex-row items-center gap-10 md:gap-20">
        <div className="flex-1 text-center md:text-left animate-fade-in md:pb-24">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold mb-6 tracking-widest uppercase">
            {APP_TAGLINE}
          </span>
          <h1 className="font-display text-[38px] leading-[1.15] md:text-[52px] font-bold text-ink tracking-tight">
            Thu hẹp khoảng cách.{' '}
            <span className="text-primary">Gần nhau hơn</span>{' '}
            mỗi ngày.
          </h1>
          <p className="mt-5 text-base md:text-[17px] text-ink-soft leading-relaxed max-w-lg mx-auto md:mx-0">
            Dù mỗi người ở một nơi, {APP_NAME} giúp gia đình luôn biết, luôn quan tâm
            và luôn đồng hành cùng nhau. Lưu kỷ niệm, nhắc ngày giỗ Tết,
            theo dõi sức khỏe ông bà — tất cả trong một nơi.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
            <Button size="lg" onClick={onCtaClick}>
              Bắt đầu miễn phí
            </Button>
            <Button size="lg" variant="outline" onClick={onCtaClick}>
              Mình đã có tài khoản
            </Button>
          </div>
          <p className="mt-4 text-xs text-ink-faint">
            Miễn phí · Không cần thẻ tín dụng · Tạo ngay trong 1 phút
          </p>
        </div>
        <div className="flex-shrink-0 md:translate-y-8 animate-float-slow">
          <PhoneMockup />
        </div>
      </div>
    </section>
  )
}

function StatsSection() {
  return (
    <section className="bg-surface border-b border-border/60">
      <div className="max-w-4xl mx-auto px-5 md:px-8 py-10">
        <div className="flex flex-col sm:flex-row items-stretch">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`flex-1 text-center py-4 sm:py-0 px-6 ${
                i < STATS.length - 1
                  ? 'border-b sm:border-b-0 sm:border-r border-border/60'
                  : ''
              }`}
            >
              <p className="font-display text-3xl md:text-4xl font-bold text-primary">{s.value}</p>
              <p className="mt-1 text-xs md:text-sm text-ink-soft font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeatureCardsSection() {
  return (
    <section className="py-16 md:py-24 bg-warm-50">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className="text-center mb-14">
          <p className="text-primary text-[11px] font-semibold uppercase tracking-widest mb-3">
            Tính năng
          </p>
          <h2 className="font-display text-2xl md:text-[36px] font-bold text-ink tracking-tight">
            Tất cả những gì gia đình bạn cần
          </h2>
          <p className="mt-3 text-sm md:text-base text-ink-soft max-w-xl mx-auto leading-relaxed">
            Từ lưu giữ kỷ niệm đến chăm sóc sức khỏe ông bà — tất cả trong một
            ứng dụng duy nhất, đơn giản và ấm áp.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURE_CARDS.map(card => (
            <div
              key={card.title}
              className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-4"
            >
              <span
                className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.colorBg} ${card.colorText}`}
              >
                <Icon name={card.icon} size={22} />
              </span>
              <div>
                <h3 className="text-base font-semibold text-ink mb-1.5">{card.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed">{card.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeatureShowcaseSection({
  feature,
  onCtaClick,
}: {
  feature: FeatureShowcase
  onCtaClick: () => void
}) {
  const textContent = (
    <div className="flex-1 max-w-[480px]">
      <span className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold mb-5 uppercase tracking-widest">
        {feature.tag}
      </span>
      <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight leading-tight mb-4">
        {feature.title}
      </h2>
      <p className="text-base text-ink-soft leading-relaxed max-w-md mb-7">{feature.desc}</p>
      <ul className="flex flex-col gap-3.5 mb-8">
        {feature.bullets.map(b => (
          <li key={b.text} className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
              <Icon name={b.icon} size={18} />
            </span>
            <span className="text-sm text-ink leading-relaxed pt-2">{b.text}</span>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={onCtaClick}>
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
    <section className={`py-16 md:py-24 ${feature.bgClass}`}>
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div
          className={`flex flex-col gap-12 md:gap-20 ${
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

function TestimonialsSection() {
  return (
    <section className="py-16 md:py-24 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className="text-center mb-12">
          <p className="text-primary text-[11px] font-semibold uppercase tracking-widest mb-3">
            Đánh giá
          </p>
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            Trải nghiệm từ người dùng
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map(t => (
            <div key={t.name} className="bg-warm-50 rounded-card p-7 flex flex-col gap-4">
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map(i => (
                  <Icon key={i} name="star" size={15} weight="fill" className="text-primary" />
                ))}
              </div>
              <p className="text-sm text-ink leading-relaxed flex-1">"{t.body}"</p>
              <div className="flex items-center gap-3 pt-3 border-t border-border/40">
                <div className="w-10 h-10 rounded-full bg-primary-light text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {t.initial}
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

function CtaSection({ onCtaClick }: { onCtaClick: () => void }) {
  return (
    <section className="relative overflow-hidden bg-primary">
      <div className="absolute inset-0 pointer-events-none select-none" aria-hidden>
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 -left-12 w-96 h-96 rounded-full bg-white/10" />
      </div>
      <div className="relative max-w-3xl mx-auto px-5 md:px-8 py-20 md:py-28 text-center text-white">
        <h2 className="font-display text-2xl md:text-[40px] font-bold tracking-tight">
          Bắt đầu {APP_NAME} hôm nay
        </h2>
        <p className="mt-3 text-sm md:text-[17px] text-white/80 leading-relaxed">
          Miễn phí, chỉ mất một phút để tạo gia đình đầu tiên.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button size="lg" variant="dark" onClick={onCtaClick}>
            Bắt đầu miễn phí
          </Button>
          <button
            onClick={onCtaClick}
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

// ─── PAGE ────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const navigate = useNavigate()
  const go = () => navigate('/login')

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        <HeroSection onCtaClick={go} />
        <StatsSection />
        <FeatureCardsSection />
        {FEATURE_SHOWCASES.map(feature => (
          <FeatureShowcaseSection key={feature.title} feature={feature} onCtaClick={go} />
        ))}
        <TestimonialsSection />
        <CtaSection onCtaClick={go} />
      </main>
      <PublicFooter />
    </div>
  )
}
