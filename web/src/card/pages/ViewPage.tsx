import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Spinner } from '../../components/Spinner'
import { cardApi, CardData } from '../api'
import { CardShell } from '../CardShell'
import { EnvelopeScene } from '../scene/EnvelopeScene'
import { getTemplate, templateVars } from '../templates'

export default function ViewPage() {
  const { id = '' } = useParams()
  const [card, setCard] = useState<CardData | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')

  useEffect(() => {
    let off = false
    setState('loading'); setCard(null)
    cardApi.getCard(id)
      .then(c => { if (!off) { setCard(c); setState('ok') } })
      .catch(e => { if (!off) setState(e?.response?.status === 404 ? 'missing' : 'error') })
    return () => { off = true }
  }, [id])

  useEffect(() => {
    if (!card) return
    const prev = document.title
    document.title = `Thiệp từ ${card.sender_name} · Golden Memories`
    return () => { document.title = prev }
  }, [card])

  const vars = templateVars(getTemplate(card?.template)) as React.CSSProperties

  return (
    <CardShell scene style={vars}>
      {state === 'loading' && <div className="flex h-[50vh] items-center justify-center"><Spinner className="h-8 w-8 text-white" /></div>}
      {(state === 'missing' || state === 'error') && (
        <div className="mt-16 text-center">
          <p className="text-base font-semibold text-white">
            {state === 'missing' ? 'Không tìm thấy thiệp này.' : 'Chưa tải được thiệp. Vui lòng thử lại.'}
          </p>
          <Link to="/" className="mt-4 inline-block text-sm font-semibold text-white/70 underline-offset-2 hover:underline">Về trang chủ</Link>
        </div>
      )}
      {state === 'ok' && card && (
        <EnvelopeScene
          card={{ recipient: card.recipient_name, message: card.message, sender: card.sender_name, template: card.template }}
          afterReveal={(
            <div className="rounded-2xl border border-white/15 bg-white/95 p-4 text-center shadow-lg">
              <p className="mb-3 text-sm leading-relaxed text-ink-soft">Bạn cũng muốn gửi <strong className="text-primary">thiệp yêu thương</strong> đến người thân?</p>
              <Link to="/tao-thiep"><Button className="w-full">Tạo thiệp của bạn</Button></Link>
            </div>
          )}
        />
      )}
    </CardShell>
  )
}
