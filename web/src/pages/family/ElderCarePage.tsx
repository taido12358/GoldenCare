import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { familyService, type FamilyMember } from '../../services/familyService'
import { healthService, type TodayData } from '../../services/healthService'
import { calendarService, type CalendarEvent } from '../../services/calendarService'
import { EVENT_TYPES } from '../../config/constants'
import { useFamilyStore } from '../../store/useFamilyStore'

interface ElderView { member: FamilyMember; today: TodayData | null; sharingOff: boolean; failed: boolean }

/** "3 giờ trước", "hôm qua"… — lần mở ứng dụng cuối của ông bà (không phải tín hiệu sức khỏe). */
function lastSeen(iso: string | null | undefined): { text: string; stale: boolean } {
  if (!iso) return { text: 'Chưa mở ứng dụng lần nào', stale: true }
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (mins < 2) return { text: 'Vừa mới đây', stale: false }
  if (mins < 60) return { text: `${mins} phút trước`, stale: false }
  const hours = Math.round(mins / 60)
  if (hours < 24) return { text: `${hours} giờ trước`, stale: hours >= 36 }
  const days = Math.round(hours / 24)
  return { text: days === 1 ? 'Hôm qua' : `${days} ngày trước`, stale: true }
}

function Stat({ icon, label, value, warn }: { icon: 'pill' | 'droplet' | 'footprints' | 'clock'; label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-primary-light/50 px-4 py-3">
      <span className={warn ? 'text-danger' : 'text-primary'}><Icon name={icon} size={22} /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-soft">{label}</p>
        <p className={`text-sm font-bold leading-snug ${warn ? 'text-danger' : 'text-ink'}`}>{value}</p>
      </div>
    </div>
  )
}

