import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../components/Icon'
import { Button } from '../components/Button'
import { Avatar } from '../components/Avatar'
import { PLANS } from '../config/constants'
import { PublicHeader, PublicFooter, PublicCtaSection } from '../components/public/PublicLayout'
import { PhoneMockup } from '../components/public/PhoneMockup'
import { Reveal } from '../components/Reveal'
import { useAuthStore } from '../store/useAuthStore'
import { solarToLunar, getLunarMonthName } from '../utils/lunarCalendar'

// Thiết kế `02 · Trang công khai` → "Landing". Bố cục theo docs/design/cum-02-trang-cong-khai.md.
// Dung lượng gói Miễn phí và giá Basic lấy từ PLANS (đồng bộ server) — không ghi cứng số trong câu chữ.

const FREE_GB = PLANS.free.storageGb
const BASIC_PRICE = new Intl.NumberFormat('vi-VN').format(PLANS.basic.price)

const FEATURES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'image', title: 'Ký ức & giọng kể', desc: 'Ảnh gom theo từng kỷ niệm, kèm bản ghi âm ông bà kể chuyện và tự chuyển thành chữ để đọc lại.' },
  { icon: 'calendar', title: 'Lịch âm – dương', desc: 'Giỗ, rằm, mùng một và sinh nhật nằm chung một lịch, nhắc trước nhiều ngày.' },
  { icon: 'heart', title: 'Sức khoẻ ông bà', desc: 'Nhắc thuốc kèm ảnh viên thuốc, ghi ly nước và bước chân. Chỉ hiện khi ông bà đồng ý chia sẻ.' },
  { icon: 'share', title: 'Cây gia phả nhiều đời', desc: 'Thấy rõ từng đời F1, F2, F3 và cả hai bên nội – ngoại. Xuất ra để in ngày họp họ.' },
]

const STEPS = [
  { title: 'Tạo gia đình', desc: 'Đăng nhập bằng email hoặc số điện thoại, đặt tên gia đình, nhận mã mời 6 ký tự.' },
  { title: 'Mời con cháu và ông bà', desc: 'Con cháu vào bằng mã mời. Ông bà được tạo tài khoản sẵn, quét mã QR là vào.' },
  { title: 'Thêm kỷ niệm đầu tiên', desc: 'Tải ảnh lên, gắn tên người trong ảnh, ghi âm một câu chuyện cho đời sau.' },
]

const TESTIMONIALS = [
  { name: 'Nguyễn Thị Lan', role: 'Mẹ của ba con', body: 'Từ khi dùng, cả nhà không còn quên ngày giỗ hay sinh nhật nữa. Mấy đứa nhỏ hay đăng ảnh lên, ông bà vui lắm.' },
  { name: 'Trần Văn Minh', role: 'Làm việc xa nhà', body: 'Mình ở Sài Gòn, nhà ở Hà Nội. Mỗi sáng mở ra là biết hôm nay mẹ có khoẻ không, uống thuốc chưa. Yên tâm hơn nhiều.' },
  { name: 'Bà Phạm Thị Hoa', role: 'Bà nội, 72 tuổi', body: 'Tui già rồi mà vẫn dùng được vì chữ to, ít nút. Sáng nào thấy lời chúc của con cháu là vui cả ngày.' },
]

const sectionX = 'max-w-[1176px] mx-auto px-4 md:px-6 lg:px-0'
const h2Class = 'font-display text-[28px] md:text-[36px] font-extrabold text-ink leading-tight'

// ─── Dải âm lịch: ngày thật, tính từ hôm nay (không dùng số minh hoạ cố định) ───────────────

interface LunarDay { date: Date; lunar: string; label: string; today: boolean }

