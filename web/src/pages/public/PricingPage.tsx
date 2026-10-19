import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PLANS, SUPPORT_EMAIL } from '../../config/constants'
import { Reveal } from '../../components/Reveal'

const PLAN_FEATURES: Record<string, { text: string; included: boolean }[]> = {
  free: [
    { text: '3 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 4 thành viên', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch & sự kiện cơ bản', included: true },
    { text: 'Nhập chỉ số sức khỏe cơ bản', included: true },
    { text: 'Cây gia phả 2 thế hệ', included: true },
    { text: '1 Quản trị viên', included: true },
    { text: 'Ảnh chất lượng cao / video dài', included: false },
    { text: 'Nhắc hẹn nâng cao', included: false },
  ],
  basic: [
    { text: '20 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 12 thành viên', included: true },
    { text: 'Ảnh chất lượng cao, video ≤3 phút', included: true },
    { text: 'Nhắc hẹn cá nhân hóa & giao việc', included: true },
    { text: 'Biểu đồ sức khỏe & nhắc thuốc', included: true },
    { text: 'Cây gia phả chi tiết + ghi âm', included: true },
    { text: 'Tối đa 2 Admin', included: true },
    { text: 'Ảnh gốc / video HD', included: false },
    { text: 'Đồng bộ Google/Apple Calendar', included: false },
  ],
  premium: [
    { text: '50 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 24 thành viên', included: true },
    { text: 'Ảnh gốc, video HD ≤15 phút', included: true },
    { text: 'Đồng bộ Google/Apple Calendar', included: true },
    { text: 'Chia sẻ hồ sơ y tế & cảnh báo', included: true },
    { text: 'Video kỷ niệm hàng tháng', included: true },
    { text: 'Tối đa 4 Admin', included: true },
    { text: 'Hỗ trợ ưu tiên 24h', included: true },
    { text: 'Không quảng cáo', included: true },
  ],
  family_plus: [
    { text: '100 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 48 thành viên', included: true },
    { text: 'Ảnh gốc, video Full HD không giới hạn', included: true },
    { text: 'AI gợi ý lịch trình thông minh', included: true },
    { text: 'Đồng bộ thiết bị thông minh', included: true },
    { text: 'Video kỷ niệm + in ảnh Photobook', included: true },
    { text: 'Không giới hạn Admin', included: true },
    { text: 'Hỗ trợ 24/7 qua Hotline/Zalo', included: true },
    { text: 'Không quảng cáo', included: true },
  ],
}

function formatPrice(price: number) {
  return price === 0 ? 'Miễn phí' : new Intl.NumberFormat('vi-VN').format(price) + 'đ'
}

export default function PricingPage() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({ name: '', email: '', subject: 'Bảng giá', message: '' })
  const [submitted, setSubmitted] = useState(false)

  const plans: { key: keyof typeof PLANS; name: string; popular: boolean; cta: string; featureIcon: IconName }[] = [
    { key: 'free',        name: PLANS.free.label,        popular: false, cta: 'Bắt đầu miễn phí', featureIcon: 'gift'    },
    { key: 'basic',       name: PLANS.basic.label,       popular: false, cta: 'Chọn Basic',        featureIcon: 'star'    },
    { key: 'premium',     name: PLANS.premium.label,     popular: true,  cta: 'Chọn Premium',      featureIcon: 'crown'   },
    { key: 'family_plus', name: PLANS.family_plus.label, popular: false, cta: 'Chọn Family+',      featureIcon: 'users'   },
  ]

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-warm-50 pt-[100px] pb-16 md:pb-20 relative overflow-hidden">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center relative z-10">
            <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-7 shadow-sm">
              <Icon name="wallet" size={13} className="text-primary" />
              <span className="text-xs font-semibold text-ink">Gói dịch vụ</span>
            </div>
            <h1 className="font-display text-3xl md:text-[62px] font-bold text-ink tracking-tight leading-tight">
              Bảng giá Golden Memories
              <span className="block text-primary">Lựa chọn gói phù hợp với bạn</span>
            </h1>
            <p className="mt-5 text-base md:text-[19px] text-ink-soft font-medium max-w-xl mx-auto leading-relaxed">
              Mỗi gia đình có một cách kết nối khác nhau. Chọn gói phù hợp với số lượng thành viên, nhu cầu lưu trữ và mức độ đồng hành mà gia đình bạn mong muốn.
            </p>
          </div>
        </section>

        {/* Pricing cards */}
        <section className="py-12 md:py-16 bg-surface">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
              {plans.map((plan, pi) => {
                const planData = PLANS[plan.key]
                const features = PLAN_FEATURES[plan.key] ?? []
                const storageLabel = planData.storageGb < 1 ? `${planData.storageGb * 1024} MB` : `${planData.storageGb} GB`

                return (
                  <Reveal
                    key={plan.key}
                    variant="up"
                    delay={pi * 100}
                    className={`relative rounded-card p-6 flex flex-col ${
                      plan.popular
                        ? 'bg-primary text-white shadow-premium ring-2 ring-primary lg:-mt-4 lg:pb-10'
                        : 'bg-surface border border-border/60 shadow-card hover:shadow-md transition-shadow duration-300'
                    }`}
                  >
                    {plan.popular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-secondary text-white text-xs font-bold px-4 py-1 rounded-full shadow-md whitespace-nowrap">
                        Phổ biến nhất
                      </span>
                    )}
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${plan.popular ? 'bg-white/20' : 'bg-primary-light text-primary'}`}>
                      <Icon name={plan.featureIcon} size={20} className={plan.popular ? 'text-white' : ''} />
                    </div>
                    <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${plan.popular ? 'text-white/80' : 'text-ink-faint'}`}>
                      {plan.name}
                    </p>
                    <p className={`font-display text-2xl font-bold mb-1 ${plan.popular ? 'text-white' : 'text-ink'}`}>
                      {formatPrice(planData.price)}
                    </p>
                    <p className={`text-xs mb-5 ${plan.popular ? 'text-white/70' : 'text-ink-faint'}`}>
                      {planData.price > 0 ? '/tháng · ' : ''}{storageLabel} · {planData.maxMembers} thành viên
                    </p>
                    <ul className="flex flex-col gap-2.5 flex-1 mb-7">
                      {features.map(f => (
                        <li key={f.text} className="flex items-start gap-2">
                          <span className={`flex-shrink-0 mt-0.5 ${
                            f.included
                              ? (plan.popular ? 'text-white' : 'text-primary')
                              : (plan.popular ? 'text-white/30' : 'text-ink-faint/40')
                          }`}>
                            <Icon name={f.included ? 'check' : 'x'} size={14} />
                          </span>
                          <span className={`text-xs font-medium ${
                            f.included
                              ? (plan.popular ? 'text-white' : 'text-ink')
                              : (plan.popular ? 'text-white/50' : 'text-ink-faint')
                          }`}>
                            {f.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant={plan.popular ? 'dark' : 'outline'}
                      onClick={() => navigate('/login')}
                      className="w-full"
                    >
                      {plan.cta}
                    </Button>
                  </Reveal>
                )
              })}
            </div>
            <p className="mt-8 text-center text-xs text-ink-faint">
              Ảnh đã lưu không bao giờ bị xoá khi thay đổi gói. Huỷ bất kỳ lúc nào.
            </p>
          </div>
        </section>

        {/* Contact form */}
        <section className="py-14 md:py-20 bg-surface">
          <div className="max-w-2xl mx-auto px-5 md:px-8">
            <div className="text-center mb-10">
              <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
                Chúng tôi có thể giúp gì cho bạn?
              </h2>
              <p className="mt-3 text-sm md:text-base text-ink-soft font-medium leading-relaxed">
                Gửi câu hỏi hoặc vấn đề bạn đang gặp phải. Đội ngũ Golden Memories<br className="hidden md:block" /> sẽ tiếp nhận và hỗ trợ bạn.
              </p>
            </div>
            {submitted ? (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-primary-light rounded-full flex items-center justify-center mx-auto mb-4">
                  <Icon name="check" size={28} className="text-primary" />
                </div>
                <p className="text-lg font-semibold text-ink mb-2">{SUPPORT_EMAIL ? 'Đã mở ứng dụng email!' : 'Đã ghi nhận!'}</p>
                <p className="text-sm text-ink-soft">
                  {SUPPORT_EMAIL
                    ? <>Hoàn tất gửi qua ứng dụng email của bạn, hoặc liên hệ trực tiếp: <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-primary underline">{SUPPORT_EMAIL}</a></>
                    : 'Vui lòng liên hệ chúng tôi qua kênh hỗ trợ trong ứng dụng.'}
                </p>
              </div>
            ) : (
              <form
                className="flex flex-col gap-5"
                onSubmit={e => {
                  e.preventDefault()
                  if (SUPPORT_EMAIL) {
                    const body = `Họ tên: ${formData.name}\n\n${formData.message}`
                    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent(body)}`
                  }
                  setSubmitted(true)
                }}
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-ink">Họ và tên</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData(d => ({ ...d, name: e.target.value }))}
                    className="w-full border border-border/60 rounded-xl px-4 py-3 text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    placeholder="Nguyễn Văn A"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-ink">Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={e => setFormData(d => ({ ...d, email: e.target.value }))}
                    className="w-full border border-border/60 rounded-xl px-4 py-3 text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    placeholder="email@example.com"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-ink">Chủ đề</label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={e => setFormData(d => ({ ...d, subject: e.target.value }))}
                    className="w-full border border-border/60 rounded-xl px-4 py-3 text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-ink">Nội dung cần hỗ trợ</label>
                  <textarea
                    required
                    rows={5}
                    value={formData.message}
                    onChange={e => setFormData(d => ({ ...d, message: e.target.value }))}
                    className="w-full border border-border/60 rounded-xl px-4 py-3 text-sm text-ink bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none"
                    placeholder="Mô tả câu hỏi hoặc vấn đề của bạn..."
                  />
                </div>
                <Button type="submit" size="lg" className="w-full">
                  Gửi yêu cầu hỗ trợ
                </Button>
                {SUPPORT_EMAIL && (
                  <p className="text-center text-xs text-ink-faint">
                    Hoặc email:{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary font-semibold hover:underline">
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                )}
              </form>
            )}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
