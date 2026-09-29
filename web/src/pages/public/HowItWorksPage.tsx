import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'
import { APP_NAME } from '../../config/constants'

const STEPS: { icon: IconName; title: string; desc: string; detail: string }[] = [
  {
    icon: 'users',
    title: 'Tạo nhóm gia đình',
    desc: 'Chỉ mất 30 giây để lập nhóm gia đình riêng của bạn.',
    detail: 'Đặt tên nhóm, chọn ảnh đại diện và bắt đầu. Nhóm của bạn hoàn toàn riêng tư — chỉ người được mời mới vào được.',
  },
  {
    icon: 'mail-heart',
    title: 'Mời người thân',
    desc: 'Gửi link hoặc mã mời cho ông bà, anh chị em.',
    detail: 'Ông bà có thể tham gia ngay bằng điện thoại mà không cần tài khoản Google hay email phức tạp.',
  },
  {
    icon: 'images',
    title: 'Chia sẻ kỷ niệm',
    desc: 'Đăng ảnh, viết câu chuyện, gắn ngày tháng.',
    detail: 'Tất cả thành viên thấy kỷ niệm mới ngay lập tức. Bình luận, thả tim — gia đình dù xa vẫn như bên nhau.',
  },
  {
    icon: 'heart',
    title: 'Lưu giữ mãi mãi',
    desc: 'Kỷ niệm được lưu an toàn, không bao giờ mất.',
    detail: 'Ảnh được sao lưu tự động. Dù điện thoại hỏng hay đổi máy, kỷ niệm gia đình luôn ở đó.',
  },
]

const FEATURES: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'images',
    title: 'Kỷ niệm',
    desc: 'Dòng thời gian gia đình — lưu ảnh, video và câu chuyện theo từng sự kiện.',
  },
  {
    icon: 'moon',
    title: 'Lịch Âm',
    desc: 'Tự động chuyển đổi Âm-Dương, nhắc ngày giỗ và lễ Tết đúng ngày.',
  },
  {
    icon: 'heart-pulse',
    title: 'Sức khỏe',
    desc: 'Theo dõi bước chân, nhắc uống thuốc và ghi chỉ số sức khỏe ông bà.',
  },
  {
    icon: 'layout',
    title: 'Widget',
    desc: 'Hiển thị thông tin gia đình ngay màn hình chính, không cần mở app.',
  },
]

export default function HowItWorksPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-figma-gradient py-16 md:py-24">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center text-white">
            <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-3">Cách hoạt động</p>
            <h1 className="font-display text-3xl md:text-[42px] font-bold tracking-tight leading-tight">
              Sẵn sàng mỗi một ngày!
            </h1>
            <p className="mt-4 text-base text-white/80 font-medium max-w-lg mx-auto">
              {APP_NAME} được thiết kế để cả gia đình — từ ông bà đến cháu nhỏ — đều dùng được dễ dàng.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Bắt đầu miễn phí
              </Button>
              <button
                onClick={() => navigate('/pricing')}
                className="flex items-center gap-2 px-7 py-3.5 rounded-[16px] border border-white/40 text-white text-base font-semibold hover:bg-white/10 transition-colors"
              >
                Xem bảng giá
              </button>
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="text-center mb-14">
              <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Từng bước</p>
              <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
                {APP_NAME} hoạt động như thế nào?
              </h2>
              <p className="mt-3 text-sm text-ink-soft font-medium max-w-md mx-auto">
                4 bước đơn giản, cả gia đình kết nối ngay hôm nay.
              </p>
            </div>

            <div className="flex flex-col gap-16 md:gap-20">
              {STEPS.map((step, i) => (
                <div
                  key={step.title}
                  className={`flex flex-col md:flex-row items-center gap-10 md:gap-16 ${
                    i % 2 === 1 ? 'md:flex-row-reverse' : ''
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-5">
                      <span className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                        <Icon name={step.icon} size={24} />
                      </span>
                      <span className="font-display text-4xl font-bold text-primary/20 leading-none">
                        0{i + 1}
                      </span>
                    </div>
                    <h3 className="font-display text-xl md:text-2xl font-bold text-ink tracking-tight mb-3">
                      {step.title}
                    </h3>
                    <p className="text-base text-ink font-semibold mb-3">{step.desc}</p>
                    <p className="text-sm text-ink-soft font-medium leading-relaxed">{step.detail}</p>
                  </div>
                  <div className="flex-shrink-0 flex items-center justify-center">
                    <PhoneMockup />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="py-16 md:py-24 bg-warm-50">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12">
              <p className="text-primary text-xs font-semibold uppercase tracking-widest mb-3">Tính năng</p>
              <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
                Một không gian cho những điều quan trọng
              </h2>
              <p className="mt-3 text-sm text-ink-soft font-medium max-w-md mx-auto">
                Mọi thứ gia đình cần — kỷ niệm, lịch Âm, sức khỏe, widget — đều trong một ứng dụng.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {FEATURES.map(f => (
                <div key={f.title} className="bg-surface rounded-card shadow-card p-7 flex gap-5 items-start">
                  <span className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                    <Icon name={f.icon} size={24} />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-ink mb-2">{f.title}</h3>
                    <p className="text-sm text-ink-soft font-medium leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-figma-gradient">
          <div className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
            <h2 className="font-display text-2xl md:text-[32px] font-bold tracking-tight">
              Kết nối gia đình bạn ngay hôm nay
            </h2>
            <p className="mt-3 text-sm text-white/80 font-medium">
              Miễn phí, chỉ mất một phút để tạo nhóm gia đình đầu tiên.
            </p>
            <div className="mt-8">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Bắt đầu miễn phí
              </Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
