import { useNavigate } from 'react-router-dom'
import { useRef, useState, useEffect, useCallback } from 'react'
import { motion, useScroll, useTransform, useSpring, MotionConfig } from 'framer-motion'
import { Icon, IconName } from '../components/Icon'
import { Button } from '../components/Button'
import { APP_NAME, PLANS } from '../config/constants'
import { PublicHeader, PublicFooter } from '../components/public/PublicLayout'
import { PhoneMockup } from '../components/public/PhoneMockup'
import { Reveal } from '../components/Reveal'
import { Banner2010 } from '../components/public/Banner2010'
import { useAuthStore } from '../store/useAuthStore'
import { useCounter } from '../hooks/useCounter'
import { useReveal } from '../hooks/useReveal'

// ─── DATA ────────────────────────────────────────────────────────────────────

const HOW_IT_WORKS = [
  { num: '01', icon: 'users' as IconName,   title: 'Tạo không gian gia đình', desc: 'Tạo tài khoản và thiết lập Family Group.' },
  { num: '02', icon: 'envelope' as IconName, title: 'Mời người thân', desc: 'Mời bố mẹ, người thân, anh chị em cùng tham gia.' },
  { num: '03', icon: 'images' as IconName,   title: 'Cùng lưu giữ', desc: 'Chia sẻ ảnh, lời chúc, sự kiện và những khoảnh khắc đáng nhớ.' },
  { num: '04', icon: 'heart' as IconName,    title: 'Luôn kết nối', desc: 'Nhớ những ngày quan trọng và quan tâm nhau mỗi ngày.' },
]

type PhoneScreen = 'default' | 'register' | 'invite' | 'memories' | 'connect' | 'story' | 'greeting'

const FEATURE_PHONES: { label: string; icon: IconName; screen: PhoneScreen }[] = [
  { label: 'Widget màn hình', icon: 'layout',       screen: 'connect' },
  { label: 'Dòng thời gian',  icon: 'images',       screen: 'memories' },
  { label: 'Lịch âm thông minh', icon: 'moon',      screen: 'connect' },
  { label: 'Lời chúc & Sức khỏe', icon: 'heart-pulse', screen: 'greeting' },
]

const USER_TYPES = [
  {
    emoji: '👶', tag: 'Con cháu',
    title: 'Trải nghiệm đầy đủ, hiện đại',
    desc: 'Giao diện đẹp, đầy đủ tính năng cho người trẻ. Dễ thêm ảnh, lên lịch, nhắn tin, chia sẻ kỷ niệm — nhanh như dùng mạng xã hội.',
    features: ['Chụp & tải ảnh siêu nhanh', 'Tạo album kỷ niệm theo chủ đề', 'Đặt nhắc nhở cho cả nhà', 'Widget cá nhân hóa', 'Gửi lời chúc với emoji & sticker'],
  },
  {
    emoji: '👴', tag: 'Người thân',
    title: 'Đơn giản, dễ dùng, không lo lắng',
    desc: 'Chữ to, nút lớn, ít bước thao tác. Người thân chỉ cần mở app là thấy ngay ảnh gia đình, nhận lời chúc — không cần biết nhiều về công nghệ.',
    features: ['Chữ cỡ lớn, dễ đọc', 'Xem ảnh gia đình dễ dàng', 'Nhận lời chúc từ con cháu', 'Không bị làm phiền bởi thông báo', 'Hỗ trợ tốt trên điện thoại cũ'],
  },
]

interface FeatureShowcase {
  tag: string; title: string; desc: string
  bullets: { icon: IconName; text: string }[]
  flip: boolean; bgClass: string; screen: PhoneScreen
}

