import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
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
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="gold"
        icon="📅"
        eyebrow="Gìn giữ truyền thống"
        title="Lịch Âm & Sự kiện"
        subtitle="Quản lý ngày giỗ, lễ tết và nhắc nhở gia đình"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/calendar/upcoming')} className="!bg-white/15 !border-white/40 !text-white hover:!bg-white/25">
              Sắp tới
            </Button>
            <Button size="sm" onClick={() => navigate('/calendar/add')} className="!bg-white !text-secondary-dark hover:!brightness-100 hover:!bg-white">
              <span>+</span> Thêm sự kiện
            </Button>
          </>
        }
      />

      {/* Month Navigator */}
      <div className="flex items-center justify-between bg-white rounded-2xl border border-border/70 px-5 py-4 shadow-sm">
        <button 
          onClick={() => changeMonth(-1)} 
          className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-xl font-bold text-muted hover:text-ink transition-colors cursor-pointer"
        >
          ‹
        </button>
        <p className="font-extrabold text-ink capitalize text-lg tracking-tight">{monthLabel}</p>
        <button 
          onClick={() => changeMonth(1)} 
          className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-xl font-bold text-muted hover:text-ink transition-colors cursor-pointer"
        >
          ›
        </button>
      </div>

      {loading ? (
        <PageLoader />
      ) : events.length === 0 ? (
        <EmptyState
          icon="📅"
          title="Không có sự kiện nào"
          message={`Chưa có sự kiện trong ${monthLabel}. Thêm ngày giỗ, lễ tết để được nhắc nhở.`}
          action={<Button onClick={() => navigate('/calendar/add')} size="sm">Thêm sự kiện mới</Button>}
        />
      ) : (
        <div className="grid gap-4">
          {events.map(ev => {
            const et = EVENT_TYPES[ev.event_type]
            return (
              <div 
                key={ev.id} 
                className="bg-white rounded-3xl border border-border/70 p-5 shadow-card hover:border-primary/20 transition-all flex items-start gap-4 hover-lift"
              >
                <div className="w-14 h-14 rounded-2xl bg-secondary-light/60 flex items-center justify-center text-3xl flex-shrink-0">
                  {et.icon}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-extrabold text-ink text-base md:text-lg leading-snug">{ev.title}</h3>
                    <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 7 ? 'yellow' : 'blue'}>
                      {ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until} ngày`}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-muted">
                    <span className="text-primary">{et.label}</span>
                    <span>•</span>
                    <span>Dương: {new Date(ev.solar_date).toLocaleDateString('vi-VN')}</span>
                  </div>
                  {ev.lunar_month && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-800 text-xs font-bold rounded-lg border border-amber-100">
                      ☯️ Âm lịch: {ev.lunar_day}/{ev.lunar_month}
                      {ev.is_leap_month ? ' (nhuận)' : ''}
                    </div>
                  )}
                  {ev.notes && (
                    <p className="text-xs text-ink-soft bg-slate-50 p-2.5 rounded-xl border border-dashed border-border/60 mt-2 leading-relaxed">
                      {ev.notes}
                    </p>
                  )}
                </div>
                <button 
                  onClick={() => handleDelete(ev.id)} 
                  className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-all duration-200 flex-shrink-0 font-bold"
                >
                  ✕
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
