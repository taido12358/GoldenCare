import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { familyService } from '../../services/familyService'
import { greetingService, type MutualGreeting, type FamilyThreadMessage, type ReactionType } from '../../services/greetingService'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { PageLoader } from '../../components/Spinner'
import { ChatBubble, dayLabel, type ChatMessage } from '../../components/chat/ChatBubble'
import { ChatComposer, type OutgoingMessage } from '../../components/chat/ChatComposer'
import { usePolling } from '../../hooks/usePolling'
import { roleLabel } from '../../config/constants'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

const PAGE = 30
const POLL_MS = 8_000
const isTemp = (id: string) => id.startsWith('tmp-')

/** MutualGreeting (API 1-1) → tin hiển thị, góc nhìn của người đang xem. */
function fromDm(g: MutualGreeting, meId: string): ChatMessage {
  const mine = g.sender_id === meId
  return {
    id: g.id, mine, content: g.content, photo_url: g.photo_url, occasion: g.occasion, created_at: g.created_at,
    reaction: g.reaction, read_at: g.read_at, senderName: g.sender.name, senderAvatar: g.sender.avatar_url,
  }
}
function fromFamily(g: FamilyThreadMessage): ChatMessage {
  return {
    id: g.id, mine: g.is_mine, content: g.content, photo_url: g.photo_url, occasion: g.occasion, created_at: g.created_at,
    reaction: g.reaction, read_at: g.read_at, senderName: g.sender.name, senderAvatar: g.sender.avatar_url,
  }
}

/**
 * Trò chuyện toàn màn hình. `/greetings/:userId` = nhắn riêng một người; `/greetings/family` = luồng "Cả nhà" (tin gửi chung).
 * Tin mới tự hiện (làm mới mỗi 8 giây khi đang mở tab), ô soạn ở đáy, kéo lên đầu để xem tin cũ.
 */
