import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../../components/Badge'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Spinner } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { EVENT_TYPES } from '../../config/constants'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

function daysLabel(n: number): string {
  if (n === 0) return 'Hôm nay'
  if (n === 1) return 'Ngày mai'
  if (n > 0) return `Còn ${n} ngày`
  return `${-n} ngày trước`
}

export default function SearchEventsPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const debouncedQ = useDebouncedValue(q, 300)
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    const text = debouncedQ.trim()
    if (!currentFamily || !text) { setResults([]); setSearched(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    calendarService.searchEvents(currentFamily.id, text)
      .then(r => { if (seq === requestSeqRef.current) { setResults(r.data.data.events); setSearched(true) } })
      // Bug thật (cùng lớp lỗi đã sửa ở mobile SearchEventsScreen.tsx): trước đây lỗi bị nuốt hoàn
      // toàn, không xoá `results` cũ — kết quả của lần tìm TRƯỚC vẫn hiển thị nguyên, trông như
      // đang khớp với từ khoá MỚI vừa gõ, không có dấu hiệu nào báo lần tìm này đã thất bại.
      .catch(() => { if (seq === requestSeqRef.current) { setResults([]); setSearched(true) } })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [debouncedQ, currentFamily])

  const onChange = (text: string) => setQ(text)

  return (
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="search" size={22} />}
        title="Tìm sự kiện"
        subtitle="Tìm theo tên, ví dụ: giỗ, sinh nhật, họp..."
        backTo="/calendar"
        backLabel="Quay lại Lịch"
      />

      <Input
        leftIcon={<Icon name="search" size={17} />}
        placeholder='Nhập từ khoá, ví dụ "giỗ"...'
        value={q}
        onChange={e => onChange(e.target.value)}
        autoFocus
      />

      {loading && <div className="flex justify-center py-8"><Spinner /></div>}

      {!loading && searched && results.length === 0 && (
        <EmptyState icon={<Icon name="search" size={36} />} title="Không tìm thấy" message={`Không có sự kiện nào khớp "${q}".`} />
      )}

      {!searched && !loading && (
        <p className="text-center text-muted text-sm py-6">Nhập từ khoá để tìm sự kiện trong cả gia đình.</p>
      )}

      <div className="grid gap-3">
        {results.map(ev => {
          const et = EVENT_TYPES[ev.event_type]
          return (
            <button
              key={ev.id}
              onClick={() => navigate(`/calendar/event/${ev.id}`)}
              className="text-left bg-surface rounded-2xl border border-border/70 p-4 shadow-card hover-lift flex items-center gap-4"
            >
              <span className="text-2xl">{ev.category_icon || et.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-ink truncate">{ev.title}</p>
                <p className="text-xs text-muted flex items-center gap-1.5">
                  {new Date(ev.solar_date).toLocaleDateString('vi-VN')}
                  {ev.family_id !== currentFamily?.id && ev.family_name && (
                    <Badge color="gray">{ev.family_name}</Badge>
                  )}
                </p>
              </div>
              <Badge color={ev.days_until === 0 ? 'red' : ev.days_until < 0 ? 'gray' : ev.days_until <= 7 ? 'yellow' : 'blue'}>
                {daysLabel(ev.days_until)}
              </Badge>
            </button>
          )
        })}
      </div>
    </div>
  )
}
