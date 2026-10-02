import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PLANS } from '../../config/constants'

const PLAN_FEATURES: Record<string, { text: string; included: boolean }[]> = {
  free: [
    { text: '500 MB lưu trữ đám mây', included: true },
    { text: '1 thành viên', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm cơ bản', included: true },
    { text: 'BMI & nhắc 1 thuốc/ngày', included: true },
    { text: 'Tối đa 3 sự kiện/tháng', included: true },
    { text: 'Lưu ảnh vĩnh viễn', included: false },
    { text: 'Sức khỏe nâng cao', included: false },
    { text: 'Sự kiện không giới hạn', included: false },
  ],
  basic: [
    { text: '2 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 3 thành viên', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm cơ bản', included: true },
    { text: 'Chỉ số sức khỏe cơ bản', included: true },
    { text: 'Tối đa 10 sự kiện/tháng', included: true },
    { text: 'Lưu ảnh vĩnh viễn', included: true },
    { text: 'Sức khỏe nâng cao', included: false },
    { text: 'Sự kiện không giới hạn', included: false },
  ],
  premium: [
    { text: '10 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 6 thành viên', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm thông minh', included: true },
    { text: 'Sức khỏe nâng cao & cảnh báo', included: true },
    { text: 'Sự kiện không giới hạn', included: true },
    { text: 'Lưu ảnh gốc + video', included: true },
    { text: 'Hỗ trợ ưu tiên 24h', included: true },
    { text: 'Không quảng cáo', included: true },
  ],
  family_plus: [
    { text: '50 GB lưu trữ đám mây', included: true },
    { text: 'Tối đa 12 thành viên', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm thông minh', included: true },
    { text: 'Đầy đủ tính năng sức khỏe', included: true },
    { text: 'Sự kiện không giới hạn', included: true },
    { text: 'Lưu ảnh HD + video Full HD', included: true },
    { text: 'Hỗ trợ 24/7 qua Hotline/Zalo', included: true },
    { text: 'Không quảng cáo', included: true },
  ],
}

const FAQ_ITEMS = [
  {
    q: 'Gói miễn phí có gì?',
    a: 'Gói miễn phí cho 1 thành viên với 500 MB lưu trữ, đủ để trải nghiệm dòng thời gian kỷ niệm, lịch Âm cơ bản và nhắc thuốc. Muốn mời thêm người thân và lưu ảnh vĩnh viễn, nâng lên gói BASIC.',
  },
  {
    q: 'Tôi có thể nâng/hạ gói bất kỳ lúc nào không?',
    a: 'Được. Nâng gói có hiệu lực ngay lập tức. Hạ gói có hiệu lực từ chu kỳ thanh toán tiếp theo. Ảnh đã lưu không bị xoá khi hạ gói — chỉ khoá tải lên mới.',
  },
  {
    q: 'Thanh toán như thế nào?',
    a: 'Hiện hỗ trợ chuyển khoản ngân hàng qua QR code (MB Bank). Bạn sẽ nhận QR tức thì sau khi chọn gói trong ứng dụng.',
  },
  {
    q: 'Có hỗ trợ hoàn tiền không?',
    a: 'Trong vòng 7 ngày đầu nếu chưa dùng dung lượng vượt gói miễn phí, chúng tôi sẽ hoàn tiền 100%. Liên hệ hỗ trợ để yêu cầu.',
  },
  {
    q: 'Ảnh của tôi có bị xoá nếu tôi hủy gói không?',
    a: 'Không bao giờ. Đây là nguyên tắc bất biến của Golden Memories. Hủy gói chỉ khoá tải lên ảnh mới — ảnh cũ luôn an toàn.',
  },
  {
    q: 'Sự khác biệt giữa BASIC và PREMIUM là gì?',
    a: 'BASIC phù hợp gia đình nhỏ (tối đa 3 người) với 2 GB và 10 sự kiện/tháng. PREMIUM mở rộng lên 6 người, 10 GB, sự kiện không giới hạn, cảnh báo sức khỏe tự động và không quảng cáo.',
  },
]

function formatPrice(price: number) {
  return price === 0 ? 'Miễn phí' : new Intl.NumberFormat('vi-VN').format(price) + 'đ'
}

export default function PricingPage() {
  const navigate = useNavigate()
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  const plans: { key: keyof typeof PLANS; name: string; popular: boolean; cta: string; featureIcon: IconName }[] = [
    { key: 'free',        name: PLANS.free.label,        popular: false, cta: 'Bắt đầu miễn phí', featureIcon: 'shield'  },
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
            <h1 className="font-display text-3xl md:text-[48px] font-bold text-ink tracking-tight leading-tight">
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
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
              {plans.map(plan => {
                const planData = PLANS[plan.key]
                const features = PLAN_FEATURES[plan.key] ?? []
                const storageLabel = planData.storageGb < 1 ? `${planData.storageGb * 1024} MB` : `${planData.storageGb} GB`

                return (
                  <div
                    key={plan.key}
                    className={`relative rounded-card p-6 flex flex-col ${
                      plan.popular
                        ? 'bg-primary text-white shadow-premium ring-2 ring-primary lg:-mt-4 lg:pb-10'
                        : 'bg-surface border border-border/60 shadow-card'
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
                  </div>
                )
              })}
            </div>
            <p className="mt-8 text-center text-xs text-ink-faint">
              Ảnh đã lưu không bao giờ bị xoá khi thay đổi gói. Huỷ bất kỳ lúc nào.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-12 md:py-20 bg-warm-50">
          <div className="max-w-2xl mx-auto px-5 md:px-8">
            <div className="text-center mb-10">
              <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">FAQ</p>
              <h2 className="font-display text-2xl md:text-[28px] font-bold text-ink tracking-tight">
                Câu hỏi thường gặp
              </h2>
            </div>
            <div className="flex flex-col gap-3">
              {FAQ_ITEMS.map((item, i) => (
                <div key={i} className="bg-surface rounded-2xl shadow-card overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between px-5 py-4 text-left gap-3"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  >
                    <span className="text-sm font-semibold text-ink">{item.q}</span>
                    <Icon
                      name="caret-down"
                      size={18}
                      className={`text-ink-faint flex-shrink-0 transition-transform duration-200 ${openFaq === i ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {openFaq === i && (
                    <div className="px-5 pb-4 border-t border-border/40">
                      <p className="text-sm text-ink-soft font-medium leading-relaxed pt-3">{item.a}</p>
                    </div>
                  )}
                </div>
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
              Bắt đầu với gói miễn phí ngay hôm nay
            </h2>
            <p className="mt-3 text-sm text-white/80 font-medium">
              Không cần thẻ tín dụng. Nâng cấp bất kỳ lúc nào khi cần.
            </p>
            <div className="mt-8">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Tạo tài khoản miễn phí
              </Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
