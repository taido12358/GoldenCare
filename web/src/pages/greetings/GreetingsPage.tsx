import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { greetingService, Greeting } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Avatar } from '../../components/Avatar'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { REACTIONS } from '../../config/constants'

export default function GreetingsPage() {
  const navigate = useNavigate()
  const [greetings, setGreetings] = useState<Greeting[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    greetingService.getReceivedGreetings().then(r => setGreetings(r.data.data.greetings)).finally(() => setLoading(false))
  }, [])

  const handleReact = async (gid: string, reaction: 'heart' | 'smile' | 'thanks') => {
    try {
      await greetingService.react(gid, reaction)
      setGreetings(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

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

      {loading ? (
        <PageLoader />
      ) : greetings.length === 0 ? (
        <EmptyState
          icon="💌"
          title="Chưa có lời chúc nào"
          message="Hãy là người đầu tiên gửi những lời chúc ấm áp tới người thân."
          action={<Button onClick={() => navigate('/greetings/send')}>Gửi lời chúc đầu tiên</Button>}
        />
      ) : (
        <div className="grid gap-6">
          {greetings.map(g => (
            <div 
              key={g.id} 
              className={`bg-white rounded-3xl border p-6 md:p-8 shadow-card hover:border-primary/20 transition-all space-y-4 relative ${
                !g.read_at ? 'border-primary/30 bg-primary-light/10 ring-1 ring-primary/10' : 'border-border/70'
              }`}
            >
              <div className="flex items-center gap-4">
                <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" className="ring-2 ring-primary/10" />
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
                {(Object.entries(REACTIONS) as [keyof typeof REACTIONS, typeof REACTIONS[keyof typeof REACTIONS]][]).map(([key, r]) => (
                  <button 
                    key={key} 
                    onClick={() => handleReact(g.id, key)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all active:scale-95 cursor-pointer ${
                      g.reaction === key 
                        ? 'bg-primary-light border-primary text-primary' 
                        : 'border-border/80 bg-white hover:bg-slate-50 text-ink-soft'
                    }`}
                  >
                    <span className="text-sm">{r.icon}</span>
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