function upcomingLunarDays(count: number): LunarDay[] {
  const out: LunarDay[] = []
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  for (let i = 0; i < 120 && out.length < count; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const l = solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate())
    const lunar = `${String(l.lunarDay).padStart(2, '0')}/${l.lunarMonth}${l.isLeapMonth ? 'N' : ''} âm`
    if (i === 0) out.push({ date: d, lunar, label: 'Hôm nay', today: true })
    else if (l.lunarDay === 1) out.push({ date: d, lunar, label: `Mùng một tháng ${getLunarMonthName(l.lunarMonth)}`, today: false })
    else if (l.lunarDay === 15) out.push({ date: d, lunar, label: `Rằm tháng ${getLunarMonthName(l.lunarMonth)}`, today: false })
  }
  return out
}

function LunarStrip() {
  const days = useMemo(() => upcomingLunarDays(5), [])
  return (
    <section className="bg-bg py-14 md:py-16">
      <div className={sectionX}>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
          <div>
            <h2 className={h2Class}>Âm lịch không phải tính năng phụ</h2>
            <p className="mt-2 text-base text-ink-soft">
              Mọi màn hình lịch đều hiện song song ngày dương và ngày âm. Giỗ chạp lặp theo âm lịch, ứng dụng tự quy đổi và nhắc trước nhiều ngày.
            </p>
          </div>
          <Link to="/how-it-works" className="self-start md:self-auto flex-shrink-0 px-5 py-2.5 rounded-full border-2 border-primary text-primary-dark text-sm font-bold hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            Xem màn hình Lịch
          </Link>
        </div>
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {days.map((d, di) => (
            <li
              key={d.date.toISOString()}
              className={`rounded-3xl border text-center px-3 py-5 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 ${d.today ? 'bg-primary border-primary text-on-primary' : 'bg-surface border-border text-ink'}`}
              style={{ animationDelay: `${di * 50}ms`, opacity: 0 }}
            >
              <p className="font-display text-[36px] font-extrabold leading-none">{String(d.date.getDate()).padStart(2, '0')}</p>
              <p className={`mt-1 text-sm font-semibold ${d.today ? '' : 'text-ink-soft'}`}>Th {d.date.getMonth() + 1}</p>
              <span className={`mt-2 inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${d.today ? 'bg-surface/25' : 'bg-primary-light text-primary-dark'}`}>{d.lunar}</span>
              <p className="mt-2 text-sm font-bold leading-tight">{d.label}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ─── Các khối ────────────────────────────────────────────────────────────────────────────────

function HeroSection({ onStart }: { onStart: () => void }) {
  return (
    <section className="bg-surface overflow-hidden">
      <div className={`${sectionX} pt-12 md:pt-16 pb-12 flex flex-col lg:flex-row items-center gap-10`}>
        <div className="flex-1 min-w-0 animate-slide-up" style={{ opacity: 0 }}>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-light text-primary-dark text-sm font-bold">
            <Icon name="users" size={18} /> Một nhà ba thế hệ, một ứng dụng
          </span>
          <h1 className="mt-5 font-display text-[34px] md:text-[44px] font-extrabold text-ink leading-[1.12]">
            Cả nhà nhớ nhau<br />mà không cần ai nhắc
          </h1>
          <p className="mt-5 text-base md:text-lg text-ink-soft leading-relaxed max-w-[560px]">
            Ngày giỗ tính theo âm lịch, nhắc theo dương lịch. Ảnh và giọng kể của ông bà được giữ lại. Ông bà có giao diện riêng, chữ lớn, chỉ vài nút — vào được ngay mà không cần nhớ mật khẩu.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={onStart}>Tạo gia đình miễn phí</Button>
            <Link to="/how-it-works" className="inline-flex items-center px-7 py-[14px] rounded-full border-2 border-primary text-primary-dark text-lg font-bold hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
              Xem cách hoạt động
            </Link>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
            <Icon name="check-circle" size={18} className="text-sage flex-shrink-0" />
            Miễn phí {FREE_GB} GB · Không cần thẻ ngân hàng · Ông bà vào bằng mã QR
          </p>
        </div>

        <div className="relative flex-shrink-0" aria-hidden>
          <div className="flex items-end">
            <div className="hidden xl:block opacity-80 scale-[0.82] origin-bottom -rotate-6 -mr-20">
              <PhoneMockup screen="memories" />
            </div>
            <div className="relative z-10"><PhoneMockup screen="connect" /></div>
            <div className="hidden xl:block opacity-80 scale-[0.82] origin-bottom rotate-6 -ml-20">
              <PhoneMockup screen="greeting" />
            </div>
          </div>
          <div className="absolute top-4 -left-4 md:-left-10 z-20 bg-surface border border-border rounded-2xl shadow-card px-3.5 py-2.5">
            <p className="flex items-center gap-1.5 text-xs font-bold text-primary-dark"><Icon name="gift" size={16} /> Giỗ cụ ông · 10/9 âm</p>
            <p className="text-[11px] text-ink-soft mt-0.5">Còn 9 ngày · nhắc cả nhà</p>
          </div>
          <div className="absolute bottom-16 -right-2 md:-right-8 z-20 bg-surface border border-border rounded-2xl shadow-card px-3.5 py-2.5">
            <p className="text-[11px] text-ink-soft">Bà đã uống thuốc</p>
            <p className="flex items-center gap-1.5 text-base font-extrabold text-sage-dark"><Icon name="check-circle" size={18} /> 2/3 liều hôm nay</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function FeaturesSection() {
  return (
    <section className="bg-surface py-14 md:py-20">
      <div className={sectionX}>
        <Reveal variant="fade" className="text-center mb-9">
          <h2 className={h2Class}>Bốn việc ứng dụng làm cho nhà bạn mỗi ngày</h2>
          <p className="mt-3 text-base text-ink-soft">Con cháu dùng bản đầy đủ. Ông bà dùng bản tối giản. Cùng một dữ liệu, hai cách nhìn.</p>
        </Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="bg-surface border border-border rounded-3xl p-6 shadow-card animate-scale-in hover:-translate-y-1 hover:shadow-md transition-all duration-200" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
              <span className="inline-flex h-9 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark"><Icon name={f.icon} size={22} /></span>
              <h3 className="mt-4 text-lg font-extrabold text-ink">{f.title}</h3>
              <p className="mt-2 text-sm text-ink-soft leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5 text-left">
      {items.map((t, ti) => (
        <li key={t} className="flex items-start gap-2.5 text-sm text-ink animate-slide-right" style={{ animationDelay: `${ti * 50}ms`, opacity: 0 }}>
          <Icon name="check" size={18} className="text-sage flex-shrink-0 mt-0.5" /> {t}
        </li>
      ))}
    </ul>
  )
}

function TwoInterfacesSection() {
  return (
    <section className="bg-bg py-14 md:py-20">
      <div className={sectionX}>
        <div className="text-center mb-9">
          <h2 className={h2Class}>Hai giao diện trong cùng một nhà</h2>
          <p className="mt-3 text-base text-ink-soft">Không phải bản thu nhỏ của nhau — hai giao diện được thiết kế riêng từ đầu cho hai cách dùng rất khác nhau.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-surface border border-border rounded-4xl p-6 md:p-8 flex flex-col items-center gap-5 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '60ms', opacity: 0 }}>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-dark"><Icon name="users" size={18} /> Con cháu & bố mẹ</span>
            <h3 className="text-xl font-extrabold text-ink -mt-2">Đầy đủ tính năng</h3>
            <div className="h-[300px] md:h-[360px] overflow-hidden" aria-hidden>
              <div className="scale-[0.7] origin-top"><PhoneMockup screen="connect" /></div>
            </div>
            <CheckList items={['Đăng ảnh, gắn người, ghi âm kể chuyện', 'Quản lý lịch, việc cần làm, lời mời', 'Theo dõi sức khoẻ ông bà đã chia sẻ', 'Quản lý gói và dung lượng gia đình']} />
          </div>
          <div className="bg-primary-light border border-primary rounded-4xl p-6 md:p-8 flex flex-col items-center gap-5 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '120ms', opacity: 0 }}>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface text-sm font-bold text-primary-dark"><Icon name="heart" size={18} /> Ông bà</span>
            <h3 className="text-xl font-extrabold text-ink -mt-2">Tối giản, chữ lớn</h3>
            <div className="h-[300px] md:h-[360px] overflow-hidden" aria-hidden>
              <div className="scale-[0.7] origin-top"><PhoneMockup screen="greeting" /></div>
            </div>
            <CheckList items={['Mỗi màn chỉ vài nút lớn, chữ từ 18pt', 'Một chạm báo đã uống thuốc, đã uống nước', 'Không thanh toán, không cảnh báo dung lượng', 'Luôn ở chế độ sáng, không có menu nhiều tầng']} />
          </div>

        </div>
      </div>
    </section>
  )
}

function SplitSection({ title, desc, rows, screen, reverse, tone }: {
  title: string
  desc: string
  rows: { icon: IconName; text: string }[]
  screen: 'memories' | 'greeting'
  reverse?: boolean
  tone: 'surface' | 'bg'
}) {
  return (
    <section className={`${tone === 'bg' ? 'bg-bg' : 'bg-surface'} py-14 md:py-20`}>
      <div className={`${sectionX} flex flex-col ${reverse ? 'md:flex-row-reverse' : 'md:flex-row'} items-center gap-10 md:gap-16`}>
        <div className={`flex-shrink-0 rounded-4xl ${tone === 'bg' ? 'bg-surface' : 'bg-bg'} px-10 pt-8 h-[340px] overflow-hidden`} aria-hidden>
          <div className="scale-[0.8] origin-top"><PhoneMockup screen={screen} /></div>
        </div>
        <div className="flex-1 min-w-0">
          <h2 className={h2Class}>{title}</h2>
          <p className="mt-3 text-base text-ink-soft leading-relaxed">{desc}</p>
          <ul className="mt-5 space-y-3">
            {rows.map((r, ri) => (
              <li key={r.text} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-ink animate-slide-right hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${ri * 50}ms`, opacity: 0 }}>
                <Icon name={r.icon} size={20} className="text-primary-dark flex-shrink-0" /> {r.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function StepsSection() {
  return (
    <section className="bg-surface py-14 md:py-20">
      <div className={sectionX}>
        <h2 className={`${h2Class} text-center mb-9`}>Cả nhà bắt đầu trong ba bước</h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 bg-surface border border-border rounded-3xl p-5 animate-slide-up hover:-translate-y-0.5 hover:shadow-md transition-all duration-200" style={{ animationDelay: `${i * 80}ms`, opacity: 0 }}>
              <span className="flex-shrink-0 h-8 min-w-[44px] px-3 rounded-full bg-primary text-on-primary font-extrabold flex items-center justify-center">{i + 1}</span>
              <div>
                <h3 className="text-base font-extrabold text-ink">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-soft leading-relaxed">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function TestimonialsAndPricing() {
  return (
    <section className="bg-bg py-14 md:py-20">
      <div className={sectionX}>
        <h2 className={`${h2Class} text-center mb-9`}>Người dùng nói gì</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TESTIMONIALS.map((t, i) => (
            <figure key={t.name} className="bg-surface border border-border rounded-3xl p-6 flex flex-col gap-5 animate-scale-in hover:-translate-y-0.5 hover:shadow-md transition-all duration-200" style={{ animationDelay: `${i * 70}ms`, opacity: 0 }}>
              <blockquote className="text-sm text-ink leading-relaxed flex-1">{t.body}</blockquote>
              <figcaption className="flex items-center gap-3">
                <Avatar name={t.name.split(' ').pop()} size="md" />
                <span>
                  <span className="block text-sm font-extrabold text-ink">{t.name}</span>
                  <span className="block text-xs text-ink-soft">{t.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-10 bg-surface border border-border rounded-4xl p-6 md:p-8 flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1">
            <h3 className="text-[22px] font-extrabold text-ink">Bắt đầu miễn phí với {FREE_GB} GB</h3>
            <p className="mt-1.5 text-sm text-ink-soft leading-relaxed">
              Đủ cho vài trăm tấm ảnh và toàn bộ tính năng của ông bà. Cần thêm chỗ thì nâng cấp từ {BASIC_PRICE}đ/tháng — ảnh cũ không bao giờ bị xoá.
            </p>
          </div>
          <Link to="/pricing" className="self-start md:self-auto flex-shrink-0 px-6 py-3 rounded-full border-2 border-primary text-primary-dark text-[15px] font-bold hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            Xem bảng giá
          </Link>
        </div>
      </div>
    </section>
  )
}

// ─── PARTNER FORM SECTION ────────────────────────────────────────────────────

type PartnerFormState = {
  full_name: string; email: string; phone: string; org_name: string; message: string
}

function PartnerFormSection() {
  const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3000/v1'
  const [form, setForm] = useState<PartnerFormState>({
    full_name: '', email: '', phone: '', org_name: '', message: '',
  })
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const set = (k: keyof PartnerFormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreed) { setError('Vui lòng đồng ý với chính sách bảo mật để tiếp tục.'); return }
    setError(''); setSubmitting(true)
    try {
      const res = await fetch(`${BASE}/partner-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(j.error ?? 'Gửi thất bại')
      }
      setSubmitted(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  const inputCls = 'w-full border border-border rounded-xl px-4 py-3 text-sm bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-ink-faint transition'

  return (
    <section className="py-16 md:py-24 bg-warm-50" id="hop-tac">
      <div className="max-w-2xl mx-auto px-5 md:px-8">
        <Reveal variant="up" className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-light text-primary text-[11px] font-semibold tracking-widest uppercase mb-4">
            <Icon name="users" size={13} />
            Hợp tác &amp; Phân phối
          </span>
          <h2 className="font-display text-2xl md:text-[36px] font-bold text-ink tracking-tight">
            Gửi yêu cầu hợp tác
          </h2>
          <p className="mt-4 text-base text-ink-soft leading-relaxed max-w-xl mx-auto">
            Nhà trường, trung tâm giáo dục, nhà sách hoặc doanh nghiệp muốn hợp tác cùng{' '}
            <strong>Golden Memories</strong>, vui lòng để lại thông tin. Chúng tôi sẽ phản hồi trong thời gian sớm nhất.
          </p>
        </Reveal>

        <div className="bg-surface rounded-[24px] shadow-card p-8 md:p-10">
          {submitted ? (
            <div className="flex flex-col items-center text-center gap-4 py-8">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <Icon name="check-circle" size={32} className="text-green-600" weight="fill" />
              </div>
              <h3 className="text-xl font-semibold text-ink">Đã nhận yêu cầu!</h3>
              <p className="text-sm text-ink-soft max-w-sm leading-relaxed">
                Cảm ơn bạn đã gửi thông tin. Đội ngũ chúng tôi sẽ liên hệ lại trong vòng{' '}
                <strong>1–2 ngày làm việc</strong>.
              </p>
              <button
                onClick={() => { setSubmitted(false); setForm({ full_name: '', email: '', phone: '', org_name: '', message: '' }); setAgreed(false) }}
                className="mt-2 px-6 py-2.5 rounded-xl border border-primary text-primary text-sm font-semibold hover:bg-primary-light transition-colors"
              >
                Gửi yêu cầu khác
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink">Họ tên <span className="text-primary">*</span></label>
                  <input required value={form.full_name} onChange={set('full_name')} placeholder="Ví dụ: Nguyễn Văn An" className={inputCls} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink">Email <span className="text-primary">*</span></label>
                  <input required type="email" value={form.email} onChange={set('email')} placeholder="Ví dụ: lienhe@donvi.vn" className={inputCls} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink">Số điện thoại <span className="text-primary">*</span></label>
                  <input required type="tel" value={form.phone} onChange={set('phone')} placeholder="Ví dụ: 0389 756 351" className={inputCls} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink">Đơn vị / Doanh nghiệp <span className="text-primary">*</span></label>
                  <input required value={form.org_name} onChange={set('org_name')} placeholder="Ví dụ: Trường mầm non Hoa Sen" className={inputCls} />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-ink">Nội dung cần hợp tác <span className="text-primary">*</span></label>
                  <textarea
                    required rows={4}
                    value={form.message} onChange={set('message')}
                    placeholder="Ví dụ: Trường chúng tôi muốn tìm hiểu chính sách phân phối bộ thẻ Golden Memories…"
                    className={inputCls + ' resize-none'}
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-primary" />
                <span className="text-xs text-ink-soft leading-relaxed">
                  Tôi đồng ý với{' '}
                  <a href="/privacy" className="text-primary font-semibold hover:underline" target="_blank" rel="noreferrer">
                    Chính sách bảo mật thông tin
                  </a>{' '}
                  của Golden Memories
                </span>
              </label>

              {error && <p className="text-xs text-danger font-medium">{error}</p>}

              <div className="flex items-center justify-between gap-4 flex-wrap pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-7 py-3.5 rounded-[14px] bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all shadow-premium"
                >
                  <Icon name="envelope" size={17} />
                  {submitting ? 'Đang gửi…' : 'Gửi yêu cầu hợp tác'}
                </button>
                <p className="text-xs text-ink-faint flex items-center gap-1.5">
                  <Icon name="lock" size={13} className="text-primary" />
                  Thông tin được bảo mật
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  // Đã đăng nhập (vào trang này từ logo trong ứng dụng) thì các nút kêu gọi dẫn thẳng vào ứng dụng.
  const authed = useAuthStore(s => s.isAuthenticated)
  const start = () => navigate(authed ? '/' : '/login')

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main data-gm-skip>
        <HeroSection onStart={start} />
        <LunarStrip />
        <FeaturesSection />
        <TwoInterfacesSection />
        <SplitSection
          tone="surface"
          title="Mỗi tấm ảnh đi kèm một câu chuyện"
          desc="Ảnh rời rạc trong điện thoại rồi sẽ thất lạc. Ở đây ảnh được gom theo từng kỷ niệm, có ngày tháng, có tên người trong ảnh, và có cả giọng ông bà kể lại hôm đó."
          rows={[
            { icon: 'image', text: 'Album theo sự kiện, không lộn xộn' },
            { icon: 'chat-circle', text: 'Ghi âm giọng kể, tự chuyển thành chữ' },
            { icon: 'shield', text: 'Hạ gói không xoá ảnh — chỉ khoá tải mới' },
          ]}
          screen="memories"
        />
        <SplitSection
          tone="bg"
          reverse
          title="Hỏi thăm ông bà mà không cần gọi điện"
          desc="Một câu hỏi thăm gửi đi trong vài giây. Ông bà trả lời bằng nút lớn hoặc thả tim. Con cháu biết hôm nay nhà vẫn ổn mà không ai phải chờ chuông đổ."
          rows={[
            { icon: 'mail-heart', text: 'Câu chúc soạn sẵn, bấm là gửi' },
            { icon: 'heart-pulse', text: 'Ông bà báo tình trạng bằng một nút' },
            { icon: 'bell', text: 'Nhắc uống thuốc kèm ảnh viên thuốc' },
          ]}
          screen="greeting"
        />
        <StepsSection />
        <TestimonialsAndPricing />
        <PartnerFormSection />
        <PublicCtaSection
          title="Ngày giỗ gần nhất của nhà bạn là khi nào?"
          subtitle="Thêm một ngày vào lịch, mời ông bà bằng mã QR, và để ứng dụng lo phần nhắc."
          cta="Tạo gia đình miễn phí"
          onClick={start}
        />
      </main>
      <PublicFooter />
    </div>
  )
}
