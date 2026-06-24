import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { Badge } from '../../components/Badge'
import { Select } from '../../components/Input'
import { PageLoader } from '../../components/Spinner'
import { EVENT_TYPES, LIMITS } from '../../config/constants'

export default function UpcomingEventsPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(String(LIMITS.calendarUpcomingDays))

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    setLoading(true)
    calendarService.getUpcomingEvents(currentFamily.id, parseInt(days)).then(r => setEvents(r.data.data.events)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, days])

  return (
    <div className="page-container">
      <button onClick={() => navigate('/calendar')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Sự kiện sắp tới</h1>
        <Select value={days} onChange={e => setDays(e.target.value)}
          options={[{ value: '7', label: '7 ngày' }, { value: '14', label: '14 ngày' }, { value: '30', label: '30 ngày' }, { value: '90', label: '3 tháng' }]}
          className="w-32" />
      </div>

      {loading ? <PageLoader /> : events.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-4xl mb-3">🎉</div>
          <p className="text-muted">Không có sự kiện trong {days} ngày tới</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {events.map(ev => {
            const et = EVENT_TYPES[ev.event_type]
            return (
              <div key={ev.id} className="bg-surface rounded-2xl border border-border p-4 shadow-card flex items-center gap-4">
                <div className="text-center min-w-[3rem]">
                  <p className={`text-2xl font-bold ${ev.days_until === 0 ? 'text-danger' : 'text-primary'}`}>{ev.days_until}</p>
                  <p className="text-xs text-muted">ngày</p>
                </div>
                <div className="w-px h-10 bg-border" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-ink">{ev.title}</p>
                  <p className="text-xs text-muted">{et.icon} {et.label} · {new Date(ev.solar_date).toLocaleDateString('vi-VN')}</p>
                </div>
                <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                  {ev.days_until === 0 ? 'Hôm nay' : `${ev.days_until}d`}
                </Badge>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
