import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { greetingService, Greeting } from '../../services/greetingService'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { memoryService } from '../../services/memoryService'
import { healthService, TodayMedLog } from '../../services/healthService'
import { PageLoader } from '../../components/Spinner'
import { Avatar } from '../../components/Avatar'
import { LazyImage } from '../../components/LazyImage'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { REACTIONS } from '../../config/constants'
import { toast } from '../../store/useToastStore'

// Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Câu đọc-to cho sự kiện gần nhất — ngôn ngữ ấm áp, không ghi ngày tháng khô khan. */
function eventSentence(ev: CalendarEvent): string {
  const title = ev.title.charAt(0).toLowerCase() + ev.title.slice(1)
  if (ev.days_until === 0) return `Hôm nay là ${title} đấy!`
  if (ev.days_until === 1) return `Ngày mai là ${title} đấy!`
  return `Còn ${ev.days_until} ngày nữa là ${title}.`
}

export default function ElderHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const [greetings, setGreetings] = useState<Greeting[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [heroPhoto, setHeroPhoto] = useState<string | null>(null)
  const [medLogs, setMedLogs] = useState<TodayMedLog[]>([])
  const [loading, setLoading] = useState(true)
  const [justTakenId, setJustTakenId] = useState<string | null>(null)

  useEffect(() => {
    if (!currentFamily || !user) { setLoading(false); return }
    Promise.all([
      greetingService.getReceivedGreetings(1, 5).then(r => setGreetings(r.data.data.greetings)),
      calendarService.getUpcomingEvents(currentFamily.id, 7).then(r => setEvents(r.data.data.events)),
      memoryService.getMemories(currentFamily.id, 1, 1).then(r => setHeroPhoto(r.data.data.memories[0]?.cover_photo_url ?? null)),
      healthService.getMedicationsToday(user.id, today()).then(r => setMedLogs(r.data.data.logs)),
    ]).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, user])

  const handleReact = async (gid: string, reaction: 'heart' | 'smile' | 'thanks') => {
    try {
      await greetingService.react(gid, reaction)
      setGreetings(prev => prev.map(g => g.id === gid ? { ...g, reaction } : g))
    } catch { /* ignore */ }
  }

  const handleTaken = async (log: TodayMedLog) => {
    setJustTakenId(log.id)
    setMedLogs(prev => prev.map(l => l.id === log.id ? { ...l, status: 'taken' } : l))
    if (navigator.vibrate) navigator.vibrate(15)
    // Thẻ thuốc tự chuyển sang thuốc tiếp theo (hoặc "đã uống đủ") ngay khi bấm — quá nhanh, người
    // lớn tuổi dễ không kịp nhận ra đã bấm trúng. Thêm toast xác nhận rõ ràng làm kênh phản hồi thứ 2
    // (theo góp ý Gemini UI/UX), cùng với rung nhẹ đã có sẵn.
    toast.success(`Đã ghi nhận: uống ${log.medication_name} ✓`)
    try { await healthService.updateMedicationLog(log.id, 'taken') } catch { /* giữ trạng thái lạc quan, không rollback để tránh giật giao diện */ }
    setTimeout(() => setJustTakenId(null), 300)
  }

  if (loading) return <PageLoader />

  const latestGreeting = greetings[0] ?? null
  const nearestEvent = events[0] ?? null
  const nextMed = medLogs.find(l => l.status === 'pending') ?? null
  const allMedsTaken = medLogs.length > 0 && !nextMed

  return (
    <div className="max-w-3xl mx-auto px-5 py-8 space-y-8 animate-fade-in">
      {/* Lời chào */}
      <div className="text-center space-y-1.5">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-ink tracking-tight">
          Xin kính chào, <span className="text-gradient-primary">{user?.name ?? 'Ông bà'}</span> 👋
        </h1>
        <p className="text-lg font-bold text-muted">
          {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {currentFamily && <VoiceReminderCard familyId={currentFamily.id} elder />}

      {/* ── Nửa trên: ảnh gia đình hôm nay + lời chúc mới nhất ── */}
      <LazyImage
        src={heroPhoto}
        eager
        onClick={() => navigate(latestGreeting ? '/greetings' : '/memories')}
        wrapperClassName="rounded-3xl overflow-hidden shadow-card w-full aspect-[4/3] md:aspect-[16/9] cursor-pointer"
        imgClassName="object-cover"
        fallback={
          <div className="absolute inset-0 bg-gradient-to-br from-primary-dark via-primary to-primary-mid flex items-center justify-center text-7xl">
            🏡
          </div>
        }
      >
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 via-ink/30 to-transparent p-5 md:p-6 pt-14">
          {latestGreeting ? (
            <p className="text-white text-lg md:text-xl font-bold leading-snug">
              💌 Lời chúc mới từ {latestGreeting.sender.name}
            </p>
          ) : (
            <p className="text-white text-lg md:text-xl font-bold leading-snug">
              📸 Khoảnh khắc gia đình
            </p>
          )}
        </div>
      </LazyImage>

      {/* Nút bấm to — 1 chạm */}
      <div className="grid grid-cols-2 gap-6">
        {[
          { label: 'Xem ảnh kỷ niệm', icon: '📸', to: '/memories', color: 'from-primary-dark to-primary shadow-premium/20' },
          { label: 'Lời chúc yêu thương', icon: '💌', to: '/greetings', color: 'from-secondary-dark to-secondary shadow-gold/20' },
          { label: 'Lịch sự kiện', icon: '📅', to: '/calendar', color: 'from-info-dark to-info shadow-info/20' },
          { label: 'Theo dõi sức khỏe', icon: '💊', to: '/health', color: 'from-sage-dark to-sage shadow-sage/20' },
        ].map(b => (
          <button
            key={b.to}
            onClick={() => navigate(b.to)}
            className={`bg-gradient-to-tr ${b.color} text-white rounded-3xl p-6 md:p-8 flex flex-col items-center justify-center gap-4 shadow-lg hover:scale-[1.02] active:scale-95 transition-transform duration-200 cursor-pointer min-h-[140px] md:min-h-[180px] border border-white/10`}
          >
            <span className="text-5xl md:text-6xl filter drop-shadow-md">{b.icon}</span>
            <span className="text-lg md:text-xl font-bold tracking-tight text-center">{b.label}</span>
          </button>
        ))}
      </div>

      {/* ── Nửa dưới: nhắc thuốc + sự kiện gần nhất, ngôn ngữ đọc-to ── */}
      <div className="grid gap-5">
        {medLogs.length > 0 && (
          <div className="bg-surface rounded-4xl border border-border/80 p-6 md:p-7 shadow-card flex items-center gap-5">
            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center text-4xl flex-shrink-0 ${allMedsTaken ? 'bg-success-light' : 'bg-secondary-light'}`}>
              💊
            </div>
            <div className="flex-1 min-w-0">
              {allMedsTaken ? (
                <p className="text-xl font-bold text-ink leading-snug">Hôm nay đã uống đủ thuốc rồi 🎉</p>
              ) : nextMed ? (
                <>
                  <p className="text-xl font-bold text-ink leading-snug">{nextMed.medication_name}</p>
                  <p className="text-lg font-semibold text-muted mt-1">Nhắc uống lúc {nextMed.scheduled_time}{nextMed.dosage ? ` · ${nextMed.dosage}` : ''}</p>
                </>
              ) : null}
            </div>
            {nextMed && (
              <button
                onClick={() => handleTaken(nextMed)}
                className={`flex-shrink-0 w-16 h-16 rounded-full bg-success text-white flex items-center justify-center shadow-lg shadow-success/30 active:scale-95 transition-transform duration-150 ${justTakenId === nextMed.id ? 'scale-110' : ''}`}
                aria-label="Đã uống thuốc"
              >
                <span className="text-3xl">✓</span>
              </button>
            )}
          </div>
        )}

        {nearestEvent && (
          <div className="bg-surface rounded-4xl border border-border/80 p-6 md:p-7 shadow-card flex items-center gap-5">
            <div className="w-16 h-16 rounded-3xl bg-secondary-light flex items-center justify-center text-4xl flex-shrink-0">
              🗓️
            </div>
            <p className="text-xl font-bold text-ink leading-snug flex-1">{eventSentence(nearestEvent)}</p>
          </div>
        )}
      </div>

      {/* Sự kiện sắp tới (danh sách) */}
      {events.length > 1 && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <span>🗓️</span> Sự kiện sắp tới
          </h2>
          <div className="grid gap-4">
            {events.slice(1).map(ev => (
              <div
                key={ev.id}
                className="bg-surface rounded-3xl border border-border/80 p-5 md:p-6 flex items-center gap-5 shadow-card hover:border-primary/20 transition-colors"
              >
                <div className="w-14 h-14 rounded-2xl bg-secondary-light flex items-center justify-center text-3xl flex-shrink-0">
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

      {/* Lời chúc */}
      {greetings.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <span>✉️</span> Lời chúc từ con cháu
          </h2>
          <div className="grid gap-6">
            {greetings.map(g => (
              <div
                key={g.id}
                className="bg-surface rounded-4xl border border-border/80 p-6 md:p-8 shadow-card space-y-5"
              >
                <div className="flex items-center gap-4">
                  <Avatar src={g.sender.avatar_url} name={g.sender.name} size="md" className="ring-2 ring-primary/10" />
                  <div>
                    <p className="text-lg font-bold text-ink leading-none">{g.sender.name}</p>
                    <p className="text-sm font-semibold text-muted mt-1.5">{new Date(g.created_at).toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>

                {g.photo_url && (
                  <LazyImage
                    src={g.photo_url}
                    wrapperClassName="rounded-2xl border border-border/40 h-64 md:h-80"
                    imgClassName="object-cover"
                  />
                )}

                <p className="text-lg md:text-xl font-medium text-ink-soft leading-relaxed bg-warm-50/50 p-4 rounded-2xl border border-dashed border-border">
                  "{g.content}"
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  {(Object.entries(REACTIONS) as [keyof typeof REACTIONS, typeof REACTIONS[keyof typeof REACTIONS]][]).map(([key, r]) => (
                    <button
                      key={key}
                      onClick={() => handleReact(g.id, key)}
                      className={`flex items-center gap-2 px-5 py-3 rounded-full text-lg font-bold border-2 transition-[transform,border-color,background-color,color] active:scale-95 cursor-pointer min-h-[56px] ${
                        g.reaction === key
                          ? 'bg-primary-light border-primary text-primary'
                          : 'border-border bg-surface hover:bg-warm-50 text-ink-soft'
                      }`}
                    >
                      <span className="text-2xl">{r.icon}</span>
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
