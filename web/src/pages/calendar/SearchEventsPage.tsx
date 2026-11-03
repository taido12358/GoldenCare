import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '../../components/Input'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { CalendarSubHeader, EventListRow } from '../../components/EventDateBadge'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

export default function SearchEventsPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const debouncedQ = useDebouncedValue(q, 300)
  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước.
  const requestSeqRef = useRef(0)

  useEffect(() => {
    const text = debouncedQ.trim()
    if (!currentFamily || !text) { setResults([]); setSearched(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFailed(false)
    calendarService.searchEvents(currentFamily.id, text)
      .then(r => { if (seq === requestSeqRef.current) { setResults(r.data.data.events); setSearched(true) } })
      // Bug thật (cùng lớp lỗi đã sửa ở mobile SearchEventsScreen.tsx): trước đây lỗi bị nuốt hoàn
      // toàn, không xoá `results` cũ — kết quả của lần tìm TRƯỚC vẫn hiển thị nguyên, trông như
      // đang khớp với từ khoá MỚI vừa gõ, không có dấu hiệu nào báo lần tìm này đã thất bại.
      .catch(() => { if (seq === requestSeqRef.current) { setResults([]); setSearched(true); setFailed(true) } })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [debouncedQ, currentFamily, retry])

  const onChange = (text: string) => setQ(text)

  // Thiết kế `06 · Lịch & Sự kiện` → "Tìm sự kiện": Đang tải · Lỗi · Không tìm thấy. Mỗi kết quả có ngày âm (iv).
  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <CalendarSubHeader icon="search" title="Tìm sự kiện" subtitle="Tìm theo tên, ví dụ: giỗ, sinh nhật, họp…" />

      <Input
        leftIcon={<Icon name="search" size={20} />}
        placeholder='Nhập từ khoá, ví dụ "giỗ"'
        aria-label="Từ khoá tìm sự kiện"
        value={q}
        onChange={e => onChange(e.target.value)}
        autoFocus
      />

      {loading ? (
        <div className="space-y-3" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-[72px] w-full !rounded-3xl" />)}</div>
      ) : failed ? (
        <StateError title="Chưa tìm được" onRetry={() => setRetry(r => r + 1)} />
      ) : searched && results.length === 0 ? (
        <StateEmpty icon="search" title="Không tìm thấy" message={`Không có sự kiện nào khớp “${q.trim()}”. Thử từ khoá ngắn hơn, ví dụ “giỗ” hoặc “sinh nhật”.`} />
      ) : !searched ? (
        <p className="text-center text-sm text-ink-soft py-6">Nhập từ khoá để tìm sự kiện trong cả gia đình.</p>
      ) : (
        <>
          <p className="text-[13px] font-extrabold text-ink-soft">{results.length} kết quả cho “{q.trim()}”</p>
          <ul className="space-y-3">
            {results.map((ev, i) => (
              <li key={ev.id + ev.solar_date} className="animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                <EventListRow ev={ev} otherBranch={ev.family_id !== currentFamily?.id} onOpen={() => navigate(`/calendar/event/${ev.id}`)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
