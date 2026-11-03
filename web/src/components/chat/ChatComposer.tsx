import { useEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { GreetingDraftPanel } from '../GreetingDraftPanel'
import { greetingService, type GreetingTemplate } from '../../services/greetingService'
import { memoryService } from '../../services/memoryService'
import { putToPresignedUrl } from '../../services/uploadService'
import { resizePhotoForUpload } from '../../utils/imageResize'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { GREETING_OCCASIONS } from '../../config/constants'
import { toast } from '../../store/useToastStore'

const QUICK_PHRASES = [
  'Hôm nay mình ăn cơm chưa ạ?',
  'Nhớ giữ gìn sức khỏe nhé ❤️',
  'Chúc cả nhà một ngày vui vẻ 🌸',
  'Cuối tuần cả nhà mình gặp nhau nhé!',
  'Con nhớ nhà lắm',
]

export interface OutgoingMessage { content: string; photo_url: string | null; occasion: string | null }

interface Props {
  familyId: string
  /** Người nhận (để AI soạn lời xưng hô đúng); bỏ trống ở luồng "Cả nhà". */
  receiverId?: string
  disabled?: boolean
  placeholder?: string
  onSend: (msg: OutgoingMessage) => Promise<void> | void
  /** Gửi nhanh một trái tim (không cần gõ). */
  onHeart?: () => Promise<void> | void
  /** Ông bà: ô nhập và nút to, chữ ≥ 24px (ràng buộc ii). */
  large?: boolean
}

/**
 * Ô soạn tin cố định ở đáy màn trò chuyện: gõ rồi Enter là gửi (Shift+Enter xuống dòng), nút ảnh, nút ❤ gửi nhanh,
 * và khay "Gợi ý" (câu có sẵn, mẫu theo dịp lễ, soạn bằng AI nếu hệ thống bật).
 */
export function ChatComposer({ familyId, receiverId, disabled, placeholder = 'Nhắn gì đó cho người thân…', onSend, onHeart, large = false }: Props) {
  const btn = large ? 'w-16 h-16' : 'w-11 h-11'
  const ic = large ? 28 : 20
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tray, setTray] = useState(false)
  const [occasion, setOccasion] = useState<string | null>(null)
  const [templates, setTemplates] = useState<GreetingTemplate[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!photo) { setPreview(null); return }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  // Ô nhập tự cao lên theo nội dung (tối đa ~5 dòng)
  useEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [text])

  useEffect(() => {
    if (!tray || !occasion) { setTemplates([]); return }
    let alive = true
    greetingService.getTemplates(occasion).then(r => { if (alive) setTemplates(r.data.data.templates.slice(0, 6)) }).catch(() => {})
    return () => { alive = false }
  }, [tray, occasion])

  const canSend = (text.trim().length > 0 || !!photo) && !busy && !disabled

  const send = async () => {
    if (!canSend) return
    setBusy(true)
    try {
      let photoUrl: string | null = null
      if (photo) {
        const { full } = await resizePhotoForUpload(photo)
        const presigned = await memoryService.getPresignedUrl({ file_name: 'chat.jpg', file_size_bytes: full.blob.size, content_type: 'image/jpeg' })
        const { upload_url, public_url } = presigned.data.data
        await putToPresignedUrl(upload_url, full.blob)
        photoUrl = public_url
      }
      await onSend({ content: text.trim() || '📷', photo_url: photoUrl, occasion })
      setText(''); setPhoto(null); setOccasion(null); setTray(false)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa gửi được, bạn thử lại nhé'))
    } finally {
      setBusy(false)
    }
  }

  const pick = (s: string) => { setText(s); setTray(false); taRef.current?.focus() }

  return (
    <div className="bg-surface/95 backdrop-blur border-t border-border/70">
      {tray && (
        <div className="px-3 sm:px-4 pt-3 pb-1 space-y-3 max-h-[45vh] overflow-y-auto animate-fade-in">
          <div className="flex flex-wrap gap-2">
            {QUICK_PHRASES.map(p => (
              <button key={p} type="button" onClick={() => pick(p)} className={`px-3.5 py-2 rounded-full bg-primary-light text-primary-dark ${large ? 'text-2xl min-h-[56px]' : 'text-sm'} font-semibold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200`}>{p}</button>
            ))}
          </div>
          <div>
            <p className="text-xs font-bold text-ink-soft mb-1.5">Lời chúc theo dịp</p>
            <div className="flex flex-wrap gap-1.5">
              {GREETING_OCCASIONS.map(o => (
                <button key={o} type="button" aria-pressed={occasion === o} onClick={() => setOccasion(occasion === o ? null : o)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors ${occasion === o ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-soft hover:border-primary/40'}`}>
                  {o}
                </button>
              ))}
            </div>
            {templates.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {templates.map(t => (
                  <li key={t.id}>
                    <button type="button" onClick={() => pick(t.content)} className={`w-full text-left ${large ? 'text-2xl' : 'text-sm'} text-ink bg-warm-50 hover:bg-warm-100 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl px-3.5 py-2.5 transition-all duration-200`}>{t.content}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <GreetingDraftPanel familyId={familyId} receiverId={receiverId} occasion={occasion ?? undefined} onPick={pick} />
        </div>
      )}

      {preview && (
        <div className="px-4 pt-3 flex items-center gap-3">
          <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-border">
            <img src={preview} alt="Ảnh sắp gửi" className="w-full h-full object-cover" />
            <button type="button" onClick={() => setPhoto(null)} aria-label="Bỏ ảnh" className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center">
              <Icon name="x" size={12} weight="bold" />
            </button>
          </div>
          <p className="text-xs text-muted">Ảnh sẽ gửi cùng tin nhắn</p>
        </div>
      )}

      <div className={`flex items-end gap-1.5 sm:gap-2 p-2.5 sm:p-3 ${large ? 'flex-wrap' : ''}`}>
        <button type="button" onClick={() => setTray(t => !t)} aria-label="Gợi ý lời chúc" aria-expanded={tray}
          className={`${btn} rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${tray ? 'bg-primary text-white' : 'bg-warm-100 text-ink-soft hover:bg-primary-light hover:text-primary'}`}>
          <Icon name="sparkle" size={ic} />
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Gửi ảnh"
          className={`${btn} rounded-full bg-warm-100 text-ink-soft hover:bg-primary-light hover:text-primary flex items-center justify-center flex-shrink-0 transition-colors`}>
          <Icon name="camera" size={ic} />
        </button>
        {/* Ông bà không thấy nút chưa dùng được — giữ hàng soạn tin vừa 375px với nút 64px. */}
        {!large && <button
          type="button"
          aria-label="Gửi tin nhắn thoại (sắp có)"
          onClick={() => toast.info('Nhắn thoại sắp ra mắt — đang phát triển.')}
          className={`${btn} rounded-full bg-warm-100 text-ink-soft hover:bg-primary-light hover:text-primary flex items-center justify-center flex-shrink-0 transition-colors`}
        >
          <Icon name="microphone" size={20} />
        </button>}
        {/* Ông bà: nút công cụ một hàng, ô nhập + nút gửi hàng dưới — ô nhập đủ rộng cho chữ 24px. */}
        {large && <span aria-hidden="true" className="basis-full h-0" />}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { setPhoto(e.target.files?.[0] ?? null); e.target.value = '' }} />

        <textarea
          ref={taRef}
          value={text}
          rows={1}
          maxLength={2000}
          disabled={disabled}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() }
          }}
          placeholder={placeholder}
          aria-label="Nội dung tin nhắn"
          className={`flex-1 min-w-0 resize-none rounded-3xl border-2 border-border bg-surface px-4 py-3 ${large ? 'text-2xl max-h-[180px]' : 'text-[15px] max-h-[132px]'} text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary`}
        />

        {canSend || !onHeart ? (
          <button type="button" onClick={() => void send()} disabled={!canSend} aria-label="Gửi"
            className={`${btn} rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0 disabled:opacity-40 hover:bg-primary-dark active:scale-95 transition-[background-color,transform] btn-3d [--lip:rgb(var(--color-primary-lip))]`}>
            <Icon name="paper-plane" size={ic} weight="fill" />
          </button>
        ) : (
          <button type="button" onClick={() => void onHeart()} disabled={busy || disabled} aria-label="Gửi trái tim"
            className={`${btn} rounded-full bg-primary-light text-primary flex items-center justify-center flex-shrink-0 hover:bg-primary hover:text-white active:scale-95 transition-[background-color,color,transform] disabled:opacity-40`}>
            <Icon name="heart" size={large ? 30 : 22} weight="fill" />
          </button>
        )}
      </div>
    </div>
  )
}
