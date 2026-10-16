import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cardApi } from '../api'
import { CardShell } from '../CardShell'
import { PreviewOverlay } from '../PreviewOverlay'
import { useSession } from '../session'
import { TemplateGlyph } from '../scene/TemplateGlyph'
import { SAMPLE_MESSAGES, TEMPLATE_LIST, TemplateId } from '../templates'

const MAX_MESSAGE = 500

export default function CreatePage() {
  const navigate = useNavigate()
  const { user } = useSession()
  const [recipient, setRecipient] = useState('')
  const [message, setMessage] = useState('')
  const [template, setTemplate] = useState<TemplateId>('lotus')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)

  const validate = (): string => {
    if (!recipient.trim()) return 'Vui lòng nhập tên người nhận.'
    if (!message.trim()) return 'Vui lòng viết lời chúc.'
    return ''
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validate()
    if (problem) { setError(problem); return }
    setBusy(true); setError('')
    try {
      const created = await cardApi.createCard({ recipient_name: recipient.trim(), message: message.trim(), template })
      navigate(`/thiep/${created.id}/qr`, { state: { recipient: recipient.trim(), template } })
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Chưa tạo được thiệp. Vui lòng thử lại.'))
      setBusy(false)
    }
  }

  const openPreview = () => {
    const problem = validate()
    if (problem) { setError(problem); return }
    setError(''); setPreview(true)
  }

  return (
    <CardShell>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-5">
        <div>
          <h1 className="text-xl font-extrabold text-ink">Tạo thiệp mới</h1>
          <p className="mt-1 text-sm text-ink-soft">Người gửi sẽ hiện là <strong className="text-ink">{user?.name || 'tài khoản của bạn'}</strong>.</p>
        </div>

        <Input label="Gửi đến ai?" placeholder="Mẹ, cô Lan, em yêu…" maxLength={100} value={recipient} onChange={e => setRecipient(e.target.value)} />

        <div>
          <Textarea
            label="Lời chúc" rows={5} maxLength={MAX_MESSAGE} placeholder="Viết lời chúc từ trái tim bạn…"
            value={message} onChange={e => setMessage(e.target.value)}
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-faint">
            <span>Gợi ý nhanh:</span><span>{message.length}/{MAX_MESSAGE}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {SAMPLE_MESSAGES.map((m, i) => (
              <button
                key={i} type="button" onClick={() => setMessage(m)}
                className="rounded-full border border-primary-mid bg-white px-3 py-1.5 text-left text-[11px] font-medium text-ink-soft transition hover:border-primary hover:text-primary"
              >{m.length > 34 ? m.slice(0, 34) + '…' : m}</button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 ml-0.5 text-sm font-semibold text-ink-soft">Chọn mẫu thiệp</legend>
          <div className="grid grid-cols-2 gap-3">
            {TEMPLATE_LIST.map(t => {
              const active = t.id === template
              return (
                <button
                  key={t.id} type="button" onClick={() => setTemplate(t.id)} aria-pressed={active}
                  className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-4 text-center transition ${active ? 'bg-white shadow-md' : 'border-border bg-white/70 hover:border-primary-mid'}`}
                  style={active ? { borderColor: t.accent } : undefined}
                >
                  <span className="flex h-14 w-full items-center justify-center rounded-xl" style={{ background: `linear-gradient(135deg,${t.env[0]}55,${t.env[1]}33)` }}>
                    <TemplateGlyph id={t.id} color={t.accent} size={38} />
                  </span>
                  <span className="text-sm font-bold text-ink">{t.name}</span>
                  <span className="text-[11px] text-ink-faint">{t.tagline}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {error && <p role="alert" className="rounded-xl bg-danger-light px-4 py-2.5 text-sm font-medium text-danger">{error}</p>}

        <div className="flex flex-col gap-3">
          <Button type="submit" size="lg" loading={busy} className="w-full">Tạo thiệp &amp; lấy mã QR</Button>
          <Button type="button" variant="outline" size="lg" className="w-full" onClick={openPreview}>Xem thử hiệu ứng</Button>
        </div>
      </form>

      {preview && (
        <PreviewOverlay
          card={{ recipient: recipient.trim(), message: message.trim(), sender: user?.name || 'Bạn', template }}
          onClose={() => setPreview(false)}
        />
      )}
    </CardShell>
  )
}
