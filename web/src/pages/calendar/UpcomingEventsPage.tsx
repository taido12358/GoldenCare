import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Select } from '../../components/Input'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { EVENT_TYPES, LIMITS } from '../../config/constants'
import { downloadBlob } from '../../utils/downloadBlob'
import { toast } from '../../store/useToastStore'

export default function UpcomingEventsPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(String(LIMITS.calendarUpcomingDays))
  const [exporting, setExporting] = useState(false)
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — đổi bộ lọc "số ngày" liên tục
  // trước đây có thể khiến kết quả của lựa chọn CŨ hiện đè lên kết quả của lựa chọn MỚI.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    calendarService.getUpcomingEvents(currentFamily.id, parseInt(days))
      .then(r => { if (seq === requestSeqRef.current) setEvents(r.data.data.events) })
      // Bug thật: trước đây lỗi bị nuốt mà không xoá `events` cũ — đổi bộ lọc "số ngày" rồi
      // request đó lỗi mạng sẽ để nguyên danh sách của lựa chọn TRƯỚC hiển thị, trông như đang
      // khớp với lựa chọn mới vừa chọn.
      .catch(() => { if (seq === requestSeqRef.current) setEvents([]) })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, days])

  const handleExportAll = async () => {
    if (!currentFamily) return
    setExporting(true)
    try {
      const res = await calendarService.exportCalendarIcs(currentFamily.id)
      downloadBlob(res.data, 'golden-memories-lich.ics')
      toast.success('Đã tải file .ics — mở file để nhập vào Google/Outlook/Apple Calendar.')
    } catch {
      toast.error('Không thể xuất lịch. Vui lòng thử lại.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="calendar" size={22} />}
        title="Sự kiện sắp tới"
        subtitle="Danh sách sự kiện, ngày giỗ chạp trong gia đình"
        backTo="/calendar"
        backLabel="Quay lại Lịch Âm"
        actions={
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-ink-soft whitespace-nowrap">Bộ lọc:</span>
            <Select
              value={days}
              onChange={e => setDays(e.target.value)}
              options={[
                { value: '7', label: '7 ngày tới' },
                { value: '14', label: '14 ngày tới' },
                { value: '30', label: '30 ngày tới' },
                { value: '90', label: '3 tháng tới' }
              ]}
              className="w-40"
            />
            <Button variant="outline" size="sm" loading={exporting} onClick={handleExportAll}>📆 Xuất lịch (.ics)</Button>
          </div>
        }
      />

      {loading ? (
        <PageLoader />
      ) : events.length === 0 ? (
        <EmptyState
          icon="🎉"
          title="Thảnh thơi rồi!"
          message={`Không có sự kiện gia đình nào trong ${days} ngày tới.`}
          action={<Button onClick={() => navigate('/calendar/add')}>Thêm ngày đặc biệt</Button>}
        />
      ) : (
        <div className="grid gap-4 stagger-list">
          {events.map(ev => {
            const et = EVENT_TYPES[ev.event_type]
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => navigate(`/calendar/event/${ev.id}`)}
                className="w-full text-left bg-surface rounded-3xl border border-border/70 p-5 shadow-card hover:border-primary/20 flex items-center gap-4 hover-lift active:scale-[0.99] transition-transform"
              >
                <div className="text-center min-w-[4rem] px-2 py-1 bg-warm-50 rounded-2xl border border-warm-200">
                  <p className={`text-2xl font-black ${ev.days_until === 0 ? 'text-danger animate-pulse' : 'text-primary'}`}>
                    {ev.days_until}
                  </p>
                  <p className="text-[10px] font-bold text-muted uppercase tracking-wider">ngày nữa</p>
                </div>
                <div className="w-px h-12 bg-border/60 self-center hidden sm:block" />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-extrabold text-ink text-base md:text-lg leading-snug flex items-center gap-2 flex-wrap">
                    {ev.title}
                    {ev.family_id !== currentFamily?.id && ev.family_name && (
                      <Badge color="gray">{ev.family_name}</Badge>
                    )}
                  </p>
                  <p className="text-xs font-bold text-muted flex items-center gap-2">
                    <span>{et.icon} {et.label}</span>
                    <span>•</span>
                    <span>Dương: {new Date(ev.solar_date).toLocaleDateString('vi-VN')}</span>
                  </p>
                  {ev.lunar_month && (
                    <p className="text-[11px] font-extrabold text-secondary-dark">
                      ☯️ Âm lịch: {ev.lunar_day}/{ev.lunar_month}{ev.is_leap_month ? ' (nhuận)' : ''}
                    </p>
                  )}
                </div>
                <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                  {ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until}d`}
                </Badge>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
