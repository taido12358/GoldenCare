import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, Greeting, SentGreeting, ReactionType } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { REACTIONS } from '../../config/constants'

type Tab = 'received' | 'sent'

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

  const reactedCount = sent.filter(g => g.reaction).length
  const elderHearts = sent.filter(g => g.receiver.role === 'elder' && g.reaction === 'heart').length

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="rose"
        icon="💌"
        eyebrow="Trao gửi yêu thương"
        title="Hộp thư lời chúc"
        subtitle="Nơi lưu giữ tình cảm, sự kính trọng và yêu thương của các thành viên"
        actions={
          <Button size="md" onClick={() => navigate('/greetings/send')} className="!bg-white !text-rose-600 hover:!bg-white hover:!brightness-100">
            <span>💌</span> Gửi lời chúc mới
          </Button>
        }
      />

      {/* Tabs */}
      <div className="flex bg-slate-100 rounded-2xl p-1 w-full sm:w-auto sm:inline-flex">
        {([['received', '💌 Đã nhận', received.length], ['sent', '📤 Đã gửi', sent.length]] as [Tab, string, number][]).map(([t, label, count]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${tab === t ? 'bg-white text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
          >
            {label} <span className="opacity-60">({count})</span>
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
          <div className="grid gap-6">
            {received.map(g => <ReceivedCard key={g.id} g={g} onReact={handleReact} />)}
          </div>
        )
      ) : sent.length === 0 ? (
        <EmptyState
          icon="📤"
          title="Bạn chưa gửi lời chúc nào"
          message="Gửi một lời chúc ấm áp tới ông bà, cha mẹ hay người thân của bạn."
          action={<Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc ngay</Button>}
        />
      ) : (
        <div className="space-y-6">
          {/* Tổng quan phản hồi */}
          <div className="grid grid-cols-3 gap-3">
            <SummaryTile icon="📤" label="Đã gửi" value={sent.length} valueClass="text-ink" />
            <SummaryTile icon="💬" label="Đã phản hồi" value={reactedCount} valueClass="text-success" />
            <SummaryTile icon="❤️" label="Ông Bà thả tim" value={elderHearts} valueClass="text-rose-500" />
          </div>

          <div className="grid gap-6">
            {sent.map(g => <SentCard key={g.id} g={g} />)}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Card: lời chúc ĐÃ NHẬN (có nút phản hồi) ── */
function ReceivedCard({ g, onReact }: { g: Greeting; onReact: (gid: string, r: ReactionType) => void }) {
  return (
    <div className={`bg-white rounded-3xl border p-6 md:p-8 shadow-card hover:border-primary/20 transition-all space-y-4 relative ${
      !g.read_at ? 'border-primary/30 bg-primary-light/10 ring-1 ring-primary/10' : 'border-border/70'
    }`}>
      <div className="flex items-center gap-4">
        <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" ring className="ring-2 ring-primary/10" />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-ink leading-tight">{g.sender.name}</p>
          <p className="text-xs font-bold text-muted mt-1">{new Date(g.created_at).toLocaleString('vi-VN')}</p>
        </div>
        {!g.read_at && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary text-white text-[10px] font-extrabold uppercase tracking-wider">
            Mới
          </span>
        )}
      </div>

      {g.occasion && (
        <span className="inline-block px-3 py-1 bg-amber-50 text-amber-800 text-xs font-bold rounded-lg border border-amber-100/60">
          🎉 Dịp: {g.occasion}
        </span>
      )}

      {g.photo_url && (
        <div className="overflow-hidden rounded-2xl border border-border/40">
          <img src={g.photo_url} alt="" className="w-full object-cover max-h-64 md:max-h-80 hover:scale-101 transition-transform duration-300" />
        </div>
      )}

      <p className="text-base md:text-lg text-ink-soft leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-dashed border-border/60">
        "{g.content}"
      </p>

      <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-50">
        {(Object.keys(REACTIONS) as ReactionType[]).map(key => (
          <button
            key={key}
            onClick={() => onReact(g.id, key)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all active:scale-95 cursor-pointer ${
              g.reaction === key
                ? 'bg-primary-light border-primary text-primary'
                : 'border-border/80 bg-white hover:bg-slate-50 text-ink-soft'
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

/* ── Card: lời chúc ĐÃ GỬI (xem trạng thái phản hồi của người nhận) ── */
function SentCard({ g }: { g: SentGreeting }) {
  const isElder = g.receiver.role === 'elder'
  return (
    <div className="bg-white rounded-3xl border border-border/70 p-6 md:p-8 shadow-card hover:border-primary/20 transition-all space-y-4">
      <div className="flex items-center gap-4">
        <Avatar src={g.receiver.avatar_url} name={g.receiver.name} size="md" ring className="ring-2 ring-rose-100" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-muted">Gửi tới</span>
            <p className="font-extrabold text-ink leading-tight">{g.receiver.name}</p>
            <RoleBadge role={g.receiver.role} />
          </div>
          <p className="text-xs font-bold text-muted mt-1">{new Date(g.created_at).toLocaleString('vi-VN')}</p>
        </div>
      </div>

      {g.occasion && (
        <span className="inline-block px-3 py-1 bg-amber-50 text-amber-800 text-xs font-bold rounded-lg border border-amber-100/60">
          🎉 Dịp: {g.occasion}
        </span>
      )}

      {g.photo_url && (
        <div className="overflow-hidden rounded-2xl border border-border/40">
          <img src={g.photo_url} alt="" className="w-full object-cover max-h-64 md:max-h-80" />
        </div>
      )}

      <p className="text-base md:text-lg text-ink-soft leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-dashed border-border/60">
        "{g.content}"
      </p>

      {/* Trạng thái phản hồi của người nhận */}
      <div className="pt-2 border-t border-slate-50">
        <ReactionStatus reaction={g.reaction} readAt={g.read_at} isElder={isElder} receiverName={g.receiver.name} />
      </div>
    </div>
  )
}

function RoleBadge({ role }: { role: 'grandchild' | 'elder' }) {
  return role === 'elder' ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-100 text-[11px] font-bold">👵 Ông bà</span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-light text-primary border border-primary/10 text-[11px] font-bold">🧑 Con cháu</span>
  )
}

function ReactionStatus({ reaction, readAt, isElder, receiverName }: {
  reaction: ReactionType | null; readAt: string | null; isElder: boolean; receiverName: string
}) {
  if (reaction) {
    // Nổi bật khi Ông Bà thả tim
    if (isElder && reaction === 'heart') {
      return (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200">
          <span className="text-3xl animate-pulse-subtle">❤️</span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-rose-600">Ông Bà đã thả tim!</p>
            <p className="text-xs font-semibold text-rose-400 truncate">{receiverName} rất trân trọng lời chúc của bạn</p>
          </div>
        </div>
      )
    }
    const r = REACTIONS[reaction]
    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-success-light border border-success/20 text-success">
        <span className="text-base">{r.icon}</span>
        <span className="text-sm font-bold">{receiverName} đã phản hồi: {r.label}</span>
      </div>
    )
  }
  if (readAt) {
    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-100 text-amber-700 text-sm font-bold">
        👀 Đã xem · đang chờ phản hồi
      </div>
    )
  }
  return (
    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-100 border border-border/60 text-muted text-sm font-bold">
      🕓 Chưa xem
    </div>
  )
}

function SummaryTile({ icon, label, value, valueClass }: { icon: string; label: string; value: number; valueClass: string }) {
  return (
    <div className="bg-white rounded-2xl border border-border/60 shadow-card p-3 text-center">
      <p className={`text-2xl font-black ${valueClass} leading-none`}>{value}</p>
      <p className="text-[11px] font-bold text-muted mt-1.5 uppercase tracking-wide">{icon} {label}</p>
    </div>
  )
}
