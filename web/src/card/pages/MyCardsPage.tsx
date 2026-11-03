import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../legacy/Button'
import { Spinner } from '../../components/Spinner'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cardApi, MyCard } from '../api'
import { CardShell } from '../CardShell'
import { getTemplate } from '../templates'
import { TemplateGlyph } from '../scene/TemplateGlyph'

export default function MyCardsPage() {
  const [cards, setCards] = useState<MyCard[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let off = false
    cardApi.myCards().then(c => { if (!off) setCards(c) }).catch(e => { if (!off) setError(getFriendlyErrorMessage(e, 'Chưa tải được danh sách thiệp.')) })
    return () => { off = true }
  }, [])

  return (
    <CardShell>
      <div className="mt-3 flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-ink">Thiệp của tôi</h1>
        <Link to="/tao-thiep"><Button size="sm">+ Tạo thiệp</Button></Link>
      </div>

      {error && <p role="alert" className="mt-5 rounded-xl bg-danger-light px-4 py-2.5 text-sm font-medium text-danger">{error}</p>}
      {!cards && !error && <div className="mt-16 flex justify-center"><Spinner className="h-7 w-7" /></div>}
      {cards && cards.length === 0 && (
        <div className="mt-12 text-center">
          <p className="text-sm text-ink-soft">Bạn chưa tạo thiệp nào.</p>
          <Link to="/tao-thiep" className="mt-3 inline-block text-sm font-semibold text-primary">Tạo thiệp đầu tiên →</Link>
        </div>
      )}
      {cards && cards.length > 0 && (
        <ul className="mt-5 flex flex-col gap-3">
          {cards.map(c => {
            const t = getTemplate(c.template)
            return (
              <li key={c.id} className="animate-slide-up" style={{ animationDelay: `${cards.indexOf(c) * 50}ms`, opacity: 0 }}>
                <Link
                  to={`/thiep/${c.id}/qr`} state={{ recipient: c.recipient_name, template: c.template }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3.5 transition-all duration-200 hover:border-primary-mid hover:shadow-md hover:-translate-y-0.5"
                >
                  <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl" style={{ background: `linear-gradient(135deg,${t.env[0]}66,${t.env[1]}44)` }}>
                    <TemplateGlyph id={t.id} color={t.accent} size={30} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">Gửi: {c.recipient_name}</span>
                    <span className="block text-[11px] text-ink-faint">{new Date(c.created_at).toLocaleDateString('vi-VN')} · {t.name}</span>
                  </span>
                  <span className="flex-none rounded-full bg-warm-50 px-2.5 py-1 text-[11px] font-semibold text-ink-soft">{c.view_count} lượt xem</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </CardShell>
  )
}
