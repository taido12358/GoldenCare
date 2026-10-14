import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'
import { Reveal } from '../../components/Reveal'

type PhoneScreen = 'register' | 'invite' | 'memories' | 'connect'

const STEPS: {
  num: string
  screen: PhoneScreen
  title: string
  desc: string
  bullets: string[]
  cta: string
}[] = [
  {
    num: '01',
    screen: 'register',
    title: 'Tạo không gian gia đình',
    desc: 'Tạo tài khoản và thiết lập Family Group của riêng bạn chỉ trong vài phút. Đặt tên, chọn ảnh đại diện và bắt đầu hành trình lưu giữ ký ức.',
    bullets: [
      'Đăng ký nhanh với email hoặc số điện thoại',
      'Tuỳ chỉnh hồ sơ và ảnh đại diện gia đình',
      'Cài đặt quyền riêng tư theo nhu cầu',
    ],
    cta: 'Bắt đầu tạo không gian',
  },
  {
    num: '02',
    screen: 'invite',
    title: 'Mời người thân vào không gian chung',
    desc: 'Chỉ cần chia sẻ mã QR hoặc đường link mời, bố mẹ, người thân, anh chị em đều có thể tham gia dễ dàng — kể cả người không quen công nghệ.',
    bullets: [
      'Mời qua QR code, link hoặc số điện thoại',
      'Giao diện thân thiện cho người thân cao tuổi',
      'Người cao tuổi tham gia bằng QR — không cần mật khẩu',
    ],
    cta: 'Xem thêm về tính năng mời',
  },
  {
    num: '03',
    screen: 'memories',
    title: 'Cùng lưu giữ những ký ức đẹp',
    desc: 'Chia sẻ ảnh, ghi lại những khoảnh khắc đáng nhớ, lưu trữ lời chúc mừng và tạo dòng thời gian ký ức cùng cả gia đình theo cách riêng của bạn.',
    bullets: [
      'Album ảnh chung và dòng thời gian gia đình',
      'Ghi chú, lời nhắn và câu chuyện theo sự kiện',
      'Lưu trữ vĩnh viễn, bảo mật và riêng tư',
    ],
    cta: 'Khám phá tính năng ký ức',
  },
  {
    num: '04',
    screen: 'connect',
    title: 'Luôn kết nối mỗi ngày',
    desc: 'Nhắc nhở tự động về các ngày quan trọng, lịch uống thuốc cho người cao tuổi, theo dõi sức khỏe và gửi lời chúc giọng nói — tất cả trong một ứng dụng.',
    bullets: [
      'Lịch sự kiện và nhắc nhở thông minh',
      'Theo dõi sức khỏe và lịch uống thuốc cho người thân',
      'Gửi lời chúc giọng nói, ảnh và tin nhắn hằng ngày',
    ],
    cta: 'Xem tất cả tính năng kết nối',
  },
]

const FEATURES: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'users',
    title: 'Family Group riêng tư',
    desc: 'Không gian số an toàn chỉ dành riêng cho gia đình bạn. Mỗi thành viên, phân quyền và kiểm soát hoàn toàn.',
  },
  {
    icon: 'images',
    title: 'Bảo tàng số',
    desc: 'Lưu giữ ảnh, video và những khoảnh khắc của gia đình trong một không gian chung. Tạo slideshow đẹp từ những khoảnh khắc đáng nhớ.',
  },
  {
    icon: 'heart-pulse',
    title: 'Theo dõi sức khỏe',
    desc: 'Ghi chép và theo dõi chỉ số sức khỏe của các thành viên cao tuổi. Nhắc lịch uống thuốc, khám định kỳ.',
  },
  {
    icon: 'calendar-heart',
    title: 'Lịch sự kiện gia đình',
    desc: 'Cùng xây dựng lịch gia đình, theo dõi các sự kiện, thói quen và hoạt động quan trọng; giúp mọi người biết hôm nay gia đình đang có gì.',
  },
  {
    icon: 'bell',
    title: 'Nhắc nhở thông minh',
    desc: 'Nhắc các thành viên về thuốc, hoạt động, sự kiện, ngày giỗ và ngày kỷ niệm, giúp những lời quan tâm không bị bỏ quên dù mọi người bận rộn.',
  },
  {
    icon: 'shield',
    title: 'Bảo mật tuyệt đối',
    desc: 'Dữ liệu mã hoá đầu cuối, lưu trữ tại Việt Nam. Cam kết không bán thông tin và bảo vệ quyền riêng tư tuyệt đối.',
  },
]

