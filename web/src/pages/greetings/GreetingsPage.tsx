import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, Greeting, MutualGreeting, SentGreeting, ReactionType } from '../../services/greetingService'
import { familyService } from '../../services/familyService'
import type { FamilyMember } from '../../services/familyService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { LazyImage } from '../../components/LazyImage'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Icon, IconName } from '../../components/Icon'
import { REACTIONS, roleLabel } from '../../config/constants'
import type { UserRole } from '../../services/authService'

type Tab = 'conversations' | 'received' | 'sent'

type Receiver = SentGreeting['receiver']
interface GroupRecipient extends Receiver {
  greetingId: string
  reaction: ReactionType | null
  read_at: string | null
  family_name?: string | null
}
interface SentGroup {
  key: string
  content: string
  occasion: string | null
  photo_url: string | null
  created_at: string
  recipients: GroupRecipient[]
}

interface MemberConversation {
  member: FamilyMember
  lastDate: string | null
  lastDirection: 'sent' | 'received' | null
  lastContent: string | null
  unreadCount: number
}

function groupSent(sent: SentGreeting[]): SentGroup[] {
  const map = new Map<string, SentGroup>()
  for (const g of sent) {
    const key = [g.content, g.occasion ?? '', g.photo_url ?? '', (g.created_at ?? '').slice(0, 16)].join('|')
    let grp = map.get(key)
    if (!grp) {
      grp = { key, content: g.content, occasion: g.occasion, photo_url: g.photo_url, created_at: g.created_at, recipients: [] }
      map.set(key, grp)
    }
    grp.recipients.push({ ...g.receiver, greetingId: g.id, reaction: g.reaction, read_at: g.read_at, family_name: g.family_name })
  }
  return Array.from(map.values()).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function dayLabel(iso: string) {
  const d = new Date(iso)
  const today = new Date(); const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hôm nay'
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function GreetingsPage() {
  const navigate = useNavigate()
  const { user: me } = useAuthStore()
  const { currentFamily, members, setMembers } = useFamilyStore()
  const setGlobalGreetingUnread = useGreetingUnreadStore(s => s.setCount)

  const [tab, setTab] = useState<Tab>('conversations')
  const [received, setReceived] = useState<Greeting[]>([])
  const [sent, setSent] = useState<SentGreeting[]>([])
  const [loading, setLoading] = useState(true)
  const [membersLoading, setMembersLoading] = useState(members.length === 0)

  const [openConv, setOpenConv] = useState<string | null>(null)
  const [mutualCache, setMutualCache] = useState<Record<string, MutualGreeting[]>>({})
  const [loadingConv, setLoadingConv] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      greetingService.getReceivedGreetings().then(r => {
        setReceived(r.data.data.greetings)
      }).catch(() => {}),
      greetingService.getSentGreetings().then(r => setSent(r.data.data.greetings)).catch(() => {}),
    ]).finally(() => setLoading(false))
    // Đánh dấu tất cả đã đọc (server + badge local)
    greetingService.markAllRead().catch(() => {})
    setGlobalGreetingUnread(0)
  }, [setGlobalGreetingUnread])

  useEffect(() => {
    if (!currentFamily) { setMembersLoading(false); return }
    if (members.length > 0) { setMembersLoading(false); return }
    familyService.getMembers(currentFamily.id)
      .then(r => setMembers(r.data.data.members))
      .catch(() => {})
      .finally(() => setMembersLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFamily])

  const handleReact = async (gid: string, reaction: ReactionType) => {
    try {
      await greetingService.react(gid, reaction)
      setReceived(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

  const sentGroups = useMemo(() => groupSent(sent), [sent])
  const elderHearts = sent.filter(g => g.receiver.role === 'elder' && g.reaction === 'heart').length

  const conversations = useMemo<MemberConversation[]>(() => {
    if (!me) return []
    const others = members.filter(m => m.user_id !== me.id)
    return others.map(member => {
      const recFromMember = received.filter(g => g.sender.id === member.user_id)
      const sentToMember = sent.filter(g => g.receiver.id === member.user_id)
      const lastRec = recFromMember[0] ?? null
      const lastSent = sentToMember[0] ?? null
      let lastDate: string | null = null
      let lastDirection: 'sent' | 'received' | null = null
      let lastContent: string | null = null
      const unreadCount = recFromMember.filter(g => !g.read_at).length
      if (lastRec && (!lastSent || lastRec.created_at >= lastSent.created_at)) {
        lastDate = lastRec.created_at; lastDirection = 'received'; lastContent = lastRec.content
      } else if (lastSent) {
        lastDate = lastSent.created_at; lastDirection = 'sent'; lastContent = lastSent.content
      }
      return { member, lastDate, lastDirection, lastContent, unreadCount }
    }).sort((a, b) => {
      if (!a.lastDate && !b.lastDate) return 0
      if (!a.lastDate) return 1
      if (!b.lastDate) return -1
      return b.lastDate.localeCompare(a.lastDate)
    })
  }, [members, received, sent, me])

  const totalConvUnread = conversations.reduce((s, c) => s + c.unreadCount, 0)

  const toggleConv = async (userId: string) => {
    if (openConv === userId) { setOpenConv(null); return }
    setOpenConv(userId)
    if (mutualCache[userId] !== undefined || !currentFamily) return
    setLoadingConv(userId)
    try {
      const r = await greetingService.getMutualGreetings(currentFamily.id, userId, 30)
      setMutualCache(prev => ({ ...prev, [userId]: r.data.data.greetings }))
    } catch {
      setMutualCache(prev => ({ ...prev, [userId]: [] }))
    } finally {
      setLoadingConv(null)
    }
  }

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="rose"
        icon={<Icon name="mail-heart" size={22} />}
        eyebrow="Trao gửi yêu thương"
        title="Hộp thư lời chúc"
        subtitle="Nơi lưu giữ tình cảm, sự kính trọng và yêu thương của các thành viên"
        actions={
          <Button size="md" onClick={() => navigate('/greetings/send')} className="!bg-white !text-rose-800 hover:!bg-white hover:!brightness-100">
            <Icon name="mail-heart" size={16} /> Gửi lời chúc mới
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex bg-warm-100 rounded-2xl p-1 w-full sm:w-auto sm:inline-flex">
        {([
          ['conversations', 'users', 'Hội thoại', totalConvUnread > 0 ? totalConvUnread : 0],
          ['received', 'mail-heart', 'Đã nhận', received.length],
          ['sent', 'paper-plane', 'Đã gửi', sentGroups.length],
        ] as [Tab, IconName, string, number][]).map(([t, icon, label, badge]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] inline-flex items-center justify-center gap-1.5 ${tab === t ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            <Icon name={icon} size={14} />
            {label}
            {t === 'conversations' && badge > 0
              ? <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-black leading-none">{badge}</span>
              : badge > 0
                ? <span className="opacity-60">({badge})</span>
                : null
            }
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : tab === 'conversations' ? (
        membersLoading ? (
          <PageLoader />
        ) : conversations.length === 0 ? (
          <EmptyState
            icon="💌"
            title="Gia đình chưa có thành viên khác"
            message="Mời người thân tham gia để bắt đầu trao đổi lời chúc."
            action={<Button onClick={() => navigate('/family-group')}>Quản lý gia đình</Button>}
          />
        ) : (
          <div className="space-y-2.5">
            {conversations.map(conv => (
              <ConversationItem
                key={conv.member.user_id}
                conv={conv}
                isOpen={openConv === conv.member.user_id}
                onToggle={() => toggleConv(conv.member.user_id)}
                greetings={mutualCache[conv.member.user_id] ?? null}
                loadingThread={loadingConv === conv.member.user_id}
                myId={me?.id ?? ''}
                onSend={(uid) => navigate(`/greetings/send?to=${uid}`)}
              />
            ))}
          </div>
        )
      ) : tab === 'received' ? (
        received.length === 0 ? (
          <EmptyState
            icon="💌"
            title="Chưa nhận lời chúc nào"
            message="Khi người thân gửi lời chúc, chúng sẽ xuất hiện ở đây."
            action={<Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc đầu tiên</Button>}
          />
        ) : (
          <div className="grid gap-6 stagger-list">
            {received.map(g => <ReceivedCard key={g.id} g={g} onReact={handleReact} />)}
          </div>
        )
      ) : sentGroups.length === 0 ? (
        <EmptyState
          icon="📤"
          title="Bạn chưa gửi lời chúc nào"
          message="Gửi một lời chúc ấm áp tới cha mẹ, anh chị em hay người thân của bạn."
          action={<Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc ngay</Button>}
        />
      ) : (
        <div className="space-y-6">
          {/* Tổng quan */}
          <div className="grid grid-cols-3 gap-3">
            <SummaryTile icon="paper-plane" label="Lời chúc" value={sentGroups.length} valueClass="text-ink" />
            <SummaryTile icon="users" label="Lượt người nhận" value={sent.length} valueClass="text-primary" />
            <SummaryTile icon="heart" label="Người thân thả tim" value={elderHearts} valueClass="text-rose-500" />
          </div>

          <div className="grid gap-6 stagger-list">
            {sentGroups.map(grp => <SentGroupCard key={grp.key} group={grp} />)}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Conversation item: header + expandable thread ── */
function ConversationItem({
  conv, isOpen, onToggle, greetings, loadingThread, myId, onSend,
}: {
  conv: MemberConversation
  isOpen: boolean
  onToggle: () => void
  greetings: MutualGreeting[] | null
  loadingThread: boolean
  myId: string
  onSend: (uid: string) => void
}) {
  const threadRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen && threadRef.current) {
      // Scroll the thread to bottom after greetings load
      const el = threadRef.current
      setTimeout(() => { el.scrollTop = el.scrollHeight }, 80)
    }
  }, [isOpen, greetings])

  return (
    <div className={`bg-surface rounded-3xl border overflow-hidden shadow-card transition-[border-color] ${
      conv.unreadCount > 0 ? 'border-primary/30' : 'border-border/70'
    }`}>
      {/* Header row — click to expand */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-warm-50/50 active:bg-warm-100/70 transition-colors"
      >
        <div className="relative flex-shrink-0">
          <Avatar src={conv.member.avatar_url} name={conv.member.name} size="md" ring />
          {conv.unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-black flex items-center justify-center leading-none">
              {conv.unreadCount}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-extrabold text-ink">{conv.member.name}</p>
            <FamilyRoleBadge role={conv.member.role} />
          </div>
          <p className={`text-xs mt-0.5 truncate ${conv.unreadCount > 0 ? 'font-bold text-ink' : 'text-muted'}`}>
            {conv.lastContent ? (
              <>
                {conv.lastDirection === 'sent' ? (
                  <span className="text-muted">Bạn: </span>
                ) : null}
                {conv.lastContent}
              </>
            ) : (
              <span className="italic">Chưa có lời chúc nào</span>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          {conv.lastDate && (
            <span className="text-[10px] text-muted whitespace-nowrap">
              {new Date(conv.lastDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
            </span>
          )}
          <Icon name="caret-down" size={14} className={`text-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Expandable conversation thread */}
      {isOpen && (
        <div className="border-t border-warm-100">
          {loadingThread ? (
            <div className="py-8 flex justify-center">
              <span className="text-muted text-sm animate-pulse">Đang tải hội thoại...</span>
            </div>
          ) : !greetings || greetings.length === 0 ? (
            <div className="py-6 px-5 text-center space-y-3">
              <p className="text-ink-soft text-sm">Chưa có lời chúc nào với <strong>{conv.member.name}</strong></p>
              <Button size="sm" onClick={() => onSend(conv.member.user_id)}>
                <Icon name="mail-heart" size={14} /> Gửi lời chúc đầu tiên
              </Button>
            </div>
          ) : (
            <div>
              <div
                ref={threadRef}
                className="max-h-[420px] overflow-y-auto px-4 py-4 space-y-1 scroll-smooth"
              >
                <GreetingThread greetings={greetings} myId={myId} otherName={conv.member.name} />
              </div>
              <div className="px-4 pb-4 pt-2 flex justify-end border-t border-warm-50">
                <button
                  onClick={() => onSend(conv.member.user_id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-primary text-white text-sm font-bold hover:bg-primary-dark active:scale-95 transition-[transform,background-color]"
                >
                  <Icon name="mail-heart" size={15} /> Gửi lời chúc mới
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Chat-style thread ── */
function GreetingThread({ greetings, myId, otherName }: { greetings: MutualGreeting[]; myId: string; otherName: string }) {
  // Oldest first for chat display
  const sorted = [...greetings].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const elements: React.ReactNode[] = []
  let lastDay = ''

  for (const g of sorted) {
    const day = g.created_at.slice(0, 10)
    if (day !== lastDay) {
      elements.push(
        <div key={`sep-${day}`} className="flex items-center gap-2 my-3">
          <div className="flex-1 h-px bg-warm-200" />
          <span className="text-[10px] font-bold text-muted px-2">{dayLabel(g.created_at)}</span>
          <div className="flex-1 h-px bg-warm-200" />
        </div>
      )
      lastDay = day
    }

    const isSent = g.sender_id === myId
    elements.push(
      <div key={g.id} className={`flex gap-2.5 mb-2 ${isSent ? 'flex-row-reverse' : 'flex-row'} items-end`}>
        {!isSent && (
          <Avatar src={g.sender.avatar_url} name={otherName} size="xs" className="flex-shrink-0 mb-1" />
        )}
        <div className={`max-w-[78%] flex flex-col gap-1 ${isSent ? 'items-end' : 'items-start'}`}>
          {g.occasion && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSent ? 'bg-primary/10 text-primary' : 'bg-secondary-light text-secondary-dark'}`}>
              🎉 {g.occasion}
            </span>
          )}
          {g.photo_url && (
            <LazyImage
              src={g.photo_url}
              wrapperClassName="rounded-2xl border border-border/30 h-40 w-full max-w-[200px]"
              imgClassName="object-cover"
            />
          )}
          <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
            isSent
              ? 'bg-primary text-white rounded-br-sm'
              : 'bg-warm-100 text-ink rounded-bl-sm'
          }`}>
            {g.content}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted">
              {new Date(g.created_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
            </span>
            {g.reaction && (
              <span className="text-sm leading-none" title={g.reaction}>
                {REACTIONS[g.reaction]?.icon}
              </span>
            )}
            {isSent && g.read_at && !g.reaction && (
              <Icon name="eye" size={10} className="text-muted" />
            )}
          </div>
        </div>
      </div>
    )
  }

  return <>{elements}</>
}

/* ── Badge cho role gia đình (admin/member/elder) ── */
function FamilyRoleBadge({ role }: { role: string }) {
  const style =
    role === 'elder' ? 'bg-secondary-light text-secondary-dark border-secondary/20'
    : 'bg-primary-light text-primary border-primary/10'
  const label =
    role === 'elder' ? 'Người thân lớn tuổi'
    : role === 'admin' ? 'Quản trị'
    : 'Thành viên'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold flex-shrink-0 ${style}`}>
      {label}
    </span>
  )
}

/* ── Card: lời chúc ĐÃ NHẬN (có nút phản hồi) ── */
function ReceivedCard({ g, onReact }: { g: Greeting; onReact: (gid: string, r: ReactionType) => void }) {
  return (
    <div className={`bg-surface rounded-3xl border p-6 md:p-8 shadow-card hover:border-primary/20 transition-colors space-y-4 relative ${
      !g.read_at ? 'border-primary/30 bg-primary-light/10 ring-1 ring-primary/10' : 'border-border/70'
    }`}>
      <div className="flex items-center gap-4">
        <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" ring className="ring-2 ring-primary/10" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-extrabold text-ink leading-tight">{g.sender.name}</p>
            {g.family_name && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-warm-100 text-muted border border-border/60 text-[11px] font-bold flex-shrink-0">{g.family_name}</span>
            )}
          </div>
          <p className="text-xs font-bold text-muted mt-1">{fmtDate(g.created_at)}</p>
        </div>
        {!g.read_at && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary text-white text-[10px] font-extrabold uppercase tracking-wider">
            Mới
          </span>
        )}
      </div>

      {g.occasion && (
        <span className="inline-flex items-center gap-1 px-3 py-1 bg-secondary-light text-secondary-dark text-xs font-bold rounded-lg border border-secondary/30">
          <Icon name="confetti" size={14} /> Dịp: {g.occasion}
        </span>
      )}

      {g.photo_url && (
        <LazyImage
          src={g.photo_url}
          wrapperClassName="rounded-2xl border border-border/40 h-64 md:h-80"
          imgClassName="object-cover hover:scale-101 transition-transform duration-300"
        />
      )}

      <p className="text-base md:text-lg text-ink-soft leading-relaxed bg-warm-50/50 p-4 rounded-2xl border border-dashed border-border/60">
        "{g.content}"
      </p>

      <div className="flex flex-wrap gap-2.5 pt-2 border-t border-warm-100">
        {(Object.keys(REACTIONS) as ReactionType[]).map(key => (
          <button
            key={key}
            onClick={() => onReact(g.id, key)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-[transform,border-color,background-color,color] active:scale-95 cursor-pointer ${
              g.reaction === key
                ? 'bg-primary-light border-primary text-primary'
                : 'border-border/80 bg-surface hover:bg-warm-50 text-ink-soft'
            }`}
          >
            <span className="text-sm">{REACTIONS[key].icon}</span>
            <span>{REACTIONS[key].label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ── Card: 1 lần gửi (gộp nhiều người nhận) ── */
function SentGroupCard({ group }: { group: SentGroup }) {
  const reactedCount = group.recipients.filter(r => r.reaction).length
  return (
    <div className="bg-surface rounded-3xl border border-border/70 p-6 md:p-8 shadow-card space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {group.occasion ? (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-secondary-light text-secondary-dark text-xs font-bold rounded-lg border border-secondary/30">
            <Icon name="confetti" size={14} /> Dịp: {group.occasion}
          </span>
        ) : <span />}
        <span className="text-xs font-bold text-muted">{fmtDate(group.created_at)}</span>
      </div>

      {group.photo_url && (
        <LazyImage
          src={group.photo_url}
          wrapperClassName="rounded-2xl border border-border/40 h-64 md:h-80"
          imgClassName="object-cover"
        />
      )}

      <p className="text-base md:text-lg text-ink-soft leading-relaxed bg-warm-50/50 p-4 rounded-2xl border border-dashed border-border/60">
        "{group.content}"
      </p>

      <div className="pt-3 border-t border-warm-100 space-y-2.5">
        <p className="eyebrow inline-flex items-center gap-1.5">
          <Icon name="envelope" size={14} /> Đã gửi tới {group.recipients.length} người · {reactedCount} đã phản hồi
        </p>
        <div className="grid gap-2">
          {group.recipients.map(r => <RecipientRow key={r.greetingId} r={r} />)}
        </div>
      </div>
    </div>
  )
}

function RecipientRow({ r }: { r: GroupRecipient }) {
  const isElderHeart = r.role === 'elder' && r.reaction === 'heart'
  return (
    <div className={`flex items-center gap-3 p-2.5 rounded-xl border ${isElderHeart ? 'bg-rose-50 border-rose-200' : 'border-border/50 bg-warm-50/40'}`}>
      <Avatar src={r.avatar_url} name={r.name} size="sm" ring />
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <p className="font-bold text-ink text-sm truncate">{r.name}</p>
        <RoleBadge role={r.role} />
        {r.family_name && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-warm-100 text-muted border border-border/60 text-[11px] font-bold flex-shrink-0">{r.family_name}</span>
        )}
      </div>
      <StatusPill reaction={r.reaction} readAt={r.read_at} isElderHeart={isElderHeart} />
    </div>
  )
}

function StatusPill({ reaction, readAt, isElderHeart }: { reaction: ReactionType | null; readAt: string | null; isElderHeart: boolean }) {
  const base = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold flex-shrink-0'
  if (reaction) {
    if (isElderHeart) return <span className={`${base} bg-rose-100 text-rose-600 border border-rose-200`}><Icon name="heart" size={12} /> Đã thả tim</span>
    const r = REACTIONS[reaction]
    return <span className={`${base} bg-success-light text-success border border-success/20`}>{r.icon} {r.label}</span>
  }
  if (readAt) return <span className={`${base} bg-secondary-light text-secondary-dark border border-secondary/20`}><Icon name="eye" size={12} /> Đã xem</span>
  return <span className={`${base} bg-warm-100 text-muted border border-border/60`}><Icon name="clock" size={12} /> Chưa xem</span>
}

const ROLE_BADGE_STYLE: Record<UserRole, string> = {
  elder: 'bg-secondary-light text-secondary-dark border-secondary/20',
  parent: 'bg-warm-50 text-ink-soft border-border',
  grandchild: 'bg-primary-light text-primary border-primary/10',
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold flex-shrink-0 ${ROLE_BADGE_STYLE[role] ?? ROLE_BADGE_STYLE.grandchild}`}>
      {roleLabel(role) || 'Con cháu'}
    </span>
  )
}

function SummaryTile({ icon, label, value, valueClass }: { icon: IconName; label: string; value: number; valueClass: string }) {
  return (
    <div className="bg-surface rounded-2xl border border-border/60 shadow-card p-3 text-center">
      <p className={`text-2xl font-black ${valueClass} leading-none`}>{value}</p>
      <p className="text-[11px] font-bold text-muted mt-1.5 uppercase tracking-wide inline-flex items-center justify-center gap-1"><Icon name={icon} size={12} /> {label}</p>
    </div>
  )
}
