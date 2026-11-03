import { useMemo, useState } from 'react'
import { Icon, IconName } from '../../components/Icon'
import { PublicHeader, PublicFooter, PublicPageHero } from '../../components/public/PublicLayout'
import { APP_NAME, FACEBOOK_PAGE_URL, INSTAGRAM_PAGE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from '../../config/constants'

// Thiết kế `02 · Trang công khai` → "Hỗ trợ". Câu hỏi và câu trả lời theo thiết kế (khớp sản phẩm hiện tại:
// đăng nhập OTP/QR, chia sẻ sức khoẻ theo đồng ý, hạ gói không xoá ảnh).

const GROUPS: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'users', title: 'Tạo và mời gia đình', desc: 'Mã mời 6 ký tự, ghép cặp ông bà bằng QR, đổi vai trò thành viên.' },
  { icon: 'heart', title: 'Sức khoẻ và chia sẻ', desc: 'Bật/tắt chia sẻ, nhắc thuốc, vì sao con cháu chưa thấy số liệu.' },
  { icon: 'lock', title: 'Tài khoản & thanh toán', desc: 'Đăng nhập, đổi email, quét mã PayOS, xem lịch sử giao dịch.' },
]

const FAQ: { icon: IconName; q: string; a: string }[] = [
  { icon: 'qr-code', q: 'Ông bà đăng nhập thế nào?', a: 'Con cháu tạo tài khoản và đưa mã QR — ông bà không cần nhớ mật khẩu.' },
  { icon: 'heart', q: 'Vì sao tôi chưa thấy sức khoẻ của bà?', a: 'Bà cần tự bật "Chia sẻ sức khoẻ với gia đình". Khi bà chưa bật, con cháu sẽ không thấy số liệu.' },
  { icon: 'users', q: 'Mời thêm con cháu ở đâu?', a: 'Mục Gia đình → thẻ mời, chia sẻ mã 6 ký tự hoặc mã QR.' },
  { icon: 'image', q: 'Hạ gói có mất ảnh không?', a: 'Không. Ảnh cũ giữ nguyên, chỉ khoá tải ảnh mới.' },
  { icon: 'calendar', q: 'Đổi ngày giỗ sang âm lịch kiểu gì?', a: 'Khi thêm sự kiện, chọn tab Âm lịch rồi đặt lặp lại hằng năm.' },
]

export default function PublicSupportPage() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<number | null>(null)

  const q = query.trim().toLowerCase()
  const items = useMemo(
    () => FAQ.map((f, i) => ({ ...f, i })).filter(f => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)),
    [q],
  )

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>
        <PublicPageHero eyebrow="Trung tâm hỗ trợ" title="Chúng tôi giúp gì được cho bạn?">
          <form
            role="search"
            onSubmit={e => { e.preventDefault(); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }) }}
            className="mt-6 mx-auto max-w-xl flex items-center gap-2 rounded-full border-2 border-border bg-surface pl-5 pr-1.5 py-1.5 focus-within:border-primary"
          >
            <Icon name="search" size={20} className="text-ink-soft flex-shrink-0" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Tìm câu hỏi, ví dụ: “mời ông bà”"
              aria-label="Tìm câu hỏi"
              className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-ink-soft"
            />
            <button type="submit" className="px-5 py-2 rounded-full bg-primary text-on-primary text-sm font-bold hover:bg-primary-dark btn-3d [--lip:rgb(var(--color-primary-lip))]">Tìm</button>
          </form>
        </PublicPageHero>

        <section className="bg-bg px-4 md:px-6 lg:px-8 pb-12">
          <div className="max-w-[1176px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
            {GROUPS.map((g, i) => (
              <div key={g.title} className="bg-surface border border-border rounded-3xl p-6 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
                <span className="inline-flex h-9 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark"><Icon name={g.icon} size={22} /></span>
                <h2 className="mt-4 font-display text-lg font-extrabold text-ink">{g.title}</h2>
                <p className="mt-2 text-sm text-ink-soft leading-relaxed">{g.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-surface px-4 md:px-6 lg:px-8 py-12">
          <div className="max-w-[1176px] mx-auto flex flex-col lg:flex-row gap-8 lg:gap-12 items-start">
            <div id="faq" className="flex-1 min-w-0 w-full scroll-mt-24">
              <h2 className="font-display text-[26px] font-extrabold text-ink">Câu hỏi hay gặp nhất</h2>
              {items.length === 0 ? (
                <p className="mt-5 rounded-2xl bg-bg px-5 py-4 text-sm text-ink-soft">
                  Chưa có câu hỏi nào khớp “{query.trim()}”. Thử từ khoá khác, hoặc liên hệ đội hỗ trợ ở bên cạnh.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {items.map((f, fi) => {
                    const expanded = open === f.i
                    return (
                      <li key={f.q} className="rounded-2xl border border-border bg-surface animate-slide-up" style={{ animationDelay: `${fi * 40}ms`, opacity: 0 }}>
                        <button
                          type="button"
                          onClick={() => setOpen(expanded ? null : f.i)}
                          aria-expanded={expanded}
                          className="w-full flex items-center gap-4 px-4 py-3.5 text-left"
                        >
                          <span className="inline-flex h-8 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-light text-primary-dark"><Icon name={f.icon} size={20} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-base font-bold text-ink">{f.q}</span>
                            {!expanded && <span className="block text-xs text-ink-soft truncate">{f.a}</span>}
                          </span>
                          <Icon name="chevron-right" size={20} className={`text-ink-soft flex-shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                        </button>
                        {expanded && <p className="px-4 pb-4 pl-[72px] text-sm text-ink-soft leading-relaxed">{f.a}</p>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <aside className="w-full lg:w-[360px] flex-shrink-0 rounded-3xl bg-primary-light p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-ink">Vẫn chưa tìm được câu trả lời?</h2>
              <p className="text-sm text-ink-soft">Nhắn cho đội hỗ trợ, chúng tôi trả lời trong giờ hành chính các ngày trong tuần.</p>
              {SUPPORT_EMAIL && (
                <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                  <Icon name="envelope" size={20} className="text-primary-dark flex-shrink-0" />
                  <span className="min-w-0"><span className="block text-xs text-ink-soft">Email</span><span className="block text-sm font-bold text-ink break-all">{SUPPORT_EMAIL}</span></span>
                </a>
              )}
              {SUPPORT_PHONE && (
                <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                  <Icon name="phone" size={20} className="text-primary-dark flex-shrink-0" />
                  <span><span className="block text-xs text-ink-soft">Điện thoại / Zalo</span><span className="block text-sm font-bold text-ink">{SUPPORT_PHONE}</span></span>
                </a>
              )}
              <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
                <Icon name="clock" size={20} className="text-primary-dark flex-shrink-0" />
                <span><span className="block text-xs text-ink-soft">Giờ hỗ trợ</span><span className="block text-sm font-bold text-ink">8:00 – 17:30, Thứ 2 – Thứ 7</span></span>
              </div>
              <a href={FACEBOOK_PAGE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <Icon name="facebook" size={20} className="text-primary-dark flex-shrink-0" />
                <span><span className="block text-xs text-ink-soft">Fanpage Facebook</span><span className="block text-sm font-bold text-ink">{APP_NAME}</span></span>
              </a>
              <a href={INSTAGRAM_PAGE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <Icon name="instagram" size={20} className="text-primary-dark flex-shrink-0" />
                <span><span className="block text-xs text-ink-soft">Instagram</span><span className="block text-sm font-bold text-ink">@golden.memories.vn68</span></span>
              </a>
            </aside>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