/** "Hôm nay ông bà thế nào" — dành cho con cháu (ADR-0010): thuốc, nước, bước chân, lần mở ứng dụng cuối, gọi nhanh. */
export default function ElderCarePage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [elders, setElders] = useState<ElderView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEvent[]>([])

  const load = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    try {
      const members = (await familyService.getMembers(currentFamily.id)).data.data.members.filter(m => m.role === 'elder')
      const views = await Promise.all(members.map(async (member): Promise<ElderView> => {
        try {
          const today = (await healthService.getToday(currentFamily.id, member.user_id)).data.data
          return { member, today, sharingOff: false, failed: false }
        } catch (err) {
          const off = axios.isAxiosError(err) && err.response?.status === 403 && (err.response.data as { code?: string } | undefined)?.code === 'HEALTH_SHARING_OFF'
          return { member, today: null, sharingOff: off, failed: !off }
        }
      }))
      setElders(views)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [currentFamily])

  useEffect(() => { void load() }, [load])

  // Sự kiện gia đình sắp tới — kết nối Luồng 2 (Kỷ niệm/Lịch) vào trang Chăm sóc
  useEffect(() => {
    if (!currentFamily) return
    calendarService.getUpcomingEvents(currentFamily.id, 30)
      .then(r => setUpcomingEvents(r.data.data.events.slice(0, 3)))
      .catch(() => {})
  }, [currentFamily])

  if (loading) return <PageLoader />
  if (error) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="warning" size={36} className="text-warning" />} title="Không tải được thông tin" message="Có lỗi xảy ra, vui lòng thử lại." action={<Button onClick={() => { setLoading(true); void load() }} variant="outline">Thử lại</Button>} />
      </div>
    )
  }

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-3xl">
      <PageHeader
        icon={<Icon name="heart-pulse" size={22} />}
        title="Người thân hôm nay thế nào"
        subtitle="Thông tin do người thân đồng ý chia sẻ — chỉ con cháu trong gia đình xem được"
        backTo="/home"
        actions={<Button variant="ghost" size="sm" onClick={() => navigate('/family-group/add-elder')}><Icon name="user-plus" size={16} /> Thêm người thân</Button>}
      />

      {elders.length === 0 && (
        <EmptyState
          icon={<Icon name="user-circle" size={36} className="text-primary" />}
          title="Gia đình chưa có người thân"
          message="Thêm người thân để cùng theo dõi việc uống thuốc và nhận nhắc khi cần."
          action={<Button onClick={() => navigate('/family-group/add-elder')}>Thêm người thân</Button>}
        />
      )}

      {/* Sự kiện gia đình sắp tới — Luồng 2 (Lịch/Kỷ niệm) kết nối với trang Chăm sóc */}
      {upcomingEvents.length > 0 && (
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Sự kiện gia đình sắp tới</h2>
            <button onClick={() => navigate('/calendar')} className="text-xs font-semibold text-primary hover:text-primary-dark">Xem lịch →</button>
          </div>
          {upcomingEvents.map((ev, i) => {
            const et = EVENT_TYPES[ev.event_type]
            return (
              <button key={ev.id} type="button" onClick={() => navigate(`/calendar/event/${ev.id}`)} className="w-full flex items-center gap-3 text-left hover:bg-warm-50 active:brightness-95 rounded-xl -mx-1 px-1 py-0.5 transition-all duration-200 hover:-translate-x-0.5 animate-slide-right" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                <span className="w-8 h-8 rounded-lg bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                  <Icon name={et?.iconName ?? 'calendar'} size={16} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{ev.title}</p>
                  <p className="text-xs font-medium text-ink-soft">{et?.label}</p>
                </div>
                <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                  {ev.days_until === 0 ? 'Hôm nay' : `${ev.days_until} ngày`}
                </Badge>
              </button>
            )
          })}
        </Card>
      )}

      {elders.map(({ member, today, sharingOff, failed }, i) => {
        const seen = lastSeen(member.last_active_at)
        const phone = member.contact_phone
        const meds = today?.medications
        return (
          <Card key={member.id} padding="lg" className="bg-surface border border-border/60 space-y-4 animate-slide-up" style={{ animationDelay: `${i * 60}ms`, opacity: 0 } as React.CSSProperties}>
            <div className="flex items-center gap-4">
              <Avatar src={member.avatar_url} name={member.name} size="lg" className="ring-2 ring-primary/10" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-extrabold text-ink truncate">{member.name}</h2>
                {sharingOff ? <Badge color="gray">Đã tắt chia sẻ</Badge> : (
                  <p className={`text-sm font-semibold ${seen.stale ? 'text-warning' : 'text-ink-soft'}`}>Mở ứng dụng lần cuối: {seen.text}</p>
                )}
              </div>
            </div>

            {sharingOff && <p className="text-sm font-medium text-ink-soft">{member.name} đã tắt chia sẻ thông tin sức khỏe với gia đình. Bạn vẫn có thể gọi điện hỏi thăm.</p>}
            {failed && <p role="alert" className="text-sm font-semibold text-danger">Chưa tải được thông tin của {member.name}. Vui lòng thử lại sau.</p>}

            {today && meds && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {meds.total === 0 ? (
                  <Link
                    to={`/health/medications?user_id=${member.user_id}`}
                    className="flex items-center gap-3 rounded-2xl bg-warning/10 border border-warning/30 px-4 py-3 hover:bg-warning/20 transition-colors col-span-full"
                  >
                    <Icon name="bandaids" size={22} className="text-warning flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-ink-soft">Thuốc hôm nay</p>
                      <p className="text-sm font-bold text-warning">Chưa có lịch nhắc thuốc — Thêm ngay →</p>
                    </div>
                  </Link>
                ) : (
                <Stat
                  icon="pill" label="Thuốc hôm nay"
                  value={`${meds.taken}/${meds.total} liều đã uống${meds.missed > 0 ? ` · bỏ lỡ ${meds.missed}` : ''}`}
                  warn={meds.missed > 0}
                />
                )}
                {meds.total > 0 && (
                <Stat
                  icon="clock" label="Liều kế tiếp"
                  value={meds.next ? `${meds.next.scheduled_time} · ${meds.next.medication_name}${meds.next.is_overdue ? ' (quá giờ)' : ''}` : (meds.missed > 0 ? 'Có liều bị bỏ lỡ' : 'Đã uống đủ')}
                  warn={!!meds.next?.is_overdue || (!meds.next && meds.missed > 0)}
                />
                )}
                <Stat icon="droplet" label="Uống nước" value={`${today.water.ml}/${today.water.goal_ml} ml`} />
                {today.steps && <Stat icon="footprints" label="Bước chân" value={`${today.steps.steps.toLocaleString('vi-VN')}/${today.steps.goal.toLocaleString('vi-VN')}`} />}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              {phone ? (
                <a href={`tel:${phone}`} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-[16px] bg-primary text-white hover:bg-primary-dark hover:-translate-y-0.5 hover:shadow-lg shadow-md flex-1 transition-all duration-200">
                  <Icon name="phone" size={16} /> Gọi {member.name} ({phone})
                </a>
              ) : (
                <p className="flex-1 text-sm font-medium text-ink-soft self-center">Chưa có số điện thoại của {member.name}.</p>
              )}
              <Button variant="outline" className="flex-1" onClick={() => navigate(`/health/medications?user_id=${member.user_id}`)}><Icon name="bandaids" size={16} /> Quản lý thuốc</Button>
              <Button variant="outline" className="flex-1" onClick={() => navigate(`/greetings/send?to=${member.user_id}`)}><Icon name="mail-heart" size={16} /> Gửi lời chúc</Button>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