export default function HowItWorksPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-warm-50 pt-[100px] pb-16 md:pb-20 relative overflow-hidden">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center relative z-10">
            {/* Guide badge */}
            <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-8 shadow-sm">
              <Icon name="sparkle" size={13} className="text-primary" />
              <span className="text-xs font-semibold text-ink">Hướng dẫn chi tiết</span>
            </div>
            <h1 className="font-display text-4xl md:text-[56px] font-bold text-ink tracking-tight leading-tight">
              Golden Memories <span className="block">hoạt động như thế nào?</span>
            </h1>
            <p className="mt-5 text-lg md:text-xl text-ink-soft font-medium max-w-xl mx-auto">
              Chỉ vài bước để cả gia đình cùng bắt đầu.
            </p>
            {/* Step nav chips */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              {[
                { n: '1', label: 'Tạo không gian' },
                { n: '2', label: 'Mời người thân' },
                { n: '3', label: 'Lưu giữ ký ức' },
                { n: '4', label: 'Luôn kết nối' },
              ].map((s, i) => (
                <div key={s.n} className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 bg-white border border-border/60 rounded-full pl-1.5 pr-3 py-1 shadow-sm">
                    <div className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">{s.n}</div>
                    <span className="text-xs font-semibold text-ink">{s.label}</span>
                  </div>
                  {i < 3 && <div className="w-4 h-px bg-border/60 hidden sm:block" />}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            {/* Section header */}
            <div className="text-center mb-16 md:mb-20">
              <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-4 py-1.5 mb-5">
                <Icon name="check-circle" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Quy trình 4 bước</span>
              </div>
              <h2 className="font-display text-3xl md:text-[40px] font-bold text-ink tracking-tight">
                Đơn giản từ ngày đầu tiên
              </h2>
            </div>

            <div className="flex flex-col gap-20 md:gap-28">
              {STEPS.map((step, i) => (
                <div
                  key={step.num}
                  className={`flex flex-col md:flex-row items-center gap-10 md:gap-16 ${
                    i % 2 === 1 ? 'md:flex-row-reverse' : ''
                  }`}
                >
                  {/* Text side */}
                  <Reveal variant={i % 2 === 0 ? 'left' : 'right'} className="flex-1 max-w-lg">
                    <div className="flex items-start gap-4 mb-6">
                      <span className="font-display text-7xl md:text-[88px] font-bold text-primary/10 leading-none select-none">
                        {step.num}
                      </span>
                      <div className="pt-2">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Bước {step.num}</span>
                      </div>
                    </div>
                    <h3 className="font-display text-2xl md:text-[36px] font-bold text-ink tracking-tight leading-tight mb-4">
                      {step.title}
                    </h3>
                    <p className="text-base md:text-[17px] text-ink-soft font-medium leading-relaxed mb-6">
                      {step.desc}
                    </p>
                    <ul className="flex flex-col gap-3 mb-8">
                      {step.bullets.map(b => (
                        <li key={b} className="flex items-start gap-3">
                          <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-px">
                            <Icon name="check" size={11} className="text-primary" weight="bold" />
                          </span>
                          <span className="text-sm md:text-[15px] font-medium text-ink">{b}</span>
                        </li>
                      ))}
                    </ul>
                    <Button onClick={() => navigate('/login')} className="flex items-center gap-2">
                      {step.cta}
                      <Icon name="arrow-right" size={14} />
                    </Button>
                  </Reveal>
                  {/* Phone side */}
                  <Reveal variant={i % 2 === 0 ? 'right' : 'left'} delay={100} className="flex-shrink-0 flex items-center justify-center">
                    <PhoneMockup screen={step.screen} />
                  </Reveal>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="py-16 md:py-24 bg-warm-50">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12 md:mb-16">
              <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-5 shadow-sm">
                <Icon name="star" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Tính năng nổi bật</span>
              </div>
              <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight">
                Mọi thứ gia đình bạn cần
              </h2>
              <p className="mt-4 text-base md:text-[18px] text-ink-soft font-medium max-w-xl mx-auto leading-relaxed">
                Được thiết kế với tình yêu thương, để mỗi thành viên — dù trẻ hay già — đều cảm thấy gần nhau hơn.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((f, i) => (
                <Reveal
                  key={f.title}
                  variant="up"
                  delay={i * 80}
                  className="bg-surface rounded-[22px] border border-[#f26a3d14] shadow-card p-7 flex flex-col gap-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center">
                    <Icon name={f.icon} size={24} />
                  </div>
                  <h3 className="text-[18px] font-bold text-ink">{f.title}</h3>
                  <p className="text-[14.5px] text-ink-soft font-medium leading-relaxed">{f.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-primary relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/5" />
            <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white/5" />
          </div>
          <div className="relative max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
            <h2 className="font-display text-2xl md:text-[32px] font-bold tracking-tight">
              Kết nối gia đình bạn ngay hôm nay
            </h2>
            <p className="mt-3 text-sm md:text-base text-white/80 font-medium">
              Miễn phí, chỉ mất vài phút để tạo không gian gia đình đầu tiên.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Bắt đầu miễn phí
              </Button>
              <button
                onClick={() => navigate('/pricing')}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
              >
                Xem bảng giá
              </button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
