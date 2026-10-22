import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'
import { Reveal } from '../../components/Reveal'

const TEAM = [
  { name: 'Nguyễn Anh Phương', role: 'CEO', photo: '/team/anh-phuong.png' },
  { name: 'Đỗ Tiến Tài', role: 'CTO', photo: '/team/tien-tai.png' },
  { name: 'Nguyễn Thảo Phương', role: 'CMO', photo: '/team/thao-phuong.png' },
  { name: 'Trương Đình Huy', role: 'COO', photo: '/team/dinh-huy.png' },
  { name: 'Lương Bảo Minh', role: 'CPO', photo: '/team/bao-minh.png' },
  { name: 'Vũ Hương Linh', role: 'CFO', photo: '/team/huong-linh.png' },
]

const VALUES: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'home',
    title: 'Gia đình đứng đầu',
    desc: 'Mỗi tính năng chúng tôi xây đều bắt đầu từ một câu hỏi: "Điều này có giúp ích gì cho gia đình không?" Chúng tôi không thêm thứ gì chỉ vì nghe có vẻ hay.',
  },
  {
    icon: 'sparkle',
    title: 'Đơn giản mà ý nghĩa',
    desc: 'Sự phức tạp không phải lúc nào cũng là sức mạnh. Chúng tôi tin vào những điều đủ nhỏ để thực hiện mỗi ngày — một tấm ảnh, một dòng chữ, một nụ cười.',
  },
  {
    icon: 'heart',
    title: 'Tình cảm thật sự',
    desc: 'Chúng tôi không theo đuổi engagement hay notification. Chúng tôi muốn mỗi khoảnh khắc được chia sẻ đều là thật — không có áp lực, không có diễn xuất.',
  },
]

const STATS = [
  { value: '6', label: 'Thành viên' },
  { value: '8 tháng', label: 'Nghiên cứu & Xây dựng' },
  { value: '∞', label: 'Kỷ niệm được lưu giữ' },
]

