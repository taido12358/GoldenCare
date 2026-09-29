import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PLANS } from '../../config/constants'

const PLAN_FEATURES: Record<string, { text: string; included: boolean }[]> = {
  free: [
    { text: '2 GB dung lượng lưu trữ', included: true },
    { text: 'Thành viên gia đình không giới hạn', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm thông minh', included: true },
    { text: 'Nhắc uống thuốc', included: true },
    { text: 'Widget màn hình chính', included: false },
    { text: 'Sao lưu đám mây nâng cao', included: false },
    { text: 'Hỗ trợ ưu tiên', included: false },
  ],
  premium: [
    { text: '10 GB dung lượng lưu trữ', included: true },
    { text: 'Thành viên gia đình không giới hạn', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm thông minh', included: true },
    { text: 'Nhắc uống thuốc', included: true },
    { text: 'Widget màn hình chính', included: true },
    { text: 'Sao lưu đám mây nâng cao', included: true },
    { text: 'Hỗ trợ ưu tiên', included: false },
  ],
  family_plus: [
    { text: '50 GB dung lượng lưu trữ', included: true },
    { text: 'Thành viên gia đình không giới hạn', included: true },
    { text: 'Dòng thời gian kỷ niệm', included: true },
    { text: 'Lịch Âm thông minh', included: true },
    { text: 'Nhắc uống thuốc', included: true },
    { text: 'Widget màn hình chính', included: true },
    { text: 'Sao lưu đám mây nâng cao', included: true },
    { text: 'Hỗ trợ ưu tiên', included: true },
  ],
}

const FAQ_ITEMS = [
  {
    q: 'Gói miễn phí có đủ dùng không?',
    a: 'Gói miễn phí với 2 GB phù hợp để bắt đầu. Bạn có thể lưu hàng trăm ảnh và dùng đầy đủ tính năng cốt lõi như lịch Âm, nhắc thuốc và dòng thời gian.',
  },
  {
    q: 'Tôi có thể nâng/hạ gói bất kỳ lúc nào không?',
    a: 'Được. Nâng gói có hiệu lực ngay lập tức. Hạ gói có hiệu lực từ chu kỳ thanh toán tiếp theo. Ảnh đã lưu không bị xoá khi hạ gói — chỉ khoá tải lên mới.',
  },
  {
    q: 'Thanh toán như thế nào?',
    a: 'Hiện hỗ trợ chuyển khoản ngân hàng và ví điện tử (MoMo, ZaloPay). Bạn sẽ nhận hướng dẫn sau khi chọn gói trong ứng dụng.',
  },
  {
    q: 'Có hỗ trợ hoàn tiền không?',
    a: 'Trong vòng 7 ngày đầu nếu chưa dùng dung lượng vượt gói miễn phí, chúng tôi sẽ hoàn tiền 100%. Liên hệ hỗ trợ để yêu cầu.',
  },
  {
    q: 'Ảnh của tôi có bị xoá nếu tôi hủy gói không?',
    a: 'Không bao giờ. Đây là nguyên tắc bất biến của Golden Memories. Hủy gói chỉ khoá tải lên ảnh mới — ảnh cũ luôn an toàn.',
  },
]

function formatPrice(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ'
}

export default function PricingPage() {
  const navigate = useNavigate()
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  const plans = [
    {
      key: 'free',
      name: 'Cơ bản',
      price: PLANS.free.price,
      storage: PLANS.free.storageGb,
      features: PLAN_FEATURES.free,
      popular: false,
      cta: 'Bắt đầu miễn phí',
      featureIcon: 'shield' as IconName,
    },
    {
      key: 'premium',
      name: 'Premium',
      price: PLANS.premium.price,
      storage: PLANS.premium.storageGb,
      features: PLAN_FEATURES.premium,
      popular: true,
      cta: 'Chọn Premium',
      featureIcon: 'star' as IconName,
    },
    {
      key: 'family_plus',
      name: 'Gia đình+',
      price: PLANS.family_plus.price,
      storage: PLANS.family_plus.storageGb,
      features: PLAN_FEATURES.family_plus,
      popular: false,
      cta: 'Chọn Gia đình+',
      featureIcon: 'users' as IconName,
    },
  ]

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-warm-50 py-16 md:py-20">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center">
            <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Bảng giá</p>
            <h1 className="font-display text-3xl md:text-[40px] font-bold text-ink tracking-tight">
              Lựa chọn gói phù hợp
            </h1>
            <p className="mt-4 text-base text-ink-soft font-medium max-w-lg mx-auto">
              Bắt đầu miễn phí, nâng cấp khi gia đình bạn lớn hơn. Không phí ẩn, không hợp đồng ràng buộc.
            </p>
          </div>
        </section>

        {/* Pricing cards */}
        <section className="py-12 md:py-16 bg-surface">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {plans.map(plan => (
                <div
                  key={plan.key}
                  className={`relative rounded-card p-7 flex flex-col ${
                    plan.popular
                      ? 'bg-primary text-white shadow-premium ring-2 ring-primary md:-mt-4 md:pb-11'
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
                  <p className={`text-sm font-semibold uppercase tracking-wide mb-2 ${plan.popular ? 'text-white/80' : 'text-ink-faint'}`}>
                    {plan.name}
                  </p>
                  <p className={`font-display text-3xl font-bold mb-1 ${plan.popular ? 'text-white' : 'text-ink'}`}>
                    {formatPrice(plan.price)}
                  </p>
                  <p className={`text-xs mb-6 ${plan.popular ? 'text-white/70' : 'text-ink-faint'}`}>
                    /tháng · {plan.storage} GB dung lượng
                  </p>
                  <ul className="flex flex-col gap-3 flex-1 mb-8">
                    {plan.features.map(f => (
                      <li key={f.text} className="flex items-start gap-2.5">
                        <span className={`flex-shrink-0 mt-0.5 ${
                          f.included
                            ? (plan.popular ? 'text-white' : 'text-primary')
                            : (plan.popular ? 'text-white/30' : 'text-ink-faint/40')
                        }`}>
                          <Icon name={f.included ? 'check' : 'x'} size={16} />
                        </span>
                        <span className={`text-sm font-medium ${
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
              ))}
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
        <section className="bg-figma-gradient">
          <div className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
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
