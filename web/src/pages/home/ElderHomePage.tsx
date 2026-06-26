import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { greetingService, Greeting } from '../../services/greetingService'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { PageLoader } from '../../components/Spinner'
import { Avatar } from '../../components/Avatar'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { REACTIONS } from '../../config/constants'

export default function ElderHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [greetings, setGreetings] = useState<Greeting[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    Promise.all([
      greetingService.getReceivedGreetings(1, 5).then(r => setGreetings(r.data.data.greetings)),
      calendarService.getUpcomingEvents(currentFamily.id, 7).then(r => setEvents(r.data.data.events)),
    ]).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily])

  const handleReact = async (gid: string, reaction: 'heart' | 'smile' | 'thanks') => {
    try {
      await greetingService.react(gid, reaction)
      setGreetings(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

  if (loading) return <PageLoader />

  return (
    <div className="max-w-3xl mx-auto px-5 py-10 space-y-10 animate-fade-in">
      {/* Warm Big Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
          Xin kính chào, <span className="text-gradient-primary">{user?.name ?? 'Ông bà'}</span> 🌿
        </h1>
        <p className="text-lg font-bold text-muted mt-2">
          {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* Nhắc bằng giọng nói hôm nay */}
      {currentFamily && <VoiceReminderCard familyId={currentFamily.id} elder />}

      {/* Big Tactile Action Buttons - 1 Touch */}
      <div className="grid grid-cols-2 gap-6">
        {[
          { label: 'Xem ảnh kỷ niệm', icon: '📸', to: '/memories', color: 'from-teal-600 to-teal-500 shadow-premium/20' },
          { label: 'Lời chúc yêu thương', icon: '💌', to: '/greetings', color: 'from-amber-600 to-amber-500 shadow-gold/20' },
          { label: 'Lịch sự kiện', icon: '📅', to: '/calendar', color: 'from-sky-600 to-sky-500 shadow-info/20' },
          { label: 'Theo dõi sức khỏe', icon: '💊', to: '/health', color: 'from-emerald-600 to-emerald-500 shadow-success/20' },
        ].map(b => (
          <button 
            key={b.to} 
            onClick={() => navigate(b.to)}
            className={`bg-gradient-to-tr ${b.color} text-white rounded-3xl p-6 md:p-8 flex flex-col items-center justify-center gap-4 shadow-lg hover:scale-[1.02] active:scale-95 transition-all duration-200 cursor-pointer min-h-[140px] md:min-h-[180px] border border-white/10`}
          >
            <span className="text-5xl md:text-6xl filter drop-shadow-md">{b.icon}</span>
            <span className="text-lg md:text-xl font-bold tracking-tight text-center">{b.label}</span>
          </button>
        ))}
      </div>

      {/* Upcoming Events */}
      {events.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-black text-ink flex items-center gap-2">
            <span>🗓️</span> Sự kiện sắp tới
          </h2>
          <div className="grid gap-4">
            {events.map(ev => (
              <div 
                key={ev.id} 
                className="bg-white rounded-3xl border border-border/80 p-5 md:p-6 flex items-center gap-5 shadow-card hover:border-primary/20 transition-all"
              >
                <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center text-3xl flex-shrink-0">
                  🗓️
                </div>
                <div>
                  <p className="text-lg md:text-xl font-bold text-ink leading-snug">{ev.title}</p>
                  <p className="text-base font-semibold text-muted mt-1">
                    {ev.days_until === 0 ? '🎉 Hôm nay' : `Còn ${ev.days_until} ngày nữa`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Greetings */}
      {greetings.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-black text-ink flex items-center gap-2">
            <span>✉️</span> Lời chúc từ con cháu
          </h2>
          <div className="grid gap-6">
            {greetings.map(g => (
              <div 
                key={g.id} 
                className="bg-white rounded-3xl border border-border/80 p-6 md:p-8 shadow-card space-y-5"
              >
                <div className="flex items-center gap-4">
                  <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" className="ring-2 ring-primary/10" />
                  <div>
                    <p className="text-lg font-bold text-ink leading-none">{g.sender.name}</p>
                    <p className="text-sm font-semibold text-muted mt-1.5">{new Date(g.created_at).toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>
                
                {g.photo_url && (
                  <div className="overflow-hidden rounded-2xl border border-border/40">
                    <img src={g.photo_url} alt="" className="w-full object-cover max-h-64 md:max-h-80 hover:scale-102 transition-transform duration-300" />
                  </div>
                )}
                
                <p className="text-lg md:text-xl font-medium text-ink-soft leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-dashed border-border">
                  "{g.content}"
                </p>
                
                <div className="flex flex-wrap gap-3 pt-2">
                  {(Object.entries(REACTIONS) as [keyof typeof REACTIONS, typeof REACTIONS[keyof typeof REACTIONS]][]).map(([key, r]) => (
                    <button 
                      key={key} 
                      onClick={() => handleReact(g.id, key)}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-base font-bold border-2 transition-all active:scale-95 cursor-pointer ${
                        g.reaction === key 
                          ? 'bg-primary-light border-primary text-primary' 
                          : 'border-border bg-white hover:bg-slate-50 text-ink-soft'
                      }`}
                    >
                      <span className="text-xl">{r.icon}</span>
                      <span>{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
