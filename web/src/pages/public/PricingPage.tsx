import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PublicHeader, PublicFooter, PublicPageHero, PublicCtaSection } from '../../components/public/PublicLayout'
import { PLANS } from '../../config/constants'

// Thiết kế `02 · Trang công khai` → "Bảng giá". Giá, dung lượng, số thành viên và tính năng lấy từ PLANS
// (đồng bộ server/src/routes/subscription.ts) — thiết kế vẽ số minh hoạ khác, không dùng số trong ảnh.

type PlanKey = keyof typeof PLANS

const ORDER: { key: PlanKey; name: string; popular?: boolean }[] = [
  { key: 'free', name: 'Free' },
  { key: 'basic', name: 'Basic' },
  { key: 'premium', name: 'Premium', popular: true },
  { key: 'family_plus', name: 'Family+' },
]

const FAQ = [
  {
    q: 'Ông bà có phải trả tiền không?',
    a: 'Không. Tài khoản của ông bà do con cháu tạo và không bao giờ nhìn thấy màn thanh toán hay giá cả.',
  },
  {
    q: 'Thanh toán bằng cách nào?',
    a: 'Quét mã QR PayOS bằng ứng dụng ngân hàng. Hoá đơn và lịch sử giao dịch lưu trong mục Cài đặt.',
  },
  {
    q: 'Huỷ gói có mất dữ liệu không?',
    a: 'Không. Gói trở về Free khi hết hạn, ảnh cũ giữ nguyên, chỉ khoá tải ảnh mới cho tới khi bạn dọn bớt hoặc nâng cấp lại.',
  },
]

function priceText(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price)
}

export default function PricingPage() {
  const navigate = useNavigate()
  const start = () => navigate('/login')

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>
        <PublicPageHero
          eyebrow="Bảng giá"
          title={<>Trả theo dung lượng<br />cả nhà thật sự dùng</>}
          subtitle="Mọi gói đều có đủ tính năng cho ông bà. Khác nhau ở dung lượng ảnh, audio và vài tiện ích cho con cháu."
        />

        <section className="bg-bg px-4 md:px-6 lg:px-8 pb-12">
          <div className="max-w-[1176px] mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
              {ORDER.map((p, i) => {
                const plan = PLANS[p.key]
                return (
                  <div
                    key={p.key}
                    className={`rounded-3xl border-2 p-6 flex flex-col gap-4 animate-scale-in hover:-translate-y-1 hover:shadow-md transition-all duration-200 ${p.popular ? 'bg-primary-light border-primary' : 'bg-surface border-border'}`}
                    style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-extrabold text-primary-dark">{p.name}</h2>
                      {p.popular && <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-xs font-bold">Phổ biến</span>}
                    </div>
                    <p className="text-ink">
                      <span className="text-[28px] font-extrabold leading-none">{priceText(plan.price)}</span>
                      <span className="ml-1 text-sm text-ink-soft">{plan.price === 0 ? 'đ / mãi mãi' : 'đ / tháng'}</span>
                    </p>
                    <p className="text-sm text-ink-soft">{plan.storageGb} GB ảnh và audio</p>
                    <ul className="space-y-2.5 flex-1">
                      {plan.features.filter(f => !f.includes('GB lưu trữ')).map((f, fi) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-ink animate-slide-right" style={{ animationDelay: `${fi * 40}ms`, opacity: 0 }}>
                          <Icon name="check" size={18} className="text-sage flex-shrink-0 mt-0.5" /> {f}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={start}
                      className={`self-start px-5 py-2.5 rounded-full text-sm font-bold transition ${
                        p.popular ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))] hover:bg-primary-dark' : 'border-2 border-primary text-primary-dark hover:bg-primary-light'
                      }`}
                    >
                      {p.key === 'free' ? 'Bắt đầu miễn phí' : 'Chọn gói này'}
                    </button>
                  </div>
                )
              })}
            </div>
            <p className="mt-4 text-center text-sm text-ink-soft max-w-3xl mx-auto">
              Các tính năng AI (soạn nháp lời chúc, bản tin tuần, quét đơn thuốc) mặc định tắt — quản trị gia đình bật trong Cài đặt → Tính năng AI.
            </p>

            {/* Ràng buộc (iii): hạ gói KHÔNG làm mất ảnh — chỉ khoá tải mới, ảnh cũ giữ nguyên. */}
            <div className="mt-8 flex gap-3 rounded-3xl bg-sage-light px-5 py-5 md:px-6">
              <Icon name="shield" size={24} className="text-sage-dark flex-shrink-0" />
              <div>
                <p className="text-base font-bold text-sage-dark">Hạ gói không bao giờ làm mất ảnh</p>
                <p className="mt-1 text-sm text-ink">
                  Khi gia đình dùng quá dung lượng của gói mới, chúng tôi chỉ khoá việc tải ảnh mới. Toàn bộ ảnh, audio và kỷ niệm cũ vẫn còn nguyên và xem được bình thường.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-surface px-4 md:px-6 lg:px-8 py-12 md:py-16">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-center font-display text-[28px] font-extrabold text-ink">Câu hỏi thường gặp</h2>
            <dl className="mt-7 space-y-4">
              {FAQ.map((f, i) => (
                <div key={f.q} className="rounded-2xl bg-bg px-5 py-4 space-y-1 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
                  <dt className="text-base font-bold text-ink">{f.q}</dt>
                  <dd className="text-sm text-ink-soft">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <div className="bg-bg">
          <PublicCtaSection
            title="Bắt đầu với gói miễn phí"
            subtitle={`Dùng thử ${PLANS.free.storageGb} GB. Nâng cấp bất cứ lúc nào, huỷ bất cứ lúc nào.`}
            cta="Tạo gia đình miễn phí"
            onClick={start}
          />
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
