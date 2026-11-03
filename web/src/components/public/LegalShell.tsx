import { ReactNode, useState } from 'react'
import { PublicHeader, PublicFooter } from './PublicLayout'

/**
 * Khung chung cho Điều khoản và Chính sách bảo mật (thiết kế `02 · Trang công khai`): tiêu đề 44px + dòng
 * cập nhật, hai cột — mục lục "NỘI DUNG" dính bên trái, nội dung từng mục là thẻ trắng bo 24 bên phải.
 * Ở dưới 768px mục lục xếp trên nội dung, một cột.
 */
export function LegalShell({
  title,
  updated,
  intro,
  toc,
  children,
}: {
  title: string
  updated: string
  intro?: string
  toc: { id: string; title: string }[]
  children: ReactNode
}) {
  const [activeId, setActiveId] = useState(toc[0]?.id)
  const scrollTo = (id: string) => {
    setActiveId(id)
    document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main className="px-4 md:px-6 lg:px-8 pt-10 md:pt-14 pb-16">
        <div className="max-w-[1176px] mx-auto animate-fade-in">
          <h1 className="font-display text-[32px] md:text-[44px] font-extrabold text-ink leading-tight">{title}</h1>
          <p className="mt-2 text-xs font-semibold text-ink-soft">Cập nhật lần cuối: {updated}</p>
          {intro && <p className="mt-4 text-base text-ink-soft leading-relaxed max-w-3xl">{intro}</p>}

          <div className="mt-8 flex flex-col md:flex-row gap-6 lg:gap-12 items-start">
            <nav aria-label="Nội dung" className="w-full md:w-60 flex-shrink-0 md:sticky md:top-24 bg-surface border border-border rounded-3xl p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-ink-soft mb-2">Nội dung</p>
              <ol className="space-y-1">
                {toc.map((s, i) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => scrollTo(s.id)}
                      aria-current={activeId === s.id ? 'true' : undefined}
                      className={`w-full text-left flex gap-2 py-1.5 text-sm transition-colors ${activeId === s.id ? 'text-ink font-bold' : 'text-ink-soft hover:text-ink'}`}
                    >
                      <span className="font-bold text-primary-dark">{i + 1}.</span>
                      <span>{s.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="flex-1 min-w-0 space-y-5">{children}</div>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

/** Một mục nội dung pháp lý: thẻ trắng bo 24, tiêu đề đánh số. */
export function LegalSection({ id, index, title, children }: { id: string; index: number; title: string; children: ReactNode }) {
  return (
    <section id={`section-${id}`} className="scroll-mt-24 bg-surface border border-border rounded-3xl p-5 md:p-6 space-y-3 animate-slide-up" style={{ animationDelay: `${index ? index * 40 : 0}ms`, opacity: 0 }}>
      <h2 className="font-display text-xl font-extrabold text-ink">{index}. {title}</h2>
      <div className="space-y-3 text-[15px] text-ink-soft leading-relaxed">{children}</div>
    </section>
  )
}

/** Ghi chú trong mục (thay cho 💡/⚠️ cũ) — nền kem, chữ thường. */
export function LegalNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-bg px-4 py-3 text-sm text-ink">{children}</p>
}