export default function ChatPage() {
  const { userId } = useParams<{ userId: string }>()
  const familyMode = !userId
  const navigate = useNavigate()
  const me = useAuthStore(s => s.user)
  const { currentFamily, members, setMembers } = useFamilyStore()
  const fid = currentFamily?.id
  const refreshUnread = useGreetingUnreadStore(s => s.setCount)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [newBelow, setNewBelow] = useState(false)
  const [error, setError] = useState('')
  const [lightbox, setLightbox] = useState<string | null>(null)

  const scrollerRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const prevHeight = useRef<number | null>(null)
  const busyPoll = useRef(false)

  const other = useMemo(() => members.find(m => m.user_id === userId) ?? null, [members, userId])
  // Chỉ tính sau khi members đã load (length > 0); nếu chưa load thì chưa biết → không block sớm.
  const isAloneFamilyMode = familyMode && members.length > 0 && !members.some(m => m.user_id !== me?.id)

  useEffect(() => {
    if (!fid || members.length > 0) return
    familyService.getMembers(fid).then(r => setMembers(r.data.data.members)).catch(() => {})
  }, [fid, members.length, setMembers])

  const normalize = useCallback((rows: (MutualGreeting | FamilyThreadMessage)[]): ChatMessage[] => {
    if (!me) return []
    return rows.map(g => (familyMode ? fromFamily(g as FamilyThreadMessage) : fromDm(g as MutualGreeting, me.id)))
  }, [familyMode, me])

  const fetchPage = useCallback(async (cursor: { before_id?: string; after_id?: string }) => {
    if (!fid) return [] as ChatMessage[]
    if (familyMode) {
      const r = await greetingService.getFamilyThread(fid, { limit: PAGE, ...cursor })
      return normalize(r.data.data.greetings)
    }
    const r = await greetingService.getThread(fid, userId!, { limit: PAGE, ...cursor })
    return normalize(r.data.data.greetings)
  }, [fid, familyMode, userId, normalize])

  const markRead = useCallback(async () => {
    if (!fid) return
    try {
      if (familyMode) await greetingService.markFamilyThreadRead(fid)
      else await greetingService.markThreadRead(fid, userId!)
      const r = await greetingService.getConversations(fid)
      refreshUnread(r.data.data.conversations.reduce((s, c) => s + c.unread, 0) + r.data.data.family_thread.unread)
    } catch { /* lần sau thử lại */ }
  }, [fid, familyMode, userId, refreshUnread])

  // Tải lần đầu: mới → cũ rồi đảo lại để cũ ở trên, mới ở dưới
  useEffect(() => {
    if (!fid || !me) return
    let alive = true
    setLoading(true); setError(''); setMessages([]); stickToBottom.current = true
    fetchPage({})
      .then(rows => { if (!alive) return; setMessages([...rows].reverse()); setHasOlder(rows.length >= PAGE); void markRead() })
      .catch(err => { if (alive) setError(getFriendlyErrorMessage(err, 'Không tải được cuộc trò chuyện')) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [fid, me, fetchPage, markRead])

  // Tự cuộn xuống đáy khi có tin mới (nếu người dùng đang ở đáy); giữ nguyên vị trí khi chèn tin cũ lên đầu
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    if (prevHeight.current !== null) {
      el.scrollTop += el.scrollHeight - prevHeight.current
      prevHeight.current = null
    } else if (stickToBottom.current) {
      bottomRef.current?.scrollIntoView({ block: 'end' })
    }
  }, [messages])

  const onScroll = () => {
    const el = scrollerRef.current
    if (!el) return
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    stickToBottom.current = nearBottom
    if (nearBottom) setNewBelow(false)
  }

  const loadOlder = async () => {
    const first = messages.find(m => !isTemp(m.id))
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    try {
      const rows = await fetchPage({ before_id: first.id })
      prevHeight.current = scrollerRef.current?.scrollHeight ?? null
      setMessages(prev => [...[...rows].reverse().filter(r => !prev.some(p => p.id === r.id)), ...prev])
      setHasOlder(rows.length >= PAGE)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không tải được tin cũ hơn'))
    } finally {
      setLoadingOlder(false)
    }
  }

  // Làm mới định kỳ: chỉ hỏi tin MỚI hơn tin thật cuối cùng
  usePolling(async () => {
    if (!fid || loading || busyPoll.current) return
    const last = [...messages].reverse().find(m => !isTemp(m.id))
    busyPoll.current = true
    try {
      const rows = await fetchPage(last ? { after_id: last.id } : {})
      if (rows.length === 0) return
      const fresh = [...rows].reverse()
      setMessages(prev => {
        const have = new Set(prev.map(p => p.id))
        const add = fresh.filter(f => !have.has(f.id))
        return add.length ? [...prev, ...add] : prev
      })
      if (fresh.some(f => !f.mine)) {
        if (!stickToBottom.current) setNewBelow(true)
        void markRead()
      }
    } catch { /* mạng chập chờn: lần sau */ } finally { busyPoll.current = false }
  }, POLL_MS, !!fid && !loading)

  const deliver = async (out: OutgoingMessage, tempId: string) => {
    if (!fid || !me) return
    try {
      let realId = tempId; let createdAt = new Date().toISOString()
      if (familyMode) {
        const r = await greetingService.broadcast(fid, { content: out.content, photo_url: out.photo_url, occasion: out.occasion })
        realId = r.data.data.id
      } else {
        const r = await greetingService.sendGreeting(fid, { receiver_id: userId!, content: out.content, photo_url: out.photo_url, occasion: out.occasion ?? undefined })
        realId = r.data.data.greeting.id; createdAt = r.data.data.greeting.created_at ?? createdAt
      }
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, id: realId, created_at: createdAt, status: undefined } : m))
    } catch (err) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed' } : m))
      throw err
    }
  }

  const send = async (out: OutgoingMessage) => {
    if (!me) return
    const tempId = `tmp-${Date.now()}`
    stickToBottom.current = true
    setMessages(prev => [...prev, {
      id: tempId, mine: true, content: out.content, photo_url: out.photo_url, occasion: out.occasion, created_at: new Date().toISOString(),
      reaction: null, read_at: null, senderName: me.name ?? 'Tôi', senderAvatar: me.avatar_url ?? null, status: 'sending',
    }])
    await deliver(out, tempId)
  }

  const retry = async (id: string) => {
    const m = messages.find(x => x.id === id)
    if (!m) return
    setMessages(prev => prev.map(x => x.id === id ? { ...x, status: 'sending' } : x))
    try { await deliver({ content: m.content, photo_url: m.photo_url, occasion: m.occasion }, id) }
    catch (err) { toast.error(getFriendlyErrorMessage(err, 'Vẫn chưa gửi được')) }
  }

  const react = async (id: string, reaction: ReactionType) => {
    const prevReaction = messages.find(m => m.id === id)?.reaction ?? null
    setMessages(prev => prev.map(m => m.id === id ? { ...m, reaction } : m))
    try { await greetingService.react(id, reaction) }
    catch { setMessages(prev => prev.map(m => m.id === id ? { ...m, reaction: prevReaction } : m)) }
  }

  const title = familyMode ? 'Cả nhà' : (other?.name ?? 'Trò chuyện')
  const subtitle = familyMode ? 'Lời gửi chung cho mọi người trong gia đình' : (other ? roleLabelFor(other.role) : '')

  if (!currentFamily) return <PageLoader />

  return (
    <div className="flex flex-col h-[calc(100dvh-121px-env(safe-area-inset-bottom))] md:h-screen bg-bg">
      <header className="flex items-center gap-3 px-3 sm:px-5 py-3 bg-surface border-b border-border/70 flex-shrink-0">
        <button onClick={() => navigate('/greetings')} aria-label="Quay lại danh sách" className="w-11 h-11 rounded-full hover:bg-warm-100 flex items-center justify-center text-ink-soft flex-shrink-0">
          <Icon name="arrow-left" size={22} weight="bold" />
        </button>
        {familyMode ? (
          <span className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center flex-shrink-0"><Icon name="users" size={22} /></span>
        ) : (
          <Avatar src={other?.avatar_url} name={other?.name} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-extrabold text-ink truncate">{title}</h1>
          {subtitle && <p className="text-xs text-ink-soft truncate">{subtitle}</p>}
        </div>
        {!familyMode && other && (
          <button onClick={() => navigate(`/family-group/members/${other.user_id}`)} className="text-xs font-bold text-primary px-3 py-2 rounded-xl hover:bg-primary-light flex-shrink-0">Hồ sơ</button>
        )}
      </header>

      <div ref={scrollerRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 relative" aria-live="polite">
        {loading ? (
          <PageLoader />
        ) : error ? (
          <p className="text-center text-sm font-semibold text-danger py-10">{error}</p>
        ) : (
          <div className="max-w-2xl mx-auto space-y-3">
            {hasOlder && (
              <div className="text-center">
                <button onClick={loadOlder} disabled={loadingOlder} className="text-sm font-bold text-primary px-4 py-2 rounded-full hover:bg-primary-light disabled:opacity-50">
                  {loadingOlder ? 'Đang tải…' : 'Xem tin cũ hơn'}
                </button>
              </div>
            )}
            {messages.length === 0 && (
              <div className="text-center py-14 space-y-2">
                <div className="mx-auto w-16 h-16 rounded-full bg-primary-light text-primary flex items-center justify-center"><Icon name="mail-heart" size={30} /></div>
                {isAloneFamilyMode ? (
                  <>
                    <p className="font-bold text-ink">Gia đình chưa có ai khác</p>
                    <p className="text-sm text-ink-soft">Mời người thân vào gia đình để cùng nhắn tin và chia sẻ lời chúc.</p>
                    <div className="mt-4">
                      <button onClick={() => navigate('/family-group')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary text-white text-sm font-bold hover:bg-primary-dark active:scale-95 transition-[background-color,transform]">
                        <Icon name="user-plus" size={16} /> Mời người thân
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-ink">{familyMode ? 'Chưa có lời nào gửi cả nhà' : `Chưa nhắn gì với ${other?.name ?? 'người này'}`}</p>
                    <p className="text-sm text-ink-soft">Gõ vài chữ bên dưới, hoặc bấm ✨ để chọn lời chúc có sẵn.</p>
                  </>
                )}
              </div>
            )}
            {messages.map((m, i) => {
              const showDay = i === 0 || dayLabel(messages[i - 1].created_at) !== dayLabel(m.created_at)
              return (
                <div key={m.id} className="space-y-3">
                  {showDay && <p className="text-center text-xs font-bold text-muted py-1">{dayLabel(m.created_at)}</p>}
                  <ChatBubble m={m} showSender={familyMode} onReact={react} onRetry={retry} onOpenPhoto={setLightbox} />
                </div>
              )
            })}
            <div ref={bottomRef} />
          </div>
        )}
        {newBelow && (
          <button
            onClick={() => { stickToBottom.current = true; bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); setNewBelow(false) }}
            className="sticky bottom-2 left-1/2 -translate-x-1/2 block mx-auto px-4 py-2 rounded-full bg-primary text-white text-sm font-bold shadow-lg"
          >
            Có tin mới ↓
          </button>
        )}
      </div>

      <div className="flex-shrink-0">
        <ChatComposer
          familyId={currentFamily.id}
          receiverId={familyMode ? undefined : userId}
          disabled={loading || !!error || isAloneFamilyMode}
          placeholder={isAloneFamilyMode ? 'Mời người thân để có thể nhắn tin…' : (familyMode ? 'Gửi một lời cho cả nhà…' : `Nhắn cho ${other?.name ?? 'người thân'}…`)}
          onSend={send}
          onHeart={() => send({ content: '❤️', photo_url: null, occasion: familyMode ? null : 'goal_achieved' })}
        />
      </div>

      {lightbox && createPortal(
        <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="Xem ảnh" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-w-full max-h-full object-contain" />
          <button aria-label="Đóng" className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center"><Icon name="x" size={22} /></button>
        </div>,
        document.body,
      )}
    </div>
  )
}

function roleLabelFor(role: string | null | undefined): string {
  return role === 'elder' ? 'Người thân lớn tuổi' : role === 'admin' ? 'Quản trị gia đình' : (roleLabel(role) || 'Thành viên')
}
