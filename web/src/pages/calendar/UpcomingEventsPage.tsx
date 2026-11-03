import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { Button } from '../../components/Button'
import { Select } from '../../components/Input'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { CalendarSubHeader, EventListRow } from '../../components/EventDateBadge'
import { LIMITS } from '../../config/constants'
import { downloadBlob } from '../../utils/downloadBlob'
import { toast } from '../../store/useToastStore'

export default function UpcomingEventsPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(String(LIMITS.calendarUpcomingDays))
  const [exporting, setExporting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — đổi bộ lọc "số ngày" liên tục
  // trước đây có thể khiến kết quả của lựa chọn CŨ hiện đè lên kết quả của lựa chọn MỚI.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFailed(false)
    calendarService.getUpcomingEvents(currentFamily.id, parseInt(days))
      .then(r => { if (seq === requestSeqRef.current) setEvents(r.data.data.events) })
      // Bug thật: trước đây lỗi bị nuốt mà không xoá `events` cũ — đổi bộ lọc "số ngày" rồi
      // request đó lỗi mạng sẽ để nguyên danh sách của lựa chọn TRƯỚC hiển thị, trông như đang
      // khớp với lựa chọn mới vừa chọn.
      .catch(() => { if (seq === requestSeqRef.current) { setEvents([]); setFailed(true) } })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, days, retry])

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

  const rangeLabel = days === '90' ? '3 tháng tới' : `${days} ngày tới`

  // Thiết kế `06 · Lịch & Sự kiện` → "Sự kiện sắp tới". Mỗi hàng có ngày dương + âm (ràng buộc iv).
  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <CalendarSubHeader icon="calendar" title="Sự kiện sắp tới" subtitle="Ngày giỗ, sinh nhật và các dịp của cả gia đình" />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Khoảng thời gian"
          value={days}
          onChange={e => setDays(e.target.value)}
          options={[
            { value: '7', label: '7 ngày tới' },
            { value: '14', label: '14 ngày tới' },
            { value: '30', label: '30 ngày tới' },
            { value: '90', label: '3 tháng tới' },
          ]}
          className="!w-44 !bg-warm-50"
        />
        <Button variant="outline" size="sm" loading={exporting} onClick={handleExportAll}>
          <Icon name="download" size={18} /> Xuất lịch (.ics)
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[72px] w-full !rounded-3xl" />)}</div>
      ) : failed ? (
        <StateError title="Chưa tải được sự kiện" onRetry={() => setRetry(r => r + 1)} />
      ) : events.length === 0 ? (
        <StateEmpty
          icon="calendar"
          title={`Không có sự kiện nào trong ${rangeLabel}`}
          message="Thêm ngày giỗ, sinh nhật — ứng dụng tự nhắc cả nhà trước nhiều ngày."
          actionLabel="Thêm ngày đặc biệt"
          onAction={() => navigate('/calendar/add')}
        />
      ) : (
        <ul className="space-y-3">
          {events.map((ev, i) => (
            <li key={ev.id + ev.solar_date} className="animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
              <EventListRow ev={ev} otherBranch={ev.family_id !== currentFamily?.id} onOpen={() => navigate(`/calendar/event/${ev.id}`)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
