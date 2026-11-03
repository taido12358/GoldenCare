import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { assistantService, type AssistantAnswer } from '../../services/assistantService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { toast } from '../../store/useToastStore'
import { canListen, canSpeak, listenOnce, speak, stopSpeaking } from '../../utils/speech'

const SUGGESTIONS = ['Hôm nay có lịch gì?', 'Mấy giờ tôi uống thuốc?', 'Hôm nay ngày âm mấy?', 'Gọi cho con']

/**
 * "Hỏi trợ lý" — ông bà nói hoặc chạm câu hỏi mẫu; trợ lý trả lời bằng chữ to VÀ đọc thành tiếng (ADR-0010, giai đoạn 3B).
 * Không phải AI tự do: chỉ trả lời về dữ liệu của chính ông bà (lịch, thuốc, nước, ngày Âm), hướng dẫn cấp cứu khi có dấu hiệu
 * nguy hiểm, và chuyển những gì còn lại cho con cháu. Tình huống nguy hiểm hiển thị nổi bật + nút gọi 115.
 */
export default function AssistantPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const isElder = user?.role === 'elder'
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null)
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [forwarded, setForwarded] = useState(false)
  const stopListenRef = useRef<(() => void) | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const micOk = canListen()

  // Rời trang: tắt đọc, tắt nghe
  useEffect(() => () => { stopSpeaking(); stopListenRef.current?.(); audioRef.current?.pause() }, [])

  const say = useCallback((a: AssistantAnswer) => {
    stopSpeaking(); audioRef.current?.pause()
    if (a.audio_url) {
      const el = new Audio(a.audio_url)
      audioRef.current = el
      el.play().catch(() => speak(a.text)) // trình duyệt chặn tự phát → đọc bằng giọng máy
    } else {
      speak(a.text)
    }
  }, [])

  const ask = useCallback(async (q: string) => {
    const question = q.trim()
    if (!question || busy) return
    setBusy(true); setAsked(question); setAnswer(null); setForwarded(false); setText('')
    try {
      const res = await assistantService.ask(question, currentFamily?.id)
      setAnswer(res.data.data)
      say(res.data.data)
    } catch {
      toast.error('Chưa hỏi được. Bác kiểm tra mạng rồi thử lại nhé.')
    } finally {
      setBusy(false)
    }
  }, [busy, currentFamily, say])

  const startListening = async () => {
    if (listening) { stopListenRef.current?.(); return }
    stopSpeaking()
    setListening(true)
    const l = listenOnce()
    stopListenRef.current = l.stop
    const heard = await l.promise
    setListening(false); stopListenRef.current = null
    if (heard) void ask(heard)
    else toast.error('Con chưa nghe rõ. Bác nói lại hoặc chạm câu hỏi bên dưới nhé.')
  }

  const submit = (e: FormEvent) => { e.preventDefault(); void ask(text) }

  const forward = async () => {
    try {
      const res = await assistantService.forward(asked)
      setForwarded(res.data.data.sent)
      toast[res.data.data.sent ? 'success' : 'error'](res.data.data.message)
    } catch {
      toast.error('Chưa nhắn được. Bác gọi điện cho con cháu giúp con nhé.')
    }
  }

  const emergency = answer?.kind === 'emergency'
  const size = isElder ? 'text-xl' : 'text-base'
  return (
    <div className="max-w-2xl mx-auto px-5 py-8 space-y-6 animate-fade-in">
      <PageHeader
        icon={<Icon name="sparkle" size={22} />}
        title="Hỏi trợ lý"
        subtitle="Hỏi về lịch, giờ uống thuốc, ngày Âm — hoặc nhờ con nhắn con cháu"
        backTo={isElder ? '/elder-home' : '/home'}
      />

      {micOk && (
        <Button onClick={startListening} size="lg" variant={listening ? 'danger' : 'primary'} className="w-full min-h-[72px] text-2xl" disabled={busy}>
          <Icon name="microphone" size={32} weight="fill" /> {listening ? 'Đang nghe… chạm để dừng' : 'Bấm để hỏi bằng giọng nói'}
        </Button>
      )}

      <form onSubmit={submit} className="flex gap-2">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          maxLength={300}
          placeholder="Hoặc gõ câu hỏi ở đây"
          aria-label="Câu hỏi"
          className={`flex-1 min-w-0 rounded-2xl border border-border bg-surface px-4 py-3 text-ink focus:border-primary focus:ring-4 focus:ring-primary/10 ${size}`}
        />
        <Button type="submit" size="lg" loading={busy} disabled={!text.trim()} className="min-h-[56px] px-6 text-lg">Hỏi</Button>
      </form>

      {!answer && !busy && (
        <div className="space-y-3">
          <p className={`font-semibold text-ink-soft ${size}`}>Bác chạm vào câu hỏi mẫu:</p>
          <div className="grid gap-3">
            {SUGGESTIONS.map((s, i) => (
              <button key={s} onClick={() => ask(s)} className={`text-left rounded-2xl border border-border bg-surface px-5 py-4 min-h-[56px] font-semibold text-ink hover:bg-primary-light transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm animate-slide-up ${size}`} style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>{s}</button>
            ))}
          </div>
        </div>
      )}

      {busy && <p role="status" className={`text-ink-soft ${size}`}>Con đang tìm câu trả lời…</p>}

      {answer && (
        <section
          aria-live="polite"
          role={emergency ? 'alert' : 'region'}
          aria-label="Câu trả lời của trợ lý"
          className={`rounded-3xl border p-6 space-y-4 animate-scale-in ${emergency ? 'border-danger bg-danger-light' : 'border-border bg-surface'}`}
          style={{ opacity: 0 }}
        >
          <p className={`font-semibold text-ink-soft ${size}`}>Bác hỏi: “{asked}”</p>
          <p className={`font-bold leading-relaxed ${emergency ? 'text-danger' : 'text-ink'} ${isElder ? 'text-2xl' : 'text-xl'}`}>{answer.text}</p>
          {answer.disclaimer && <p className="text-base text-ink-soft leading-relaxed">{answer.disclaimer}</p>}

          <div className="grid gap-3">
            {answer.actions.map((a, i) => {
              if (a.type === 'call' && a.phone) {
                const is115 = a.phone === '115'
                return (
                  <a
                    key={i}
                    href={`tel:${a.phone}`}
                    className={`inline-flex items-center justify-center gap-2 rounded-[16px] min-h-[64px] px-5 text-xl font-bold shadow-md animate-scale-in hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 ${is115 ? 'bg-danger text-white' : 'bg-primary-light text-ink border border-primary/30'}`}
                    style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}
                  >
                    <Icon name="phone" size={26} weight="fill" /> {a.label}
                  </a>
                )
              }
              if (a.type === 'forward') {
                return <Button key={i} onClick={forward} disabled={forwarded} size="lg" variant="outline" className="min-h-[64px] text-xl animate-scale-in hover:-translate-y-0.5 transition-all duration-200" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>{forwarded ? 'Đã nhắn con cháu' : a.label}</Button>
              }
              if (a.type === 'open' && a.path) {
                return <Button key={i} onClick={() => navigate(a.path as string)} size="lg" variant="outline" className="min-h-[64px] text-xl animate-scale-in hover:-translate-y-0.5 transition-all duration-200" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>{a.label}</Button>
              }
              return null
            })}
            {(canSpeak() || answer.audio_url) && (
              <Button onClick={() => say(answer)} variant="ghost" size="lg" className="min-h-[56px] text-lg"><Icon name="speaker-high" size={22} /> Nghe lại</Button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
