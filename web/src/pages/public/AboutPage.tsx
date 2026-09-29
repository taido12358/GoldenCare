import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'
import { APP_NAME, APP_TAGLINE } from '../../config/constants'

const VALUES: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'users',
    title: 'Gia đình là trên hết',
    desc: 'Mọi quyết định sản phẩm đều đặt lợi ích gia đình lên đầu. Chúng tôi không bán dữ liệu, không quảng cáo, không làm người dùng xao nhãng.',
  },
  {
    icon: 'lock',
    title: 'Riêng tư tuyệt đối',
    desc: 'Kỷ niệm của bạn là của bạn. Chỉ thành viên trong gia đình mới xem được — không công khai, không thuật toán đề xuất cho người lạ.',
  },
  {
    icon: 'heart',
    title: 'Đơn giản hóa mọi thứ',
    desc: 'Ông bà 70 tuổi cũng dùng được. Chúng tôi loại bỏ mọi sự phức tạp để gia đình tập trung vào điều quan trọng — kết nối với nhau.',
  },
]

const STATS = [
  { value: '10.000+', label: 'Gia đình đang dùng' },
  { value: '4.9 ★', label: 'Điểm đánh giá' },
  { value: '2024', label: 'Năm ra mắt' },
]

export default function AboutPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-figma-gradient py-16 md:py-24">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center text-white">
            <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-3">Về chúng tôi</p>
            <h1 className="font-display text-3xl md:text-[42px] font-bold tracking-tight">
              {APP_NAME}
            </h1>
            <p className="mt-2 text-lg text-white/80 font-medium">{APP_TAGLINE}</p>
            <p className="mt-5 text-base text-white/70 max-w-xl mx-auto leading-relaxed">
              Chúng tôi tin rằng mọi gia đình xứng đáng có một nơi để lưu giữ những khoảnh khắc đẹp nhất — dù mỗi người ở mỗi nơi.
            </p>
          </div>
        </section>

        {/* Story */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex flex-col md:flex-row items-center gap-12 md:gap-16">
              <div className="flex-1">
                <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Câu chuyện của chúng tôi</p>
                <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight mb-6">
                  Tại sao chúng tôi xây dựng {APP_NAME}?
                </h2>
                <div className="flex flex-col gap-4 text-sm text-ink-soft font-medium leading-relaxed">
                  <p>
                    Chúng tôi bắt đầu từ một vấn đề rất thật: ông bà ở quê, con cháu ở thành phố, mỗi người bận rộn với cuộc sống riêng. Ngày giỗ qua đi mà không ai nhớ. Ảnh gia đình nằm mãi trong điện thoại, chưa ai xem.
                  </p>
                  <p>
                    Các mạng xã hội hiện tại không được thiết kế cho gia đình — quá nhiều quảng cáo, quá nhiều người lạ, giao diện phức tạp khiến ông bà ngại dùng.
                  </p>
                  <p>
                    {APP_NAME} ra đời để giải quyết đúng điều đó: một không gian riêng tư, đơn giản, dành riêng cho gia đình Việt.
                  </p>
                </div>
                <div className="mt-8">
                  <Button onClick={() => navigate('/login')}>
                    Thử ngay miễn phí
                  </Button>
                </div>
              </div>
              <div className="flex-shrink-0 flex items-center justify-center">
                <PhoneMockup />
              </div>
            </div>
          </div>
        </section>

        {/* Values */}
        <section className="py-16 md:py-24 bg-warm-50">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12">
              <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Giá trị cốt lõi</p>
              <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
                Điều chúng tôi tin tưởng
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {VALUES.map(v => (
                <div key={v.title} className="bg-surface rounded-card shadow-card p-7 flex flex-col gap-4">
                  <span className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center">
                    <Icon name={v.icon} size={24} />
                  </span>
                  <h3 className="text-base font-bold text-ink">{v.title}</h3>
                  <p className="text-sm text-ink-soft font-medium leading-relaxed">{v.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="py-12 md:py-16 bg-surface border-y border-border/60">
          <div className="max-w-4xl mx-auto px-5 md:px-8">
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

        {/* CTA */}
        <section className="bg-figma-gradient">
          <div className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
            <h2 className="font-display text-2xl md:text-[32px] font-bold tracking-tight">
              Cùng kết nối gia đình bạn
            </h2>
            <p className="mt-3 text-sm text-white/80 font-medium">
              Miễn phí, dễ dùng, dành riêng cho gia đình bạn.
            </p>
            <div className="mt-8">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Bắt đầu ngay
              </Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
