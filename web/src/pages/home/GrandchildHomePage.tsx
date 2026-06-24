import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService } from '../../services/familyService'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export default function GrandchildHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily, members, setMembers } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [sub, setSub] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    Promise.all([
      calendarService.getUpcomingEvents(currentFamily.id, 14).then(r => setEvents(r.data.data.events)),
      subscriptionService.getCurrentSubscription(currentFamily.id).then(r => setSub(r.data.data)),
      familyService.getMembers(currentFamily.id).then(r => setMembers(r.data.data.members)),
    ]).catch(() => {}).finally(() => setLoading(false))
  }, [currentFamily, setMembers])

  if (loading) return <PageLoader />

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  const QUICK_ACTIONS = [
    { label: 'Thêm kỷ niệm', icon: '📸', to: '/memories/create', color: 'bg-tint-blue' },
    { label: 'Gửi lời chúc', icon: '💌', to: '/greetings/send', color: 'bg-tint-purple' },
    { label: 'Thêm sự kiện', icon: '📅', to: '/calendar/add', color: 'bg-tint-yellow' },
    { label: 'Quản lý thuốc', icon: '💊', to: '/health/medications', color: 'bg-tint-green' },
  ]

  return (
    <div className="page-container space-y-6">
      {/* Greeting */}
      <div className="bg-gradient-to-r from-primary to-primary-dark rounded-2xl p-5 text-white shadow-md">
        <p className="text-sm opacity-80 mb-1">Xin chào,</p>
        <h1 className="text-xl font-bold">{user?.name ?? 'bạn'} 👋</h1>
        <p className="text-sm opacity-70 mt-1">{currentFamily?.name}</p>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="section-title">Thao tác nhanh</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map(a => (
            <button key={a.to} onClick={() => navigate(a.to)}
              className={`${a.color} rounded-2xl p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow cursor-pointer border border-border`}>
              <span className="text-2xl">{a.icon}</span>
              <span className="text-xs font-medium text-ink text-center">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Upcoming events */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title mb-0">Sắp tới</h2>
          <button onClick={() => navigate('/calendar/upcoming')} className="text-sm text-primary hover:underline">Xem tất cả</button>
        </div>
        {events.length === 0 ? (
          <Card><p className="text-sm text-muted text-center py-4">Không có sự kiện sắp tới</p></Card>
        ) : (
          <div className="flex flex-col gap-2">
            {events.slice(0, 5).map(ev => {
              const et = EVENT_TYPES[ev.event_type]
              return (
                <Card key={ev.id} padding="sm" className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary-light flex items-center justify-center text-xl flex-shrink-0">{et.icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{ev.title}</p>
                    <p className="text-xs text-muted">{et.label}</p>
                  </div>
                  <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                    {ev.days_until === 0 ? 'Hôm nay' : `${ev.days_until} ngày`}
                  </Badge>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Members */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title mb-0">Thành viên ({members.length})</h2>
          <button onClick={() => navigate('/settings/members')} className="text-sm text-primary hover:underline">Quản lý</button>
        </div>
        <Card padding="sm">
          <div className="flex flex-wrap gap-3">
            {members.map(m => (
              <div key={m.id} className="flex flex-col items-center gap-1">
                <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center text-primary font-semibold text-sm">
                  {m.name.charAt(0).toUpperCase()}
                </div>
                <p className="text-xs text-muted max-w-[48px] truncate text-center">{m.name}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Storage */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="font-medium text-ink">{plan.label}</p>
            <p className="text-xs text-muted">{sub ? `${formatBytes(sub.storage_used_bytes)} / ${plan.storageGb} GB` : `0 / ${plan.storageGb} GB`}</p>
          </div>
          <button onClick={() => navigate('/subscription')} className="text-xs text-primary hover:underline font-medium">Nâng cấp</button>
        </div>
        <div className="w-full bg-border rounded-full h-2">
          <div className={`h-2 rounded-full transition-all ${storagePercent > 80 ? 'bg-danger' : storagePercent > 50 ? 'bg-warning' : 'bg-success'}`} style={{ width: `${Math.min(storagePercent, 100)}%` }} />
        </div>
        <p className="text-xs text-muted mt-1">{storagePercent}% đã dùng</p>
      </Card>
    </div>
  )
}