export default function AboutPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero — bg Romance white */}
        <section className="bg-surface pt-[120px] pb-20 relative overflow-hidden">
          {/* Decorative blobs */}
          <div className="absolute top-8 right-0 w-80 h-80 rounded-full bg-warm-50/60 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
          <div className="relative max-w-3xl mx-auto px-5 md:px-8 text-center">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-warm-50 border border-border/60 rounded-full px-4 py-1.5 mb-8 shadow-sm">
              <Icon name="heart" size={13} className="text-primary" />
              <span className="text-xs font-semibold text-ink">Câu chuyện của chúng tôi</span>
            </div>
            <h1 className="font-display text-4xl md:text-[62px] font-bold text-ink tracking-tight leading-tight">
              Đằng sau <span className="text-primary">Golden Memories</span>
            </h1>
            <p className="mt-6 text-base md:text-[19px] text-ink-soft font-medium max-w-2xl mx-auto leading-relaxed">
              Golden Memories được tạo nên bởi một nhóm sinh viên trường Đại học FPT với mong muốn giúp những gia đình sống xa nhau vẫn có thể giữ kết nối qua những điều nhỏ bé mỗi ngày.
            </p>
            {/* Stats row */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 md:gap-12">
              {STATS.map((s, i) => (
                <Reveal key={s.label} variant="scale" delay={200 + i * 80} className="flex flex-col items-center gap-1">
                  <span className="font-display text-3xl md:text-[36px] font-bold text-primary leading-none">{s.value}</span>
                  <span className="text-xs md:text-[13px] text-ink-soft font-medium">{s.label}</span>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Story — text left, phone right */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex flex-col md:flex-row items-center gap-12 md:gap-16">
              <Reveal variant="left" className="flex-1 max-w-lg">
                <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-3 py-1.5 mb-5">
                  <Icon name="lightbulb" size={13} className="text-primary" />
                  <span className="text-xs font-semibold text-primary uppercase tracking-wider">Nguồn cảm hứng</span>
                </div>
                <h2 className="font-display text-2xl md:text-[40px] font-bold text-ink tracking-tight leading-tight mb-6">
                  Từ một nỗi nhớ <span className="block">đã tạo nên tất cả</span>
                </h2>
                <div className="flex flex-col gap-5 text-base md:text-[17px] text-ink-soft font-medium leading-relaxed">
                  <p>
                    Golden Memories bắt nguồn từ một điều rất giản dị: càng trưởng thành, mỗi người càng có nhiều lý do để bận rộn và ở xa gia đình. Những cuộc gọi trở nên ngắn hơn, những khoảnh khắc bên nhau ít đi, và đôi khi chúng ta chỉ biết người thân đang thế nào khi đã quá muộn.
                  </p>
                  <p>
                    Từ đó, nhóm mong muốn tạo ra một cách đơn giản và gần gũi hơn để các thành viên luôn hiện diện trong cuộc sống của nhau. Golden Memories ra đời với niềm tin rằng công nghệ không chỉ để làm mọi thứ nhanh hơn, mà còn có thể giúp con người quan tâm, tương tác và đồng hành cùng gia đình mỗi ngày.
                  </p>
                  <p className="text-ink font-semibold">
                    Chúng tôi không muốn tạo thêm một mạng xã hội — chúng tôi muốn xây một không gian riêng tư, ấm áp nơi gia đình có thể hiện diện cùng nhau dù cách xa ngàn dặm.
                  </p>
                </div>
              </Reveal>
              <Reveal variant="right" delay={100} className="flex-shrink-0 flex items-center justify-center">
                <PhoneMockup screen="story" />
              </Reveal>
            </div>
          </div>
        </section>

        {/* Mission — peach bg, big quote */}
        <section className="bg-warm-50 py-16 md:py-24">
          <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
            <div className="relative">
              {/* Big decorative quote marks */}
              <span className="absolute -top-6 left-0 font-serif text-[120px] md:text-[200px] text-primary/10 leading-none pointer-events-none select-none">"</span>
              <span className="absolute -bottom-6 right-0 font-serif text-[120px] md:text-[200px] text-primary/10 leading-none pointer-events-none select-none">"</span>
              <Reveal variant="fade" className="relative z-10 py-6 md:py-10">
                <Icon name="heart" size={22} className="text-primary mx-auto mb-6" weight="fill" />
                <blockquote className="text-xl md:text-[28px] font-bold text-ink leading-snug tracking-tight max-w-2xl mx-auto">
                  Chúng tôi tin rằng công nghệ không chỉ giúp mọi người kết nối{' '}
                  <span className="text-primary">nhanh hơn</span> — mà còn có thể giúp họ nhớ nhau{' '}
                  <span className="text-primary">nhiều hơn</span>.
                </blockquote>
                <p className="mt-6 text-sm font-semibold text-ink-soft tracking-wide">
                  — Sứ mệnh của Golden Memories
                </p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Team */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12 md:mb-16">
              <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-4 py-1.5 mb-5">
                <Icon name="users" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Những con người</span>
              </div>
              <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight">
                Nhóm thực hiện
              </h2>
              <p className="mt-4 text-base md:text-[17px] text-ink-soft font-medium max-w-md mx-auto leading-relaxed">
                Sáu sinh viên với một giấc mơ chung — làm cho những khoảnh khắc gia đình trở nên bất tử.
              </p>
            </div>
            {/* All-team photo */}
            <Reveal variant="fade" className="mb-10">
              <div className="rounded-[28px] overflow-hidden shadow-lg max-h-80 w-full">
                <img
                  src="/team/all-team.png"
                  alt="Nhóm Golden Memories"
                  className="w-full h-80 object-cover object-top"
                />
              </div>
            </Reveal>
            {/* Team grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-6 mb-8">
              {TEAM.map((m, i) => (
                <Reveal key={m.name} variant="up" delay={i * 70} className="bg-warm-50 rounded-[22px] p-5 flex flex-col items-center text-center gap-3 hover:-translate-y-1 transition-transform duration-200">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-sm ring-2 ring-white">
                    <img src={m.photo} alt={m.name} className="w-full h-full object-cover object-top" />
                  </div>
                  <div>
                    <p className="text-sm md:text-[16px] font-bold text-ink leading-tight">{m.name}</p>
                    <p className="text-xs md:text-[13px] text-primary font-semibold mt-0.5">{m.role}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            {/* Student project note */}
            <div className="bg-warm-50 rounded-[22px] p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-2xl bg-primary-light flex items-center justify-center flex-shrink-0">
                <Icon name="lightbulb" size={18} className="text-primary" />
              </div>
              <p className="text-sm md:text-[14px] text-ink-soft font-medium leading-relaxed">
                Golden Memories là dự án sinh viên — được tạo ra từ tấm lòng, không phải từ ngân sách. Mỗi dòng code, mỗi pixel thiết kế đều mang theo tình yêu của chúng tôi dành cho những gia đình Việt Nam.
              </p>
            </div>
          </div>
        </section>

        {/* Values */}
        <section className="py-16 md:py-24 bg-surface border-t border-border/40">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12 md:mb-16">
              <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-4 py-1.5 mb-5">
                <Icon name="star" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Những gì chúng tôi tin</span>
              </div>
              <h2 className="font-display text-3xl md:text-[42px] font-bold text-ink tracking-tight">
                Giá trị cốt lõi
              </h2>
              <p className="mt-4 text-base md:text-[17px] text-ink-soft font-medium max-w-md mx-auto">
                Ba nguyên tắc định hướng mọi quyết định chúng tôi đưa ra.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
              {VALUES.map((v, i) => (
                <Reveal key={v.title} variant="up" delay={i * 80} className="bg-warm-50 rounded-[22px] p-7 flex flex-col gap-4 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                  <div className="w-12 h-12 rounded-2xl bg-white text-primary flex items-center justify-center shadow-sm">
                    <Icon name={v.icon} size={24} />
                  </div>
                  <h3 className="text-lg md:text-[20px] font-bold text-ink">{v.title}</h3>
                  <p className="text-sm md:text-[15px] text-ink-soft font-medium leading-relaxed">{v.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-primary relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/5" />
            <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-white/5" />
          </div>
          <div className="relative max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
            <div className="inline-flex items-center gap-2 bg-white/10 rounded-full px-4 py-1.5 mb-6">
              <Icon name="sparkle" size={13} className="text-white" />
              <span className="text-xs font-semibold text-white/90">Bắt đầu ngay hôm nay</span>
            </div>
            <h2 className="font-display text-2xl md:text-[44px] font-bold tracking-tight leading-tight">
              Tham gia cùng <span className="block">chúng tôi</span>
            </h2>
            <p className="mt-4 text-sm md:text-[17px] text-white/80 font-medium max-w-md mx-auto leading-relaxed">
              Hãy trải nghiệm Golden Memories để lưu giữ những khoảnh khắc bình dị nhất. Câu chuyện của gia đình bạn xứng đáng được kể lại.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')} className="flex items-center gap-2">
                <Icon name="sign-in" size={16} className="text-white" />
                Đăng ký miễn phí
              </Button>
              <button
                onClick={() => navigate('/pricing')}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
              >
                <Icon name="play-circle" size={14} />
                Xem demo
              </button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
