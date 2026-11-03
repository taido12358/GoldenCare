import { useEffect, useState } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import { Select } from './Input'
import { greetingService, type GreetingDraftRelation, type GreetingDraftStyle } from '../services/greetingService'
import { authService } from '../services/authService'
import { GREETING_STYLES } from '../config/constants'
import { toast } from '../store/useToastStore'
import { getFriendlyErrorMessage } from '../utils/errorMessage'

const RELATIONS: { value: GreetingDraftRelation; label: string }[] = [
  { value: 'to_grandparent', label: 'Cháu gửi người lớn tuổi' },
  { value: 'to_parent', label: 'Con gửi bố mẹ' },
  { value: 'to_child', label: 'Gửi con cháu' },
  { value: 'to_sibling', label: 'Anh chị em' },
  { value: 'other', label: 'Khác / chưa rõ' },
]
const STORAGE_KEY = 'gm-greeting-relation'

function loadRelation(): GreetingDraftRelation {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (RELATIONS.some(r => r.value === v)) return v as GreetingDraftRelation
  } catch { /* trình duyệt chặn lưu trữ: dùng mặc định */ }
  return 'other'
}

interface Props {
  familyId: string
  receiverId?: string
  occasion?: string
  eventId?: string
  /** Người dùng chọn 1 bản nháp → đưa vào ô nội dung để chỉnh sửa (không tự gửi). */
  onPick: (text: string) => void
}

/** "Soạn giúp bằng AI": 3 bản nháp để chọn rồi tự chỉnh. Chỉ hiện khi hệ thống bật tính năng (GET /auth/config). */
export function GreetingDraftPanel({ familyId, receiverId, occasion, eventId, onPick }: Props) {
  const [enabled, setEnabled] = useState(false)
  const [style, setStyle] = useState<GreetingDraftStyle>('warm')
  const [relation, setRelation] = useState<GreetingDraftRelation>(loadRelation)
  const [loading, setLoading] = useState(false)
  const [drafts, setDrafts] = useState<string[]>([])

  useEffect(() => {
    let alive = true
    authService.getConfig().then(r => { if (alive) setEnabled(!!r.data.data.ai?.greeting_draft) }).catch(() => {})
    return () => { alive = false }
  }, [])

  if (!enabled) return null

  const changeRelation = (v: GreetingDraftRelation) => {
    setRelation(v)
    try { localStorage.setItem(STORAGE_KEY, v) } catch { /* bỏ qua */ }
  }

  const generate = async () => {
    setLoading(true)
    try {
      const res = await greetingService.draftGreeting(familyId, {
        receiver_id: receiverId || undefined, occasion: occasion || undefined, style, relation, event_id: eventId || undefined,
      })
      setDrafts(res.data.data.drafts)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Chưa soạn được lúc này. Bạn có thể dùng mẫu có sẵn hoặc tự viết.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section aria-label="Soạn giúp bằng AI" className="rounded-2xl border border-primary/20 bg-primary-light/30 p-4 space-y-3">
      <p className="text-sm font-bold text-ink flex items-center gap-1.5"><Icon name="sparkles" size={16} className="text-primary" /> Soạn giúp bằng AI</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Select label="Xưng hô" value={relation} onChange={e => changeRelation(e.target.value as GreetingDraftRelation)} options={RELATIONS} />
        <Select label="Phong cách" value={style} onChange={e => setStyle(e.target.value as GreetingDraftStyle)} options={GREETING_STYLES.map(s => ({ value: s.id, label: s.label }))} />
      </div>
      <Button type="button" variant="outline" size="sm" loading={loading} onClick={generate}>
        <Icon name="sparkles" size={15} /> {drafts.length ? 'Soạn lại' : 'Soạn giúp'}
      </Button>
      {drafts.length > 0 && (
        <div className="space-y-2">
          {drafts.map((d, i) => (
            <button key={i} type="button" onClick={() => onPick(d)}
              className="w-full text-left rounded-2xl border border-border bg-surface p-3 text-sm text-ink hover:border-primary hover:bg-primary-light/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm animate-slide-up" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
              {d}
              <span className="block mt-1 text-xs font-bold text-primary">Dùng bản này — bạn vẫn chỉnh sửa được</span>
            </button>
          ))}
          <p className="text-xs font-medium text-muted">Do AI soạn — hãy đọc lại trước khi gửi.</p>
        </div>
      )}
    </section>
  )
}
