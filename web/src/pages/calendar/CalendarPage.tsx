import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { EVENT_TYPES } from '../../config/constants'

export default function CalendarPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    setLoading(true)
    calendarService.getEventsByMonth(currentFamily.id, month).then(r => setEvents(r.data.data.events)).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, month])

  const handleDelete = async (id: string) => {
    if (!currentFamily || !confirm('Xoá sự kiện này?')) return
    await calendarService.deleteEvent(currentFamily.id, id)
    setEvents(prev => prev.filter(e => e.id !== id))
  }

  const changeMonth = (delta: number) => {
    const d = new Date(month + '-01')
    d.setMonth(d.getMonth() + delta)
    setMonth(d.toISOString().slice(0, 7))
  }

  const monthLabel = new Date(month + '-01').toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })

  return (
    <div className="page-container">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Lịch Âm</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/calendar/upcoming')}>Sắp tới</Button>
          <Button size="sm" onClick={() => navigate('/calendar/add')}>+ Thêm</Button>
        </div>
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between bg-surface rounded-xl border border-border px-4 py-3 mb-5">
        <button onClick={() => changeMonth(-1)} className="text-muted hover:text-ink transition-colors">‹</button>
        <p className="font-semibold text-ink capitalize">{monthLabel}</p>
        <button onClick={() => changeMonth(1)} className="text-muted hover:text-ink transition-colors">›</button>
      </div>

      {loading ? <PageLoader /> : events.length === 0 ? (
        <div className="text-center py-12 bg-surface rounded-2xl border border-border">
          <div className="text-4xl mb-3">📅</div>
          <p className="font-medium text-ink mb-1">Không có sự kiện</p>
          <p className="text-sm text-muted mb-4">trong {monthLabel}</p>
          <Button onClick={() => navigate('/calendar/add')} size="sm">Thêm sự kiện</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {events.map(ev => {
            const et = EVENT_TYPES[ev.event_type]
            return (
              <div key={ev.id} className="bg-surface rounded-2xl border border-border p-4 shadow-card flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-secondary-light flex items-center justify-center text-2xl flex-shrink-0">{et.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink">{ev.title}</p>
                    <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 7 ? 'yellow' : 'blue'}>
                      {ev.days_until === 0 ? 'Hôm nay' : `${ev.days_until}d`}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted mt-0.5">{et.label} · {new Date(ev.solar_date).toLocaleDateString('vi-VN')}</p>
                  {ev.lunar_month && <p className="text-xs text-muted">Âm: {ev.lunar_day}/{ev.lunar_month}{ev.is_leap_month ? ' (nhuận)' : ''}</p>}
                  {ev.notes && <p className="text-xs text-ink-soft mt-1">{ev.notes}</p>}
                </div>
                <button onClick={() => handleDelete(ev.id)} className="text-muted hover:text-danger transition-colors flex-shrink-0 text-sm">✕</button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
