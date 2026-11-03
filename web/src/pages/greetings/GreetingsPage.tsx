import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { greetingService, type ConversationItem, type FamilyThreadSummary, type Greeting } from '../../services/greetingService'
import { healthService, type TodayData } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { Avatar } from '../../components/Avatar'
import { StateEmpty, StateEmptyElder, StateError, StateErrorElder } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { usePolling } from '../../hooks/usePolling'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { toast } from '../../store/useToastStore'

/** "10:05" hôm nay · "Hôm qua" · "08/10". */
function shortTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date(); const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

const isElderConv = (c: ConversationItem) => c.role === 'elder' || c.family_role === 'elder'

// Câu soạn sẵn (nội dung lời chúc) — bấm mở trang Gửi lời chúc với câu này, vẫn phải chọn người nhận.
const QUICK_TEXTS = [
  { label: 'Chúc buổi sáng', text: 'Chúc buổi sáng tốt lành nhé!' },
  { label: 'Hỏi thăm sức khoẻ', text: 'Dạo này có khoẻ không? Con nhớ cả nhà lắm!' },
  { label: 'Chúc ngủ ngon', text: 'Chúc ngủ ngon, sức khoẻ dồi dào nhé!' },
  { label: 'Chúc mừng sinh nhật', text: 'Chúc mừng sinh nhật! Mong luôn khoẻ mạnh và hạnh phúc.' },
]

/**
 * Thiết kế `07 · Lời chúc & Chat` → "Lời chúc — Danh sách" (con cháu) và "Lời chúc — Ông bà" (`role === 'elder'`).
 */
export default function GreetingsPage() {
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  return isElder ? <ElderGreetings /> : <ConversationList />
}

// ─── Con cháu: danh sách trò chuyện ─────────────────────────────────────────────────────────────────

