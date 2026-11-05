import { useState } from 'react'
import { Icon } from '../components/Icon'
import { PublicHeader, PublicFooter } from '../components/public/PublicLayout'
import { Reveal } from '../components/Reveal'

type PartnerFormState = {
  full_name: string; email: string; phone: string; org_name: string; message: string
}

export default function PartnerPage() {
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
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>
        <section className="py-16 md:py-24 bg-warm-50">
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
      </main>
      <PublicFooter />
    </div>
  )
}