const FEATURE_SHOWCASES: FeatureShowcase[] = [
  {
    tag: 'Kỷ niệm', title: 'Dòng thời gian gia đình',
    desc: 'Lưu từng khoảnh khắc quý giá — sinh nhật, Tết, họp mặt — và chia sẻ với cả gia đình ngay lập tức.',
    bullets: [
      { icon: 'images', text: 'Album ảnh theo sự kiện, không bao giờ lộn xộn' },
      { icon: 'heart', text: 'Bình luận và thả tim ngay trên kỷ niệm' },
      { icon: 'shield', text: 'Ảnh gia đình an toàn, không bao giờ bị xoá' },
    ],
    flip: false, bgClass: 'bg-surface', screen: 'memories',
  },
  {
    tag: 'Lịch', title: 'Lịch Âm & nhắc nhở thông minh',
    desc: 'Không bao giờ quên ngày giỗ, sinh nhật hay lễ truyền thống — ứng dụng tự tính và nhắc đúng ngày Âm.',
    bullets: [
      { icon: 'moon', text: 'Chuyển đổi Âm-Dương tự động, không cần tự tính' },
      { icon: 'layout', text: 'Widget màn hình chính, mở điện thoại là thấy' },
      { icon: 'lock', text: 'Người thân không thấy thông báo rườm rà' },
    ],
    flip: true, bgClass: 'bg-warm-50', screen: 'connect',
  },
  {
    tag: 'Sức khỏe', title: 'Quan tâm người thân mỗi ngày',
    desc: 'Gửi lời chúc, theo dõi bước chân và nhắc uống thuốc — người thân luôn biết mình được quan tâm.',
    bullets: [
      { icon: 'mail-heart', text: 'Lời chúc gửi trong vài giây, nhận trong vài nụ cười' },
      { icon: 'heart-pulse', text: 'Nhắc uống thuốc đúng giờ, theo dõi bước chân' },
      { icon: 'users', text: 'Giao diện tối giản, chữ to cho người thân dùng dễ' },
    ],
    flip: false, bgClass: 'bg-surface', screen: 'greeting',
  },
]

const TESTIMONIALS = [
  {
    name: 'Nguyễn Thị Lan', role: 'Mẹ của 3 con', initial: 'L',
    body: 'Từ khi dùng Golden Memories, cả gia đình mình không còn quên ngày giỗ hay sinh nhật nữa. Mấy đứa nhỏ cũng hay đăng ảnh lên, người thân vui lắm!',
  },
  {
    name: 'Trần Văn Minh', role: 'Làm việc xa nhà', initial: 'M',
    body: 'Mình ở Sài Gòn, gia đình ở Hà Nội. Golden Memories giúp mình luôn biết hôm nay mẹ có khỏe không, đã uống thuốc chưa. Yên tâm hơn nhiều.',
  },
  {
    name: 'Bà Phạm Thị Hoa', role: 'Bà nội 72 tuổi', initial: 'H',
    body: 'Tui già rồi nhưng dùng ứng dụng này cũng được vì chữ to, đơn giản. Mỗi sáng thấy lời chúc của con cháu là vui cả ngày.',
  },
]

const STATS = [
  { value: 500, suffix: '+', label: 'Gia đình tin dùng' },
  { value: 50, suffix: 'K+', label: 'Kỷ niệm được lưu' },
  { value: 99, suffix: '%', label: 'Hài lòng' },
  { value: 3, suffix: 'M+', label: 'Lời chúc gửi đi' },
]

// ─── ANIMATION HELPERS ───────────────────────────────────────────────────────

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

const fadeUp = {
  hidden: { opacity: 0, y: 24, filter: 'blur(8px)' },
  visible: (i = 0) => ({
    opacity: 1, y: 0, filter: 'blur(0px)',
    transition: { duration: 0.65, delay: i * 0.12, ease: EASE_OUT },
  }),
}

