import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, Greeting, SentGreeting, ReactionType } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { LazyImage } from '../../components/LazyImage'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Icon, IconName } from '../../components/Icon'
import { REACTIONS, roleLabel } from '../../config/constants'
import type { UserRole } from '../../services/authService'

type Tab = 'received' | 'sent'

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

// Gom các lời chúc cùng một lần gửi (cùng nội dung/dịp/ảnh, cùng phút) thành 1 nhóm → tránh trùng lặp thẻ.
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

export default function GreetingsPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('received')
  const [received, setReceived] = useState<Greeting[]>([])
  const [sent, setSent] = useState<SentGreeting[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      greetingService.getReceivedGreetings().then(r => setReceived(r.data.data.greetings)).catch(() => {}),
      greetingService.getSentGreetings().then(r => setSent(r.data.data.greetings)).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [])

  const handleReact = async (gid: string, reaction: ReactionType) => {
    try {
      await greetingService.react(gid, reaction)
      setReceived(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

  const sentGroups = useMemo(() => groupSent(sent), [sent])
  const elderHearts = sent.filter(g => g.receiver.role === 'elder' && g.reaction === 'heart').length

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
        {([['received', 'mail-heart', 'Đã nhận', received.length], ['sent', 'paper-plane', 'Đã gửi', sentGroups.length]] as [Tab, IconName, string, number][]).map(([t, icon, label, count]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-sm font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] inline-flex items-center justify-center gap-1.5 ${tab === t ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            <Icon name={icon} size={14} /> {label} <span className="opacity-60">({count})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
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
          message="Gửi một lời chúc ấm áp tới ông bà, cha mẹ hay người thân của bạn."
          action={<Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc ngay</Button>}
        />
      ) : (
        <div className="space-y-6">
          {/* Tổng quan */}
          <div className="grid grid-cols-3 gap-3">
            <SummaryTile icon="paper-plane" label="Lời chúc" value={sentGroups.length} valueClass="text-ink" />
            <SummaryTile icon="users" label="Lượt người nhận" value={sent.length} valueClass="text-primary" />
            <SummaryTile icon="heart" label="Ông Bà thả tim" value={elderHearts} valueClass="text-rose-500" />
          </div>

          <div className="grid gap-6 stagger-list">
            {sentGroups.map(grp => <SentGroupCard key={grp.key} group={grp} />)}
          </div>
        </div>
      )}
    </div>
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
            {/* Nhánh khác cùng dòng họ — hiếm ở bản hiện tại (gửi vẫn giới hạn cùng nhánh, ADR-0013),
                nhưng gắn sẵn để hiển thị nhất quán khi TASK-021 (family switcher) cho phép đa nhánh. */}
            {g.family_name && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-warm-100 text-muted border border-border/60 text-[11px] font-bold flex-shrink-0">{g.family_name}</span>
            )}
          </div>
          {/* Bỏ giây — toLocaleString('vi-VN') mặc định in cả giây, rối mắt và không cần thiết
              (cùng fix đã áp dụng ở NotificationsPage.tsx theo góp ý Gemini UI/UX). */}
          <p className="text-xs font-bold text-muted mt-1">
            {new Date(g.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </p>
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

/* ── Card: 1 lần gửi (gộp nhiều người nhận, không trùng lặp nội dung) ── */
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
        <span className="text-xs font-bold text-muted">
          {new Date(group.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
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
