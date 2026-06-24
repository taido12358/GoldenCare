import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { greetingService, Greeting } from '../../services/greetingService'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { PageLoader } from '../../components/Spinner'
import { Avatar } from '../../components/Avatar'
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
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
      {/* Header lớn — chế độ Ông bà */}
      <div className="text-center">
        <p className="text-2xl font-bold text-ink">Xin chào, {user?.name ?? 'ông bà'} 🌿</p>
        <p className="text-base text-muted mt-2">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Nút lớn — 1 chạm */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Xem kỷ niệm', icon: '📸', to: '/memories', color: 'bg-primary' },
          { label: 'Lời chúc', icon: '💌', to: '/greetings', color: 'bg-secondary' },
          { label: 'Lịch sự kiện', icon: '📅', to: '/calendar', color: 'bg-success' },
          { label: 'Sức khỏe', icon: '💊', to: '/health', color: 'bg-info' },
        ].map(b => (
          <button key={b.to} onClick={() => navigate(b.to)}
            className={`${b.color} text-white rounded-2xl p-5 flex flex-col items-center gap-3 shadow-md hover:opacity-90 transition-opacity min-h-[100px]`}>
            <span className="text-4xl">{b.icon}</span>
            <span className="text-base font-semibold">{b.label}</span>
          </button>
        ))}
      </div>

      {/* Sự kiện sắp tới */}
      {events.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-ink mb-4">Sắp tới</h2>
          <div className="flex flex-col gap-3">
            {events.map(ev => (
              <div key={ev.id} className="bg-surface rounded-2xl border border-border p-4 flex items-center gap-4 shadow-card">
                <div className="w-12 h-12 rounded-full bg-secondary-light flex items-center justify-center text-2xl">🗓️</div>
                <div>
                  <p className="text-base font-semibold text-ink">{ev.title}</p>
                  <p className="text-sm text-muted">{ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until} ngày`}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lời chúc */}
      {greetings.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-ink mb-4">Lời chúc từ gia đình</h2>
          <div className="flex flex-col gap-4">
            {greetings.map(g => (
              <div key={g.id} className="bg-surface rounded-2xl border border-border p-5 shadow-card">
                <div className="flex items-center gap-3 mb-3">
                  <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" />
                  <div>
                    <p className="font-semibold text-ink">{g.sender.name}</p>
                    <p className="text-sm text-muted">{new Date(g.created_at).toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>
                {g.photo_url && <img src={g.photo_url} alt="" className="w-full rounded-xl mb-3 object-cover max-h-48" />}
                <p className="text-base text-ink leading-relaxed">{g.content}</p>
                <div className="flex gap-3 mt-4">
                  {(Object.entries(REACTIONS) as [keyof typeof REACTIONS, typeof REACTIONS[keyof typeof REACTIONS]][]).map(([key, r]) => (
                    <button key={key} onClick={() => handleReact(g.id, key)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-colors ${g.reaction === key ? 'bg-primary-light border-primary text-primary' : 'border-border hover:bg-bg'}`}>
                      <span className="text-base">{r.icon}</span>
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