function TiltPhone({ screen, scale = 1 }: { screen: PhoneScreen; scale?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const rotX = useSpring(0, { stiffness: 180, damping: 22 })
  const rotY = useSpring(0, { stiffness: 180, damping: 22 })

  const handleMove = useCallback((e: React.PointerEvent) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    rotY.set(((e.clientX - cx) / (rect.width * 0.5)) * 12)
    rotX.set(-((e.clientY - cy) / (rect.height * 0.5)) * 12)
  }, [rotX, rotY])

  const handleLeave = useCallback(() => { rotX.set(0); rotY.set(0) }, [rotX, rotY])

  return (
    <motion.div
      ref={ref}
      style={{ rotateX: rotX, rotateY: rotY, transformPerspective: 900, scale }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className="cursor-pointer"
    >
      <PhoneMockup screen={screen} />
    </motion.div>
  )
}

// ─── SECTIONS ────────────────────────────────────────────────────────────────

function HeroSection({ onCtaClick }: { onCtaClick: () => void }) {
  const { scrollY } = useScroll()
  const heroOpacity = useTransform(scrollY, [0, 220], [1, 0])
  const heroY = useTransform(scrollY, [0, 220], [0, -36])

  return (
    <section className="bg-surface overflow-hidden relative">
      {/* Ambient blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
        <div className="absolute top-[-120px] left-[-80px] w-[500px] h-[500px] rounded-full bg-primary/8 blur-[80px] animate-blob-move-1" />
        <div className="absolute top-[60px] right-[-100px] w-[400px] h-[400px] rounded-full bg-secondary/8 blur-[80px] animate-blob-move-2" />
        <div className="absolute bottom-[-60px] left-[40%] w-[320px] h-[320px] rounded-full bg-warm-400/10 blur-[70px] animate-blob-move-3" />
      </div>

      <motion.div
        style={{ opacity: heroOpacity, y: heroY }}
        className="max-w-6xl mx-auto px-5 md:px-8 pt-16 md:pt-20 pb-0 flex flex-col md:flex-row items-center gap-10 xl:gap-16 relative"
      >
        {/* LEFT: text stagger */}
        <motion.div
          className="flex-1 min-w-0 text-left pb-0 md:pb-20"
          initial="hidden"
          animate="visible"
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.span
            variants={fadeUp}
            custom={0}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-light text-primary text-[11px] font-semibold mb-6 tracking-widest uppercase"
          >
            GIA ĐÌNH • KẾT NỐI • ĐỒNG HÀNH
          </motion.span>
          <motion.h1
            variants={fadeUp}
            custom={1}
            className="font-display text-[36px] leading-[1.15] md:text-[44px] lg:text-[50px] xl:text-[58px] font-bold text-ink tracking-tight"
          >
            Lưu lại những điều{' '}
            <span className="text-primary">quý giá</span>{' '}
            của gia đình mình
          </motion.h1>
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mt-5 text-base md:text-[15px] lg:text-lg text-ink-soft leading-relaxed max-w-[480px]"
          >
            {APP_NAME} giúp các thành viên gia đình kết nối và đồng hành mỗi ngày
            — dù sống gần hay xa. Cùng chia sẻ khoảnh khắc, nhắc nhau những ngày
            quan trọng và lưu giữ ký ức trên một nền tảng đơn giản, ấm áp.
          </motion.p>
          <motion.div variants={fadeUp} custom={3} className="mt-8 flex flex-row items-center gap-3 flex-wrap">
            <Button size="lg" onClick={onCtaClick} className="whitespace-nowrap">
              Bắt đầu miễn phí
            </Button>
            <button
              onClick={onCtaClick}
              className="flex items-center gap-2 text-sm font-semibold text-ink hover:text-primary transition-colors py-3 whitespace-nowrap"
            >
              Xem cách hoạt động
              <Icon name="arrow-right" size={15} />
            </button>
          </motion.div>
          <motion.p variants={fadeUp} custom={4} className="mt-4 text-xs text-ink-faint">
            Miễn phí · Không cần thẻ tín dụng · Tạo ngay trong 1 phút
          </motion.p>
        </motion.div>

        {/* RIGHT: 3D tilt phone cluster */}
        <MotionConfig reducedMotion="never">
          <motion.div
            className="flex-shrink-0 relative pb-8 md:pb-0"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-end gap-1">
              <div className="opacity-55 scale-[0.78] origin-bottom mb-[-16px] hidden xl:block rotate-6 -mr-16">
                <TiltPhone screen="connect" />
              </div>
              <div className="relative z-10">
                <TiltPhone screen="memories" />
              </div>
              <div className="opacity-55 scale-[0.78] origin-bottom mb-[-16px] hidden xl:block -rotate-6 -ml-16">
                <TiltPhone screen="greeting" />
              </div>
            </div>
            <div className="absolute top-6 -left-4 md:-left-8 bg-secondary-light text-secondary-dark rounded-xl shadow-card px-3 py-2 text-xs font-semibold flex items-center gap-1.5">
              <span>🍂</span> Nhắc nhở: Sinh nhật Mẹ
            </div>
            <div className="absolute bottom-16 -right-4 md:-right-8 bg-surface rounded-xl shadow-card px-3.5 py-2.5 min-w-[110px]">
              <p className="text-[10px] text-ink-faint mb-0.5">Bước chân hôm nay</p>
              <p className="text-xl font-bold text-primary leading-none">8,432</p>
              <p className="text-[10px] text-ink-soft mt-0.5">Bước · Ba đã đi</p>
            </div>
          </motion.div>
        </MotionConfig>
      </motion.div>
    </section>
  )
}

function StatItem({ value, suffix, label, visible, delay }: { value: number; suffix: string; label: string; visible: boolean; delay: number }) {
  const count = useCounter(value, 1600, visible)
  return (
    <div
      className={`text-center ${visible ? 'animate-stat-pop' : 'opacity-0'}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="font-display text-3xl md:text-[40px] font-bold text-white leading-none">
        {count}{suffix}
      </p>
      <p className="mt-2 text-sm text-white/70 font-medium">{label}</p>
    </div>
  )
}

function StatsSection() {
  const [statsRef, statsVisible] = useReveal({ threshold: 0.3 })

  return (
    <section className="bg-primary py-12 md:py-16" ref={statsRef as React.RefObject<HTMLElement>}>
      <div className="max-w-5xl mx-auto px-5 md:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
          {STATS.map((stat, i) => (
            <StatItem key={stat.label} value={stat.value} suffix={stat.suffix} label={stat.label} visible={statsVisible} delay={i * 100} />
          ))}
        </div>
      </div>
    </section>
  )
}

function BannerSection() {
  return (
    <section className="bg-warm-50 py-16 md:py-24">
      <div className="max-w-2xl mx-auto px-5 md:px-8 text-center">
        <Reveal variant="blur-up">
          <h2 className="font-display text-[30px] md:text-[42px] font-black text-ink tracking-tighter leading-tight">
            Thu hẹp khoảng cách.{' '}
            <span className="text-primary">Gần nhau hơn</span>{' '}
            mỗi ngày.
          </h2>
          <p className="mt-5 text-base md:text-lg text-ink-soft leading-relaxed">
            Dù mỗi người ở một nơi, {APP_NAME} giúp gia đình luôn biết, luôn quan
            tâm và luôn đồng hành cùng nhau.
          </p>
        </Reveal>
      </div>
    </section>
  )
}

function HowItWorksSection() {
  const steps: { screen: PhoneScreen; num: string; title: string; desc: string }[] = [
    { num: '1', screen: 'register', title: 'Tạo không gian gia đình', desc: 'Tạo tài khoản và thiết lập Family Group.' },
    { num: '2', screen: 'invite',   title: 'Mời người thân', desc: 'Mời bố mẹ, người thân, anh chị em cùng tham gia.' },
    { num: '3', screen: 'memories', title: 'Cùng lưu giữ', desc: 'Chia sẻ ảnh, lời chúc và những khoảnh khắc đáng nhớ.' },
    { num: '4', screen: 'connect',  title: 'Luôn kết nối', desc: 'Nhớ những ngày quan trọng và quan tâm nhau mỗi ngày.' },
  ]
  const [lineRef, lineVisible] = useReveal({ threshold: 0.2 })
  return (
    <section className="py-16 md:py-24 bg-warm-50">
      <div className="max-w-5xl mx-auto px-5 md:px-8">
        <Reveal variant="fade" className="text-center mb-12">
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-primary-light text-primary text-[11px] font-semibold tracking-widest uppercase mb-4">
            Cách hoạt động
          </span>
          <h2 className="font-display text-2xl md:text-[36px] font-bold text-ink tracking-tight">
            {APP_NAME} hoạt động như thế nào?
          </h2>
          <p className="mt-3 text-sm md:text-base text-ink-soft">
            Chỉ vài bước để cả gia đình cùng bắt đầu.
          </p>
        </Reveal>

        {/* Connector line */}
        <div ref={lineRef as React.RefObject<HTMLDivElement>} className="hidden md:block relative mb-[-32px] mx-16">
          <div className="h-px bg-border/40 w-full" />
          <div
            className="absolute top-0 left-0 h-px bg-primary origin-left transition-all duration-1000 ease-out"
            style={{ width: lineVisible ? '100%' : '0%' }}
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-8">
          {steps.map((step, i) => (
            <Reveal key={step.num} variant="up" delay={i * 120} className="flex flex-col items-center text-center gap-3">
              <div className="w-7 h-7 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0 z-10 relative">
                {step.num}
              </div>
              <div className="relative overflow-hidden h-[220px] md:h-[260px] w-[115px] md:w-[135px]">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 scale-[0.5] origin-top">
                  <PhoneMockup screen={step.screen} />
                </div>
              </div>
              <div>
                <h3 className="text-xs md:text-sm font-semibold text-ink mb-1">{step.title}</h3>
                <p className="text-[11px] md:text-xs text-ink-soft leading-relaxed">{step.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeaturePhonesSection() {
  return (
    <section className="py-16 md:py-24 bg-surface border-t border-border/40">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <Reveal variant="fade" className="text-center mb-14">
          <div className="inline-flex items-center gap-2 bg-primary-light rounded-full px-4 py-1.5 mb-5">
            <Icon name="sparkle" size={13} className="text-primary" />
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">Một không gian cho những điều quan trọng</span>
          </div>
          <h2 className="font-display text-2xl md:text-[42px] font-bold text-ink tracking-tight">
            Bốn điều Golden Memories làm cho gia đình mình
          </h2>
          <p className="mt-3 text-sm md:text-base text-ink-soft max-w-xl mx-auto leading-relaxed">
            Từ lưu giữ kỷ niệm đến chăm sóc sức khỏe người thân — tất cả trong một ứng dụng
            đơn giản và ấm áp.
          </p>
        </Reveal>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {FEATURE_PHONES.map((feat, i) => {
            const tilts = ['-rotate-3', '-rotate-1', 'rotate-1', 'rotate-3']
            const tilt = tilts[i] ?? ''
            return (
              <Reveal key={feat.label} variant="scale" delay={i * 140} className={`flex flex-col items-center gap-4 ${tilt}`}>
                <MotionConfig reducedMotion="never">
                  <div className="relative overflow-hidden h-[405px]" style={{ width: 202 }}>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 scale-[0.78] origin-top">
                      <TiltPhone screen={feat.screen} />
                    </div>
                  </div>
                </MotionConfig>
                <div className="flex items-center gap-2 px-4 py-2 bg-surface rounded-full shadow-card border border-border/40">
                  <Icon name={feat.icon} size={13} className="text-primary" />
                  <span className="text-xs font-semibold text-ink whitespace-nowrap">{feat.label}</span>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function UserTypesSection() {
  return (
    <section className="py-16 md:py-24 bg-warm-50">
      <div className="max-w-5xl mx-auto px-5 md:px-8">
        <Reveal variant="up" className="text-center mb-12">
          <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight">
            Dành cho mọi thế hệ trong nhà
          </h2>
          <p className="mt-4 text-base md:text-lg text-ink-soft font-medium max-w-lg mx-auto leading-relaxed">
            Giao diện thích nghi — hiện đại cho giới trẻ, đơn giản cho người thân.
          </p>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {USER_TYPES.map((ut, i) => (
            <Reveal
              key={ut.tag}
              variant={i === 0 ? 'left' : 'right'}
              delay={i * 100}
              className="bg-surface rounded-[28px] p-10 md:p-12 shadow-card hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary-light text-primary text-sm font-semibold mb-5">
                <span className="text-base">{ut.emoji}</span>
                <span>{ut.tag}</span>
              </div>
              <h3 className="font-display text-xl md:text-[26px] font-bold text-ink tracking-tight mb-3 leading-tight">
                {ut.title}
              </h3>
              <p className="text-sm md:text-base text-ink-soft leading-relaxed mb-6">{ut.desc}</p>
              <ul className="flex flex-col gap-3">
                {ut.features.map(f => (
                  <li key={f} className="flex items-center gap-3">
                    <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                      <Icon name="check" size={10} className="text-white" />
                    </span>
                    <span className="text-sm text-ink">{f}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeatureShowcaseSection({ feature, onCtaClick }: { feature: FeatureShowcase; onCtaClick: () => void }) {
  const textContent = (
    <Reveal variant={feature.flip ? 'right' : 'left'} className="flex-1 max-w-[480px]">
      <span className="inline-block px-3 py-1 rounded-full bg-primary-light text-primary text-[11px] font-semibold mb-5 uppercase tracking-widest">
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
      <Button variant="outline" onClick={onCtaClick}>Dùng thử miễn phí</Button>
    </Reveal>
  )

  const phoneContent = (
    <Reveal variant={feature.flip ? 'left' : 'right'} delay={100} className="flex-shrink-0 flex items-center justify-center">
      <MotionConfig reducedMotion="never">
        <TiltPhone screen={feature.screen} />
      </MotionConfig>
    </Reveal>
  )

  return (
    <section className={`py-16 md:py-24 ${feature.bgClass}`}>
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <div className={`flex flex-col gap-12 md:gap-20 ${feature.flip ? 'md:flex-row-reverse' : 'md:flex-row'} items-center`}>
          {textContent}
          {phoneContent}
        </div>
      </div>
    </section>
  )
}

function TestimonialsSection() {
  const [active, setActive] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setActive(p => (p + 1) % TESTIMONIALS.length), 4000)
    return () => clearInterval(t)
  }, [])

  return (
    <section className="py-16 md:py-24 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <Reveal variant="fade" className="text-center mb-12">
          <p className="text-primary text-[11px] font-semibold uppercase tracking-widest mb-3">Đánh giá</p>
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            Trải nghiệm từ người dùng
          </h2>
        </Reveal>

        {/* Desktop: grid */}
        <div className="hidden md:grid grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} variant="up" delay={i * 130}
              className="bg-warm-50 rounded-card p-7 flex flex-col gap-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300"
            >
              <div className="flex gap-0.5">
                {[0,1,2,3,4].map(j => <Icon key={j} name="star" size={15} weight="fill" className="text-primary" />)}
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
            </Reveal>
          ))}
        </div>

        {/* Mobile: auto-carousel */}
        <div className="md:hidden relative">
          <div className="overflow-hidden">
            <MotionConfig reducedMotion="never">
              <motion.div
                key={active}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="bg-warm-50 rounded-card p-7 flex flex-col gap-4"
              >
                <div className="flex gap-0.5">
                  {[0,1,2,3,4].map(j => <Icon key={j} name="star" size={15} weight="fill" className="text-primary" />)}
                </div>
                <p className="text-sm text-ink leading-relaxed">"{TESTIMONIALS[active].body}"</p>
                <div className="flex items-center gap-3 pt-3 border-t border-border/40">
                  <div className="w-10 h-10 rounded-full bg-primary-light text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                    {TESTIMONIALS[active].initial}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">{TESTIMONIALS[active].name}</p>
                    <p className="text-xs text-ink-faint">{TESTIMONIALS[active].role}</p>
                  </div>
                </div>
              </motion.div>
            </MotionConfig>
          </div>
          <div className="flex justify-center gap-2 mt-5">
            {TESTIMONIALS.map((_, i) => (
              <button key={i} onClick={() => setActive(i)}
                className={`w-2 h-2 rounded-full transition-all duration-200 ${i === active ? 'bg-primary w-5' : 'bg-border'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function AboutTeaserSection({ onAboutClick }: { onAboutClick: () => void }) {
  const TEAM_INITIALS = [
    { init: 'A', color: 'bg-primary',       name: 'Anh Phương' },
    { init: 'T', color: 'bg-secondary',     name: 'Tiến Tài' },
    { init: 'P', color: 'bg-warm-400',      name: 'Thảo Phương' },
    { init: 'H', color: 'bg-primary/70',    name: 'Đình Huy' },
    { init: 'M', color: 'bg-secondary/70',  name: 'Bảo Minh' },
    { init: 'L', color: 'bg-warm-400/70',   name: 'Hương Linh' },
  ]
  return (
    <section className="py-16 md:py-24 bg-warm-50">
      <div className="max-w-5xl mx-auto px-5 md:px-8 text-center">
        <Reveal variant="up">
          <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-7 shadow-sm">
            <Icon name="users" size={13} className="text-primary" />
            <span className="text-xs font-semibold text-ink">Nhóm thực hiện</span>
          </div>
          <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight leading-tight">
            Đằng sau Golden Memories
          </h2>
          <p className="mt-4 text-base md:text-[17px] text-ink-soft font-medium max-w-xl mx-auto leading-relaxed">
            Một nhóm sinh viên FPT xây dựng {APP_NAME} từ tấm lòng, với mong muốn giúp những gia đình sống xa nhau vẫn luôn gần nhau.
          </p>
        </Reveal>
        <div className="mt-10 flex items-center justify-center gap-3 flex-wrap">
          {TEAM_INITIALS.map((m, i) => (
            <Reveal key={m.init} variant="scale" delay={100 + i * 60} className="flex flex-col items-center gap-2">
              <div className={`w-14 h-14 rounded-2xl ${m.color} flex items-center justify-center shadow-sm hover:scale-110 transition-transform duration-200`}>
                <span className="text-white text-lg font-bold">{m.init}</span>
              </div>
              <span className="text-xs text-ink-soft font-medium">{m.name}</span>
            </Reveal>
          ))}
        </div>
        <div className="mt-10">
          <button onClick={onAboutClick}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
          >
            Đọc câu chuyện của chúng tôi
            <Icon name="arrow-right" size={14} />
          </button>
        </div>
      </div>
    </section>
  )
}

function PricingTeaserSection({ onCtaClick }: { onCtaClick: () => void }) {
  const plans = [
    { key: 'free' as const,        cta: 'Bắt đầu miễn phí' },
    { key: 'basic' as const,       cta: 'Chọn Basic' },
    { key: 'premium' as const,     cta: 'Chọn Premium', popular: true },
    { key: 'family_plus' as const, cta: 'Chọn Family+' },
  ]
  return (
    <section className="py-16 md:py-24 bg-surface">
      <div className="max-w-6xl mx-auto px-5 md:px-8">
        <Reveal variant="fade" className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-4 py-1.5 mb-5">
            <Icon name="wallet" size={13} className="text-primary" />
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">Gói dịch vụ</span>
          </div>
          <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight">
            Lựa chọn gói phù hợp với bạn
          </h2>
          <p className="mt-4 text-base md:text-[17px] text-ink-soft font-medium max-w-lg mx-auto leading-relaxed">
            Bắt đầu miễn phí — nâng cấp bất kỳ lúc nào khi gia đình bạn cần thêm.
          </p>
        </Reveal>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {plans.map((p, pi) => {
            const data = PLANS[p.key]
            const storageLabel = `${data.storageGb} GB`
            const isFree = p.key === 'free'
            const isPopular = 'popular' in p && p.popular
            return (
              <Reveal
                key={p.key}
                variant="up"
                delay={pi * 100}
                className={`relative rounded-card p-5 flex flex-col gap-3 transition-all duration-300 hover:-translate-y-1 ${
                  isPopular
                    ? 'bg-primary text-white shadow-premium ring-2 ring-primary hover:shadow-lg overflow-hidden'
                    : isFree
                      ? 'bg-warm-50 border border-border/60 shadow-card hover:shadow-md'
                      : 'bg-surface border border-border/60 shadow-card hover:shadow-md'
                }`}
              >
                {/* Shimmer for premium */}
                {isPopular && (
                  <div
                    className="absolute inset-0 pointer-events-none animate-shimmer"
                    style={{
                      background: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)',
                      backgroundSize: '200% auto',
                    }}
                  />
                )}
                {isPopular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-secondary text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md whitespace-nowrap">
                    Phổ biến nhất
                  </span>
                )}
                <p className={`text-[10px] font-semibold uppercase tracking-wide ${isPopular ? 'text-white/80' : 'text-ink-faint'}`}>{data.label}</p>
                {isFree ? (
                  <p className="font-display text-xl font-bold text-ink">Miễn phí</p>
                ) : (
                  <p className={`font-display text-xl font-bold ${isPopular ? 'text-white' : 'text-ink'}`}>
                    {new Intl.NumberFormat('vi-VN').format(data.price)}đ
                    <span className={`text-xs font-medium ml-1 ${isPopular ? 'text-white/70' : 'text-ink-faint'}`}>/th</span>
                  </p>
                )}
                <p className={`text-[11px] ${isPopular ? 'text-white/70' : 'text-ink-faint'}`}>{storageLabel} · {data.maxMembers} thành viên</p>
                <button
                  onClick={onCtaClick}
                  className={`mt-2 w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    isPopular
                      ? 'bg-white text-primary hover:bg-white/90'
                      : 'border border-primary text-primary hover:bg-primary/5'
                  }`}
                >
                  {p.cta}
                </button>
              </Reveal>
            )
          })}
        </div>
        <p className="mt-6 text-center text-xs text-ink-faint">
          Ảnh đã lưu không bao giờ bị xoá khi thay đổi gói. Xem{' '}
          <button onClick={() => onCtaClick()} className="text-primary font-semibold hover:underline">bảng giá đầy đủ</button>
        </p>
      </div>
    </section>
  )
}

function Confetti() {
  const pieces = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    color: ['bg-primary', 'bg-secondary', 'bg-warm-400', 'bg-primary/60', 'bg-secondary/60'][i % 5],
    dur: `${1.2 + Math.random() * 1.4}s`,
    spin: `${180 + Math.random() * 360}deg`,
    delay: `${Math.random() * 0.6}s`,
    size: Math.random() > 0.5 ? 'w-2 h-2' : 'w-1.5 h-3',
    top: `${10 + Math.random() * 30}%`,
  }))
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {pieces.map(p => (
        <div
          key={p.id}
          className={`absolute rounded-sm ${p.color} ${p.size} animate-confetti-fall`}
          style={{
            left: p.left,
            top: p.top,
            '--dur': p.dur,
            '--spin': p.spin,
            animationDelay: p.delay,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

function CtaSection({ onCtaClick }: { onCtaClick: () => void }) {
  const [ctaRef, ctaVisible] = useReveal({ threshold: 0.3 })
  return (
    <section
      ref={ctaRef as React.RefObject<HTMLElement>}
      className="relative overflow-hidden bg-primary"
      style={{ background: 'linear-gradient(135deg, rgb(var(--color-primary)) 0%, rgb(var(--color-secondary)) 100%)' }}
    >
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 -left-12 w-96 h-96 rounded-full bg-white/10" />
      </div>
      {ctaVisible && <Confetti />}
      <div className="relative max-w-3xl mx-auto px-5 md:px-8 py-20 md:py-28 text-center text-white">
        <Reveal variant="up">
          <h2 className="font-display text-2xl md:text-[52px] font-bold tracking-tight leading-tight">
            Bắt đầu giữ những kỷ niệm<br className="hidden md:block" /> cho gia đình mình hôm nay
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
        </Reveal>
      </div>
    </section>
  )
}

// ─── PAGE ────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const navigate = useNavigate()
  const authed = useAuthStore(s => s.isAuthenticated)
  const go = () => navigate(authed ? '/' : '/login')

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        <Banner2010 />
        <HeroSection onCtaClick={go} />
        <StatsSection />
        <BannerSection />
        <HowItWorksSection />
        <FeaturePhonesSection />
        <UserTypesSection />
        {FEATURE_SHOWCASES.map(feature => (
          <FeatureShowcaseSection key={feature.title} feature={feature} onCtaClick={go} />
        ))}
        <TestimonialsSection />
        <AboutTeaserSection onAboutClick={() => navigate('/about')} />
        <PricingTeaserSection onCtaClick={() => navigate('/pricing')} />
        <CtaSection onCtaClick={go} />
      </main>
      <PublicFooter />
    </div>
  )
}