function ConversationList() {
  const navigate = useNavigate()
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  const setGlobalUnread = useGreetingUnreadStore(s => s.setCount)
  // Danh sách được đệm theo (gia đình, tài khoản): quay lại tab là hiện ngay, làm mới ngầm ở nền.
  const cacheKey = `greet:list:${currentFamily?.id ?? ''}:${me?.id ?? ''}`
  const cached = cacheGet<{ items: ConversationItem[]; family: FamilyThreadSummary }>(cacheKey)
  const [items, setItems] = useState<ConversationItem[]>(cached?.items ?? [])
  const [family, setFamily] = useState<FamilyThreadSummary | null>(cached?.family ?? null)
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    try {
      const r = await greetingService.getConversations(currentFamily.id)
      cacheSet(`greet:list:${currentFamily.id}:${me?.id ?? ''}`, { items: r.data.data.conversations, family: r.data.data.family_thread })
      setItems(r.data.data.conversations)
      setFamily(r.data.data.family_thread)
      setGlobalUnread(r.data.data.conversations.reduce((s, c) => s + c.unread, 0) + r.data.data.family_thread.unread)
      setError('')
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Không tải được danh sách. Bạn thử lại nhé.'))
    } finally {
      setLoading(false)
    }
  }, [currentFamily, setGlobalUnread, me?.id])

  useEffect(() => { void load() }, [load])
  usePolling(load, 30_000, !!currentFamily)

  const preview = (content: string | null, photo: string | null, lastSender: string | null) => {
    if (!content && !photo) return null
    const mine = lastSender === me?.id
    const body = content && content !== '📷' ? content : 'Ảnh'
    return `${mine ? 'Bạn: ' : ''}${body}`
  }

  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.12em]">Lời chúc</p>
          <h1 className="mt-1 font-display text-[28px] md:text-[32px] font-extrabold leading-tight">Nhắn cho người thân</h1>
          <p className="mt-1 text-[15px] text-white/90">Nhắn tin, gửi ảnh và yêu thương cho người thân.</p>
        </div>
        <button type="button" onClick={() => navigate('/greetings/send')} className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-surface text-sm font-bold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
          <Icon name="gift" size={18} /> Gửi lời chúc
        </button>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 lg:gap-6 items-start">
        <section aria-label="Trò chuyện" className="bg-surface border border-border rounded-4xl p-3 md:p-4 space-y-2 min-w-0">
          {loading ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-3 py-3">
                  <Skeleton className="w-12 h-12 !rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
                </div>
              ))}
            </div>
          ) : error && items.length === 0 ? (
            <StateError title="Chưa tải được" onRetry={() => { setLoading(true); void load() }} className="!border-0" />
          ) : (
            <ul className="space-y-2">
              <li>
                <button onClick={() => navigate('/greetings/family')} className="w-full flex items-center gap-3 rounded-2.5xl bg-primary-light px-3 py-3 text-left hover:brightness-[0.98] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                  <span className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0"><Icon name="users" size={24} /></span>
                  <ConvText
                    name="Cả nhà"
                    tag="Ghim"
                    time={shortTime(family?.last_at ?? null)}
                    text={preview(family?.last_content ?? null, null, family?.last_sender_id ?? null) ?? 'Gửi một lời cho tất cả mọi người'}
                    unread={family?.unread ?? 0}
                  />
                </button>
              </li>
              {items.map((c, i) => (
                <li key={c.id} className="animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                  <button onClick={() => navigate(`/greetings/${c.id}`)} className="w-full flex items-center gap-3 rounded-2.5xl bg-warm-50 px-3 py-3 text-left transition-all duration-200 hover:brightness-[0.98] hover:-translate-y-0.5 hover:shadow-sm">
                    <Avatar src={c.avatar_url} name={c.name} size="lg" />
                    <ConvText
                      name={c.name ?? 'Thành viên'}
                      tag={isElderConv(c) ? 'Ông bà' : c.family_role === 'admin' ? 'Quản trị' : undefined}
                      time={shortTime(c.last_at)}
                      text={preview(c.last_content, c.last_photo, c.last_sender_id) ?? 'Gửi lời chào đầu tiên'}
                      unread={c.unread}
                    />
                  </button>
                </li>
              ))}
              {items.length === 0 && (
                <li>
                  <StateEmpty
                    icon="users"
                    title="Chưa có ai để trò chuyện"
                    message="Mời người thân vào gia đình để bắt đầu gửi lời chúc và chia sẻ khoảnh khắc."
                    actionLabel="Mời người thân"
                    onAction={() => navigate('/family-group')}
                    className="!border-0"
                  />
                </li>
              )}
            </ul>
          )}
        </section>

        <div className="space-y-5 min-w-0">
          <section className="bg-surface border border-border rounded-4xl p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-ink">Gửi nhanh</h2>
            <p className="text-sm text-ink-soft">Câu soạn sẵn — bấm rồi chọn người nhận.</p>
            <ul className="space-y-2">
              {QUICK_TEXTS.map((t, ti) => (
                <li key={t.label} className="animate-slide-right" style={{ animationDelay: `${ti * 40}ms`, opacity: 0 }}>
                  <button
                    onClick={() => navigate(`/greetings/send?text=${encodeURIComponent(t.text)}`)}
                    className="w-full flex items-center justify-between gap-2 rounded-2xl bg-warm-50 px-4 py-2.5 text-left text-sm font-semibold text-ink hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
                  >
                    {t.label} <Icon name="chevron-right" size={18} className="text-ink-soft flex-shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="bg-secondary-light rounded-4xl p-5 space-y-2">
            <h2 className="font-display text-lg font-extrabold text-secondary-dark">Ông bà trả lời thế nào?</h2>
            <p className="text-sm text-ink">Ông bà thấy lời chúc của bạn bằng chữ lớn, bấm một nút to để gửi lại trái tim hoặc nhắn lại. Trả lời của ông bà hiện ngay trong khung trò chuyện.</p>
          </section>
        </div>
      </div>
    </div>
  )
}

function ConvText({ name, tag, time, text, unread }: { name: string; tag?: string; time: string; text: string; unread: number }) {
  return (
    <span className="flex-1 min-w-0">
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate font-extrabold text-ink">
          {name}
          {tag && <span className="ml-2 align-middle text-[11px] font-bold text-secondary-dark bg-secondary-light rounded-full px-2 py-0.5">{tag}</span>}
        </span>
        <span className="text-xs text-ink-soft flex-shrink-0">{time}</span>
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className={`text-sm truncate ${unread ? 'font-bold text-ink' : 'text-ink-soft'}`}>{text}</span>
        {unread > 0 && (
          <span aria-label={`${unread} tin chưa đọc`} className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-primary text-on-primary text-[11px] font-extrabold flex items-center justify-center flex-shrink-0">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </span>
    </span>
  )
}

// ─── Ông bà: lời chúc của con cháu ──────────────────────────────────────────────────────────────────

/** Chữ ≥ 24px, nút ≥ 64px, không thanh dưới, không Cài đặt (ràng buộc ii). */
function ElderGreetings() {
  const navigate = useNavigate()
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  const setGlobalUnread = useGreetingUnreadStore(s => s.setCount)
  const [greetings, setGreetings] = useState<Greeting[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [today, setToday] = useState<TodayData | null>(null)
  const [sending, setSending] = useState<string | null>(null)
  const xung = me?.gender === 'female' ? 'bà' : me?.gender === 'male' ? 'ông' : 'bác'
  const Xung = xung.charAt(0).toUpperCase() + xung.slice(1)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const r = await greetingService.getReceivedGreetings(1, 20)
      setGreetings(r.data.data.greetings)
      // Mở trang là coi như đã xem — xoá số trên nút "Nhắn tin cho con cháu".
      if (r.data.data.greetings.some(g => !g.read_at)) {
        greetingService.markAllRead().then(() => setGlobalUnread(0)).catch(() => {})
      }
    } catch {
      setFailed(true)
    }
  }, [setGlobalUnread])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!currentFamily || !me) return
    healthService.getToday(currentFamily.id, me.id).then(r => setToday(r.data.data)).catch(() => setToday(null))
  }, [currentFamily, me])

  const sendHeart = async (g: Greeting) => {
    if (g.reaction === 'heart' || sending) return
    setSending(g.id)
    setGreetings(prev => prev?.map(x => (x.id === g.id ? { ...x, reaction: 'heart' } : x)) ?? prev)
    try {
      await greetingService.react(g.id, 'heart')
      toast.success(`Đã gửi trái tim cho ${g.sender.name}`)
    } catch {
      setGreetings(prev => prev?.map(x => (x.id === g.id ? { ...x, reaction: g.reaction } : x)) ?? prev)
      toast.error(`Chưa gửi được. ${Xung} bấm lại giúp con nhé.`)
    } finally {
      setSending(null)
    }
  }

  const meds = today?.medications
  const medText = meds && meds.total > 0
    ? meds.taken === meds.total
      ? `${Xung} đã uống đủ ${meds.total} liều hôm nay.`
      : `${Xung} đã uống ${meds.taken} trong ${meds.total} liều.${meds.next ? ` Còn một liều lúc ${meds.next.scheduled_time}.` : ''}`
    : null

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-8">
      <div className="space-y-3">
        <h1 className="font-display text-[34px] md:text-[40px] font-extrabold text-ink leading-tight animate-slide-down">Hôm nay con cháu nhắn cho {xung}</h1>
        <p className="text-2xl font-bold text-ink-soft leading-snug animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>Bấm nút to màu cam để gửi lại một trái tim. Không cần gõ chữ.</p>
      </div>

      {greetings === null && !failed ? (
        <div className="space-y-4" aria-busy="true">{[0, 1].map(i => <Skeleton key={i} className="h-48 w-full !rounded-5xl" />)}</div>
      ) : failed ? (
        <StateErrorElder onRetry={() => void load()} />
      ) : greetings && greetings.length === 0 ? (
        <StateEmptyElder icon="mail-heart" title="Chưa có lời chúc mới" message="Khi con cháu nhắn, lời chúc sẽ hiện ở đây." />
      ) : (
        <ul className="space-y-5">
          {greetings?.map((g, i) => (
            <li key={g.id} className="bg-surface border border-border rounded-5xl px-6 md:px-8 py-6 space-y-4 animate-slide-up" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
              <div className="flex items-center gap-4">
                <Avatar src={g.sender.avatar_url} name={g.sender.name} size="xl" />
                <div className="min-w-0">
                  <p className="text-2xl font-extrabold text-ink truncate">{g.sender.name}</p>
                  <p className="text-2xl text-ink-soft">{shortTime(g.created_at)}</p>
                </div>
              </div>
              {g.content && <p className="text-[28px] text-ink leading-snug whitespace-pre-wrap break-words">{g.content}</p>}
              {g.photo_url && <img src={g.photo_url} alt="" loading="lazy" className="w-full max-h-[420px] object-cover rounded-3xl" />}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => sendHeart(g)}
                  disabled={g.reaction === 'heart' || sending === g.id}
                  className={`flex-1 min-h-[72px] rounded-3xl flex items-center justify-center gap-3 text-2xl font-extrabold transition-[filter] ${g.reaction === 'heart' ? 'bg-primary-light text-primary-dark' : 'bg-primary text-on-primary hover:bg-primary-dark'}`}
                >
                  <Icon name="heart" size={32} weight={g.reaction === 'heart' ? 'fill' : 'regular'} />
                  {g.reaction === 'heart' ? 'Đã gửi trái tim' : 'Gửi trái tim'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/greetings/${g.sender.id}`)}
                  className="flex-1 min-h-[72px] rounded-3xl border-2 border-primary flex items-center justify-center gap-3 text-2xl font-extrabold text-primary-dark hover:bg-primary-light"
                >
                  <Icon name="chat-circle" size={32} /> Nhắn lại
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {medText && (
        <section aria-label="Nhắc thuốc" className="bg-surface border border-border rounded-5xl px-6 md:px-8 py-6 space-y-4">
          <h2 className="font-display text-[28px] font-extrabold text-ink">Nhắc thuốc</h2>
          <p className="text-2xl text-ink leading-snug">{medText}</p>
          <Link to="/health" className="inline-flex items-center gap-3 min-h-[64px] px-6 rounded-3xl bg-primary-light text-2xl font-extrabold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
            <Icon name="pill" size={28} /> Xem nhắc thuốc
          </Link>
        </section>
      )}
    </div>
  )
}
