import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  addMonths, addYears, eachDayOfInterval, endOfMonth, endOfWeek,
  format, getYear, isSameMonth, isToday, startOfMonth, startOfWeek,
} from 'date-fns'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent, EventType } from '../../services/calendarService'
import { memoryService, RangeMemory } from '../../services/memoryService'
import { greetingService } from '../../services/greetingService'
import { ConfirmModal } from '../../components/ConfirmModal'
import { StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { EventDateBadge as DateBadge, eventLunarLabel } from '../../components/EventDateBadge'
import { EVENT_TYPES } from '../../config/constants'
import { solarToLunar, getCanChiYear } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'

const eventsKey = (fid: string, start: string, end: string) => `cal:ev:${fid}:${start}:${end}`

type ViewMode = 'month' | 'year'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

// Lọc theo loại sự kiện — lọc phía client trên dữ liệu đã tải.
const TYPE_FILTERS: { value: EventType | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'death_anniversary', label: 'Ngày giỗ' },
  { value: 'birthday', label: 'Sinh nhật' },
  { value: 'holiday', label: 'Lễ Tết' },
  { value: 'anniversary', label: 'Kỷ niệm' },
  { value: 'other', label: 'Khác' },
]
// Màu chip theo loại sự kiện — Giỗ=nâu/xám, Sinh nhật=hồng/cam, Lễ=vàng đồng, Kỷ niệm=sage
const TYPE_CHIP: Record<EventType, string> = {
  death_anniversary: 'bg-warm-100 text-ink-soft',
  birthday: 'bg-danger-light text-danger',
  anniversary: 'bg-sage-light text-sage-dark',
  holiday: 'bg-secondary-light text-secondary-dark',
  other: 'bg-primary-light text-primary-dark',
}

const dayKey = (ev: CalendarEvent) => (ev.solar_date ?? '').slice(0, 10)
const fmtKey = (d: Date) => format(d, 'yyyy-MM-dd')
const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const isHolidayEvent = (ev: CalendarEvent) => ev.id.startsWith('holiday:')

/**
 * Lịch gia đình: lưới tháng (mặc định) hoặc 12 tháng của năm. Mỗi ô ngày luôn hiện số dương + số âm (ràng buộc iv);
 * ảnh kỷ niệm, thuốc, lời chúc hiện thẳng trên ngày. Cột phải: ngày đang chọn + "Sắp tới" 60 ngày.
 */
export default function CalendarPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  // Quay lại tab Lịch: hiện ngay dữ liệu lần trước (nếu có) rồi làm mới ở nền — không bắt chờ vòng xoay.
  const firstEventsKey = currentFamily ? eventsKey(currentFamily.id, fmtKey(startOfMonth(new Date())), fmtKey(endOfMonth(new Date()))) : ''
  const [events, setEvents] = useState<CalendarEvent[]>(() => cacheGet<CalendarEvent[]>(firstEventsKey) ?? [])
  const [loading, setLoading] = useState(() => cacheGet(firstEventsKey) === undefined)
  const [view, setView] = useState<ViewMode>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  // Mặc định chọn hôm nay — bảng bên phải luôn có ngày để xem và thêm việc.
  const [selectedKey, setSelectedKey] = useState<string | null>(() => fmtKey(new Date()))
  // "Cả nhà" / "Việc của tôi". API chưa có người được giao việc (xem progress.md "Cần backend bổ sung"),
  // nên "Việc của tôi" = các ngày/việc đánh dấu riêng tư (`is_private`) — chỉ người tạo thấy, tức là của chính mình.
  const [scope, setScopeState] = useState<'all' | 'mine'>(() => { try { return localStorage.getItem('gm-cal-scope') === 'mine' ? 'mine' : 'all' } catch { return 'all' } })
  const setScope = (v: 'all' | 'mine'): void => { setScopeState(v); try { localStorage.setItem('gm-cal-scope', v) } catch { /* không lưu được cũng không sao */ } }
  const [typeFilter, setTypeFilter] = useState<EventType | 'all'>('all')
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  // "Sắp tới" lấy riêng 60 ngày tới — không phụ thuộc tháng đang xem (null = đang tải)
  const [upcoming, setUpcoming] = useState<CalendarEvent[] | null>(null)
  const [memories, setMemories] = useState<RangeMemory[]>([])
  // Medication dots: {date: count} — tổng lần uống thuốc của thành viên gia đình theo ngày
  const [medDots, setMedDots] = useState<Record<string, number>>({})
  // Greeting dots: {date: {sent, received}}
  const [greetingDots, setGreetingDots] = useState<Record<string, { sent: number; received: number }>>({})

  // Mở từ nơi khác với ?date=YYYY-MM-DD (vd từ trang Ảnh) → thẳng tới tháng đó, chọn đúng ngày.
  const openedFromParam = useRef(false)
  useEffect(() => {
    const d = searchParams.get('date')
    if (openedFromParam.current || !d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return
    openedFromParam.current = true
    setAnchor(parseKey(d)); setView('month'); setSelectedKey(d)
  }, [searchParams])

  // Khoảng thời gian đang xem (dạng key 'yyyy-MM-dd')
  const range = useMemo(() => {
    if (view === 'year') return { start: `${getYear(anchor)}-01-01`, end: `${getYear(anchor)}-12-31` }
    return { start: fmtKey(startOfMonth(anchor)), end: fmtKey(endOfMonth(anchor)) }
  }, [view, anchor])

  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — chuyển tháng liên tục trước
  // đây có thể khiến kết quả của khoảng thời gian CŨ hiện đè lên khoảng MỚI.
  const requestSeqRef = useRef(0)

  // Ảnh kỷ niệm trong kỳ (kèm ảnh nhỏ) — hiện thẳng trên ô ngày
  useEffect(() => {
    if (!currentFamily) return
    const key = `cal:mem:${currentFamily.id}:${range.start}:${range.end}`
    const cached = cacheGet<RangeMemory[]>(key)
    if (cached) setMemories(cached)
    memoryService.getMemoriesByRange(currentFamily.id, range.start, range.end)
      .then(r => { cacheSet(key, r.data.data.memories); setMemories(r.data.data.memories) })
      .catch(() => { if (!cached) setMemories([]) })
  }, [currentFamily, range.start, range.end])

  useEffect(() => {
    if (!currentFamily) return
    const key = `cal:med:${currentFamily.id}:${range.start}:${range.end}`
    const cached = cacheGet<Record<string, number>>(key)
    if (cached) setMedDots(cached)
    calendarService.getMedicationDots(currentFamily.id, range.start, range.end)
      .then(r => { cacheSet(key, r.data.data.dots); setMedDots(r.data.data.dots) })
      .catch(() => {})
  }, [currentFamily, range.start, range.end])

  useEffect(() => {
    // Khoá có id người dùng: lời chúc "gửi/nhận" là của riêng từng tài khoản.
    const key = `cal:greet:${me?.id ?? ''}:${range.start}:${range.end}`
    const cached = cacheGet<Record<string, { sent: number; received: number }>>(key)
    if (cached) setGreetingDots(cached)
    greetingService.getCalendarDots(range.start, range.end)
      .then(r => { cacheSet(key, r.data.data.dots); setGreetingDots(r.data.data.dots) })
      .catch(() => {})
  }, [me?.id, range.start, range.end])

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    const key = eventsKey(currentFamily.id, range.start, range.end)
    const cached = cacheGet<CalendarEvent[]>(key)
    // Có bản cũ thì hiện luôn và chỉ làm mới ngầm; chưa có mới hiện vòng xoay.
    if (cached) { setEvents(cached); setLoading(false) } else setLoading(true)
    setLoadError(false)
    calendarService.getAllEvents(currentFamily.id, range.start, range.end)
      .then(r => { if (seq === requestSeqRef.current) { cacheSet(key, r.data.data.events); setEvents(r.data.data.events) } })
      // Báo lỗi rõ ràng thay vì để lịch hiện TRỐNG TRƠN y hệt như tháng thật sự không có sự kiện.
      .catch(err => {
        if (seq !== requestSeqRef.current) return
        if (!cached) { setEvents([]); setLoadError(true) }
        else toast.error(getFriendlyErrorMessage(err, 'Không làm mới được sự kiện. Đang hiện bản đã lưu.'))
      })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, range.start, range.end, retry])

  useEffect(() => {
    if (!currentFamily) return
    let alive = true
    setUpcoming(null)
    calendarService.getUpcomingEvents(currentFamily.id, 60)
      .then(r => { if (alive) setUpcoming(r.data.data.events) })
      .catch(() => { if (alive) setUpcoming([]) })
    return () => { alive = false }
  }, [currentFamily, retry])

  const currentMonthRef = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    if (view !== 'year') return
    currentMonthRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [view])

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [creatingPhoto, setCreatingPhoto] = useState(false)

  // Thêm ảnh nhanh vào một ngày: tự tạo kỷ niệm (không hiện form) → trang upload ảnh ngay.
  const quickAddPhoto = async (date: string) => {
    if (!currentFamily || creatingPhoto) return
    setCreatingPhoto(true)
    try {
      const [y, m, d] = date.split('-')
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${d}/${m}/${y}`,
        event_date: date,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
      setCreatingPhoto(false)
    }
  }

  const doDelete = async () => {
    if (!currentFamily || !pendingDeleteId) return
    setDeleting(true)
    try {
      await calendarService.deleteEvent(currentFamily.id, pendingDeleteId)
      setEvents(prev => prev.filter(e => e.id !== pendingDeleteId))
      setPendingDeleteId(null)
    } catch (err: unknown) {
      toast.error(getFriendlyErrorMessage(err, 'Không xoá được sự kiện'))
    } finally {
      setDeleting(false)
    }
  }

  const filteredEvents = useMemo(
    () => events.filter(ev => (typeFilter === 'all' || ev.event_type === typeFilter) && (scope === 'all' || !!ev.is_private)),
    [events, typeFilter, scope],
  )

  const visible = useMemo(
    () => filteredEvents.filter(ev => { const k = dayKey(ev); return k >= range.start && k <= range.end })
      .sort((a, b) => dayKey(a).localeCompare(dayKey(b))),
    [filteredEvents, range],
  )

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>()
    for (const ev of visible) {
      const k = dayKey(ev)
      const arr = m.get(k)
      if (arr) arr.push(ev); else m.set(k, [ev])
    }
    return m
  }, [visible])

  const memoriesByDay = useMemo(() => {
    const m = new Map<string, RangeMemory[]>()
    for (const mem of memories) {
      const k = (mem.event_date ?? '').slice(0, 10)
      const arr = m.get(k)
      if (arr) arr.push(mem); else m.set(k, [mem])
    }
    return m
  }, [memories])

  // Tháng → số ảnh/kỷ niệm (cho thẻ tháng ở view Năm)
  const memoryCountByMonth = useMemo(() => {
    const acc: Record<string, number> = {}
    for (const mem of memories) {
      const mk = (mem.event_date ?? '').slice(0, 7)
      acc[mk] = (acc[mk] ?? 0) + Math.max(1, mem.photo_count)
    }
    return acc
  }, [memories])

  const monthWeeks = useMemo(() => {
    if (view !== 'month') return [] as Date[][]
    const days = eachDayOfInterval({
      start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }),
    })
    const weeks: Date[][] = []
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
    return weeks
  }, [view, anchor])

  const yearMonths = useMemo(
    () => view === 'year' ? Array.from({ length: 12 }, (_, m) => new Date(getYear(anchor), m, 1)) : [],
    [view, anchor],
  )

  const step = (dir: number) => {
    setSelectedKey(null)
    setAnchor(a => view === 'year' ? addYears(a, dir) : addMonths(a, dir))
  }

  const goToday = () => { setSelectedKey(fmtKey(new Date())); setAnchor(new Date()) }


  const addUrl = (dateKey?: string | null, mine = false) => {
    const q = [dateKey ? `date=${dateKey}` : '', mine ? 'private=1' : ''].filter(Boolean).join('&')
    return `/calendar/add${q ? `?${q}` : ''}`
  }
  const monthTitle = view === 'year' ? `Năm ${getYear(anchor)}` : `Tháng ${format(anchor, 'M')}, ${getYear(anchor)}`
  const periodLabel = view === 'year' ? `Năm ${getYear(anchor)}` : `Tháng ${format(anchor, 'M · yyyy')}`

  const selectedEvents = selectedKey ? (byDay.get(selectedKey) ?? []) : []
  const selectedMemories = selectedKey ? (memoriesByDay.get(selectedKey) ?? []) : []
  const selectedGreetings = selectedKey ? (greetingDots[selectedKey]?.sent ?? 0) + (greetingDots[selectedKey]?.received ?? 0) : 0
  const selectedMeds = selectedKey ? (medDots[selectedKey] ?? 0) : 0
  const selectedLunar = selectedKey ? solarToLunar(...(selectedKey.split('-').map(Number) as [number, number, number])) : null
  const monthHasNothing = view === 'month' && visible.length === 0 && memories.length === 0


  // Thiết kế `06 · Lịch & Sự kiện` → "Lịch tháng". Ràng buộc (iv): mọi ô ngày và mọi thẻ sự kiện hiện ngày âm
  // song song ngày dương — không có công tắc ẩn một trong hai.
  return (
    <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-5">
      {/* Banner lịch */}
      <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col md:flex-row md:items-center gap-5 animate-fade-in">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.12em] animate-fade-in" style={{ animationDelay: '60ms', opacity: 0 }}>Lịch gia đình</p>
          <h1 className="mt-1 font-display text-[28px] md:text-[34px] font-extrabold leading-tight capitalize animate-slide-down" style={{ animationDelay: '100ms', opacity: 0 }}>{periodLabel}</h1>
          <p className="mt-1 text-[15px] text-white/90">Sinh nhật, ngày giỗ, lễ Tết và ảnh kỷ niệm — tất cả ở một nơi, có cả ngày âm.</p>
        </div>
        <div className="self-start md:self-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate(addUrl(selectedKey))} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-surface text-sm font-bold text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            <Icon name="plus" size={18} /> Thêm ngày đặc biệt
          </button>
          <button type="button" onClick={() => navigate('/calendar/search')} aria-label="Tìm sự kiện" className="w-11 h-11 rounded-full border-2 border-white/60 flex items-center justify-center hover:bg-white/15 hover:scale-105 transition-all duration-200">
            <Icon name="search" size={20} />
          </button>
        </div>
      </section>

      {loading ? (
        <CalendarSkeleton weeks={monthWeeks} anchor={anchor} />
      ) : loadError ? (
        <StateError title="Chưa tải được lịch" message="Có thể mạng đang chập chờn. Bấm Thử lại, nếu vẫn không được thì mở lại sau ít phút." onRetry={() => setRetry(r => r + 1)} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          <div className="bg-surface border border-border rounded-4xl p-3 md:p-6 space-y-4 min-w-0 shadow-[6px_6px_0_0_rgba(0,0,0,0.1)] shadow-primary-mid/70">
            {/* Đầu thẻ lịch: tháng · Cả nhà / Việc của tôi · Bạn là … | ‹ › · Hôm nay · Năm/Tháng; dưới là lọc theo loại. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <MonthPicker
                label={monthTitle}
                anchor={anchor}
                yearMode={view === 'year'}
                onPick={d => { setAnchor(d); setView('month'); setSelectedKey(isSameMonth(d, new Date()) ? fmtKey(new Date()) : fmtKey(d)) }}
                onPickYear={y => { setAnchor(a => new Date(y, a.getMonth(), 1)); setSelectedKey(null) }}
              />
              <div role="tablist" aria-label="Xem lịch của" className="inline-flex gap-1 p-1 pb-[7px] rounded-full bg-warm-50 border-2 border-border">
                {([['all', 'Cả nhà'], ['mine', 'Việc của tôi']] as const).map(([v, label]) => (
                  <button key={v} type="button" role="tab" aria-selected={scope === v} onClick={() => setScope(v)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-extrabold transition-colors ${scope === v ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))]' : 'text-ink-soft hover:bg-surface hover:text-ink'}`}>
                    {label}
                  </button>
                ))}
              </div>
              {me?.name && <span className="px-3 py-1.5 rounded-full bg-primary-light text-[13px] font-bold text-ink-soft">Bạn là: <span className="text-ink">{me.name}</span></span>}
              <div className="flex items-center gap-1.5 ml-auto">
                <button type="button" onClick={() => step(-1)} aria-label={view === 'year' ? 'Năm trước' : 'Tháng trước'} className="w-9 h-9 rounded-full bg-primary-light text-ink flex items-center justify-center hover:bg-primary hover:text-on-primary hover:scale-105 transition-all duration-200"><Icon name="caret-left" size={18} /></button>
                <button type="button" onClick={() => step(1)} aria-label={view === 'year' ? 'Năm sau' : 'Tháng sau'} className="w-9 h-9 rounded-full bg-primary-light text-ink flex items-center justify-center hover:bg-primary hover:text-on-primary hover:scale-105 transition-all duration-200"><Icon name="chevron-right" size={18} /></button>
                <button type="button" onClick={goToday} className="px-3 min-h-[36px] rounded-full text-sm font-extrabold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Hôm nay</button>
                <button type="button" onClick={() => { setView(view === 'month' ? 'year' : 'month'); if (view === 'month') setSelectedKey(null) }}
                  aria-label={view === 'month' ? 'Xem cả năm' : 'Xem theo tháng'}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-sm font-extrabold text-ink-soft hover:bg-primary-light hover:text-ink transition-colors">
                  <Icon name={view === 'month' ? 'squares' : 'calendar'} size={16} /> {view === 'month' ? 'Năm' : 'Tháng'}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo loại">
              {TYPE_FILTERS.map(f => (
                <button key={f.value} type="button" aria-pressed={typeFilter === f.value} onClick={() => setTypeFilter(f.value)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${typeFilter === f.value ? 'bg-primary-light text-primary-dark' : 'bg-warm-50 text-ink-soft hover:text-ink'}`}>
                  {f.label}
                </button>
              ))}
            </div>
            {view === 'month' ? (
              <section aria-label={`Lịch ${periodLabel}`} className="space-y-3">
                <div className="grid grid-cols-7 gap-1 md:gap-2">
                  {WEEKDAYS.map(d => (
                    <div key={d} className={`text-center text-xs font-extrabold py-1 ${d === 'CN' ? 'text-danger' : 'text-ink-soft'}`}>{d}</div>
                  ))}
                </div>
                <div className="space-y-1 md:space-y-2">
                  {monthWeeks.map((week, wi) => (
                    <div key={wi} className="grid grid-cols-7 gap-1 md:gap-2 animate-fade-in" style={{ animationDelay: `${wi * 30}ms`, opacity: 0 }}>
                      {week.map(day => (
                        <DayCell
                          key={fmtKey(day)}
                          day={day}
                          inMonth={isSameMonth(day, anchor)}
                          selected={selectedKey === fmtKey(day)}
                          events={isSameMonth(day, anchor) ? (byDay.get(fmtKey(day)) ?? []) : []}
                          memories={isSameMonth(day, anchor) ? (memoriesByDay.get(fmtKey(day)) ?? []) : []}
                          meds={isSameMonth(day, anchor) ? (medDots[fmtKey(day)] ?? 0) : 0}
                          greetings={isSameMonth(day, anchor) ? (greetingDots[fmtKey(day)]?.sent ?? 0) + (greetingDots[fmtKey(day)]?.received ?? 0) : 0}
                          onPick={k => setSelectedKey(selectedKey === k ? null : k)}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                {/* Chú thích bằng CHỮ, không chỉ bằng màu */}
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs text-ink-soft" aria-label="Chú thích">
                  <li className="flex items-center gap-1.5"><span className="font-bold text-primary-dark">1/10</span> Mùng một âm lịch</li>
                  <li className="flex items-center gap-1.5"><span className="font-bold text-secondary-dark">15</span> Rằm</li>
                  <li className="flex md:hidden items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary" /> Có sự kiện</li>
                  <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-info" /> Có uống thuốc</li>
                  <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-secondary" /> Có lời chúc</li>
                  <li className="flex items-center gap-1.5"><Icon name="image" size={14} /> Có ảnh kỷ niệm</li>
                </ul>
                {monthHasNothing && (
                  <p className="rounded-2xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">
                    {scope === 'mine' ? 'Tháng này bạn chưa có việc riêng nào. Bấm một ngày rồi “Thêm việc cho ngày này”.' : 'Tháng này chưa có ngày đặc biệt hay ảnh nào. Bấm một ngày rồi “Thêm việc cho ngày này” để bắt đầu.'}
                  </p>
                )}
              </section>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
                {yearMonths.map((mDate, mi) => {
                  const mk = format(mDate, 'yyyy-MM')
                  const evs = filteredEvents.filter(e => dayKey(e).startsWith(mk)).sort((a, b) => dayKey(a).localeCompare(dayKey(b)))
                  const isThisMonth = isSameMonth(mDate, new Date())
                  const photos = memoryCountByMonth[mk] ?? 0
                  return (
                    <button
                      key={mk}
                      ref={isThisMonth ? currentMonthRef : undefined}
                      onClick={() => { setView('month'); setAnchor(mDate); setSelectedKey(null) }}
                      aria-label={`Tháng ${format(mDate, 'M')}: ${evs.length} sự kiện${photos ? `, ${photos} ảnh` : ''}`}
                      className={`text-left bg-surface rounded-3xl border p-4 min-h-[9rem] flex flex-col hover:border-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in ${isThisMonth ? 'border-primary' : 'border-border'}`}
                      style={{ animationDelay: `${mi * 30}ms`, opacity: 0 }}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-extrabold text-ink">Tháng {format(mDate, 'M')}</span>
                        <span className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                          {evs.length > 0 && <span className="px-2 py-0.5 rounded-full bg-secondary-light text-secondary-dark">{evs.length} ngày</span>}
                          {photos > 0 && <span className="inline-flex items-center gap-0.5"><Icon name="image" size={14} /> {photos}</span>}
                        </span>
                      </div>
                      {evs.length === 0 && photos === 0 ? (
                        <p className="text-xs text-ink-soft mt-auto">Trống</p>
                      ) : (
                        <ul className="space-y-1 flex-1">
                          {evs.slice(0, 3).map(ev => (
                            <li key={ev.id + dayKey(ev)} className={`text-[11px] font-bold px-2 py-1 rounded-lg truncate ${TYPE_CHIP[ev.event_type]}`}>
                              {dayKey(ev).slice(8, 10)}/{dayKey(ev).slice(5, 7)} · {eventLunarLabel(ev)} — {ev.title}
                            </li>
                          ))}
                          {evs.length > 3 && <li className="text-[11px] font-bold text-ink-soft pl-1">+{evs.length - 3} ngày nữa</li>}
                        </ul>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Cột phải */}
          <div className="space-y-5 min-w-0">
            {view === 'month' && selectedKey && selectedLunar && (() => {
              const d = parseKey(selectedKey)
              const weekday = d.toLocaleDateString('vi-VN', { weekday: 'long' })
              return (
                <section aria-label={`Ngày ${format(d, 'dd/MM/yyyy')}`} className="bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-4">
                  <div>
                    <h2 className="font-display text-xl md:text-2xl font-extrabold text-ink leading-tight">
                      {weekday.charAt(0).toUpperCase() + weekday.slice(1)}, {d.getDate()} tháng {d.getMonth() + 1}
                    </h2>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      Âm lịch: {selectedLunar.lunarDay}/{selectedLunar.lunarMonth}{selectedLunar.isLeapMonth ? ' nhuận' : ''} năm {getCanChiYear(selectedLunar.lunarYear)}
                    </p>
                  </div>
                  <button type="button" onClick={() => navigate(addUrl(selectedKey, scope === 'mine'))}
                    className="w-full min-h-[52px] rounded-2xl border-2 border-dashed border-primary/50 text-[15px] font-extrabold text-primary-dark inline-flex items-center justify-center gap-2 hover:bg-primary-light transition-colors">
                    <Icon name="plus" size={18} /> Thêm việc cho ngày này
                  </button>
                  {selectedEvents.length === 0 && selectedMemories.length === 0 && selectedGreetings === 0 && selectedMeds === 0 && (
                    <p className="rounded-2xl bg-warm-50 px-4 py-5 text-center text-sm text-ink-soft">
                      {scope === 'mine' ? 'Ngày này bạn chưa có việc riêng nào.' : 'Ngày này chưa có sự kiện nào.'}
                    </p>
                  )}
                  {selectedEvents.length > 0 && (
                    <ul className="space-y-2">
                      {selectedEvents.map((ev, i) => (
                        <li key={ev.id} className="animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}><EventRow ev={ev} currentFamilyId={currentFamily?.id} onOpen={() => navigate(`/calendar/event/${ev.id}`)} onDelete={() => setPendingDeleteId(ev.id)} /></li>
                      ))}
                    </ul>
                  )}
                  {selectedMemories.length > 0 && (
                    <ul className="space-y-2">
                      {selectedMemories.map((m, i) => <li key={m.id} className="animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}><MemoryCard memory={m} onClick={() => navigate(`/memories/${m.id}`)} /></li>)}
                    </ul>
                  )}
                  {(selectedGreetings > 0 || selectedMeds > 0) && (
                    <div className="flex flex-wrap gap-2">
                      {selectedGreetings > 0 && (
                        <button onClick={() => navigate('/greetings')} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary-light rounded-full text-xs font-bold text-secondary-dark">
                          <Icon name="mail-heart" size={16} /> {selectedGreetings} lời chúc
                        </button>
                      )}
                      {selectedMeds > 0 && (
                        <button onClick={() => navigate('/health/medications')} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-info-light rounded-full text-xs font-bold text-info-dark">
                          <Icon name="pill" size={16} /> {selectedMeds} lần uống thuốc
                        </button>
                      )}
                    </div>
                  )}
                  <button type="button" onClick={() => quickAddPhoto(selectedKey)} disabled={creatingPhoto}
                    className="w-full min-h-[48px] rounded-2xl border border-border bg-surface text-[15px] font-extrabold text-ink-soft inline-flex items-center justify-center gap-2 hover:border-primary hover:text-primary-dark transition-colors disabled:opacity-60">
                    <Icon name="camera" size={18} /> {creatingPhoto ? 'Đang mở…' : 'Thêm ảnh kỷ niệm'}
                  </button>
                </section>
              )
            })()}

            {/* Sắp tới: 60 ngày tới, KHÔNG phụ thuộc tháng đang xem */}
            <section aria-label="Sắp tới" className="bg-surface border border-border rounded-4xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-extrabold text-ink">Sắp tới</h2>
                <Link to="/calendar/upcoming" className="text-sm font-bold text-primary-dark hover:underline">Xem tất cả</Link>
              </div>
              {upcoming === null ? (
                <div className="space-y-2" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full !rounded-2xl" />)}</div>
              ) : upcoming.length === 0 ? (
                <p className="text-sm text-ink-soft">60 ngày tới chưa có ngày đặc biệt nào.</p>
              ) : (
                <ul className="space-y-2">
                  {upcoming.slice(0, 6).map((ev, i) => (
                    <li key={ev.id + dayKey(ev)} className="animate-slide-right" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                      <button type="button" onClick={() => navigate(`/calendar/event/${ev.id}`)} className="w-full flex items-center gap-3 rounded-2xl bg-warm-50 px-3 py-2.5 text-left hover:brightness-[0.98] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                        <DateBadge ev={ev} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold text-ink truncate">{ev.title}</span>
                          <span className="block text-xs text-ink-soft">{ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until} ngày`}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Nút thêm cố định ở mobile (banner đã cuộn khỏi tầm nhìn) — nằm trên thanh dưới */}
      <button
        onClick={() => navigate(addUrl(selectedKey))}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 sm:hidden z-40 w-14 h-14 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center"
        aria-label="Thêm ngày đặc biệt"
      >
        <Icon name="plus" size={28} />
      </button>

      <ConfirmModal
        open={pendingDeleteId !== null}
        title="Xoá sự kiện"
        message="Xoá sự kiện này? Không thể hoàn tác."
        confirmLabel="Xoá sự kiện"
        danger
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  )
}

/** Ô ngày của lưới tháng: số dương lớn + số âm nhỏ (mùng 1 và rằm tô màu), chip sự kiện đầu, chấm thuốc/lời chúc, ảnh. */
function DayCell({ day, inMonth, selected, events, memories, meds, greetings, onPick }: {
  day: Date
  inMonth: boolean
  selected: boolean
  events: CalendarEvent[]
  memories: RangeMemory[]
  meds: number
  greetings: number
  onPick: (key: string) => void
}) {
  const k = fmtKey(day)
  const l = solarToLunar(day.getFullYear(), day.getMonth() + 1, day.getDate())
  const firstOfLunar = l.lunarDay === 1
  const fullMoon = l.lunarDay === 15
  const today = isToday(day)
  const photo = memories[0] ? (memories[0].thumbnails[0] ?? memories[0].cover_photo_url) : null
  const photoTotal = memories.reduce((s, m) => s + Math.max(1, m.photo_count), 0)
  const label = `${format(day, 'dd/MM/yyyy')}, ${l.lunarDay}/${l.lunarMonth} âm lịch${events.length ? `, ${events.length} sự kiện` : ''}${photoTotal ? `, ${photoTotal} ảnh` : ''}`
  const lunarText = firstOfLunar ? `${l.lunarDay}/${l.lunarMonth}` : String(l.lunarDay)
  // Ô ngoài tháng để trống (giữ chỗ cho lưới) như mẫu.
  if (!inMonth) return <span aria-hidden className="min-h-[58px] md:min-h-[100px]" />
  const lunarTone = selected
    ? `text-on-primary ${firstOfLunar || fullMoon ? 'font-extrabold' : 'font-semibold opacity-80'}`
    : firstOfLunar ? 'text-primary-dark font-extrabold' : fullMoon ? 'text-secondary-dark font-extrabold' : 'text-ink-soft font-semibold'
  return (
    <button
      type="button"
      onClick={() => onPick(k)}
      aria-label={label}
      aria-pressed={selected}
      className={`relative flex flex-col text-left rounded-2xl p-1.5 md:p-2.5 min-h-[58px] md:min-h-[100px] overflow-hidden transition-colors
        ${selected ? 'bg-primary text-on-primary shadow-md' : today ? 'bg-primary-light ring-2 ring-inset ring-primary/40' : 'bg-warm-50 hover:bg-primary-light'}`}
    >
      <span className="flex items-start justify-between gap-1">
        <span className={`font-display text-[15px] md:text-xl font-extrabold leading-none ${selected ? '' : today ? 'text-primary-dark' : 'text-ink'}`}>{day.getDate()}</span>
        {photo && (
          <span className="relative hidden md:block w-9 h-9 flex-shrink-0 rounded-xl overflow-hidden border-2 border-surface bg-primary-light shadow-sm">
            <img src={photo} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
            {photoTotal > 1 && (
              <span className="absolute right-0 bottom-0 min-w-[16px] h-4 px-1 rounded-tl-lg bg-scrim/70 text-[9px] font-extrabold leading-4 text-center text-white">{photoTotal}</span>
            )}
          </span>
        )}
        {photo && <Icon name="image" size={12} className={`md:hidden flex-shrink-0 ${selected ? '' : 'text-primary-dark'}`} />}
      </span>

      {events[0] && (
        <span className="mt-1.5 hidden md:flex items-center gap-1 min-w-0">
          <span className={`flex-1 min-w-0 text-[11px] leading-tight font-bold px-1.5 py-0.5 rounded-md truncate ${TYPE_CHIP[events[0].event_type]}`}>{events[0].title}</span>
          {events.length > 1 && <span className={`flex-shrink-0 text-[10px] font-bold ${selected ? '' : 'text-ink-soft'}`}>+{events.length - 1}</span>}
        </span>
      )}

      <span className="mt-auto pt-1 flex items-end justify-between gap-1">
        <span className={`text-[10px] md:text-xs leading-none tabular-nums ${lunarTone}`}>{lunarText}</span>
        <span className="flex items-center gap-0.5 md:gap-1" aria-hidden>
          {events.length > 0 && <span className={`md:hidden w-1.5 h-1.5 rounded-full ${selected ? 'bg-surface' : 'bg-primary'}`} />}
          {meds > 0 && <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-info ring-1 ring-surface" />}
          {greetings > 0 && <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-secondary ring-1 ring-surface" />}
        </span>
      </span>
    </button>
  )
}

const MONTHS_SHORT = ['Th 1', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7', 'Th 8', 'Th 9', 'Th 10', 'Th 11', 'Th 12']

/** Tiêu đề tháng bấm được: mở bảng chọn năm (‹ năm ›) + 12 tháng để nhảy thẳng tới tháng cần tìm. */
function MonthPicker({ label, anchor, yearMode, onPick, onPickYear }: {
  label: string
  anchor: Date
  yearMode: boolean
  onPick: (d: Date) => void
  onPickYear: (year: number) => void
}) {
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(anchor.getFullYear())
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) setYear(anchor.getFullYear()) }, [open, anchor])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  const now = new Date()
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="dialog" aria-expanded={open} aria-label={`${label} — chọn tháng khác`}
        className="inline-flex items-center gap-1.5 -ml-2 px-2 py-1 rounded-xl hover:bg-primary-light transition-colors">
        <span className="font-display text-xl md:text-[22px] font-extrabold text-ink leading-tight">{label}</span>
        <Icon name="caret-down" size={16} className={`text-primary-dark transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="dialog" aria-label="Chọn tháng" className="absolute left-0 top-full mt-2 z-30 w-[17.5rem] rounded-3xl border-2 border-b-4 border-border bg-surface p-3 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => setYear(y => y - 1)} aria-label="Năm trước" className="w-9 h-9 rounded-full bg-primary-light text-ink flex items-center justify-center hover:bg-primary hover:text-on-primary hover:scale-105 transition-all duration-200"><Icon name="caret-left" size={16} /></button>
            <button type="button" onClick={() => { if (yearMode) { onPickYear(year); setOpen(false) } }} className={`font-display text-lg font-extrabold text-ink px-2 rounded-lg transition-all duration-200 ${yearMode ? 'hover:bg-primary-light hover:scale-105' : 'cursor-default'}`}>
              {year}
            </button>
            <button type="button" onClick={() => setYear(y => y + 1)} aria-label="Năm sau" className="w-9 h-9 rounded-full bg-primary-light text-ink flex items-center justify-center hover:bg-primary hover:text-on-primary hover:scale-105 transition-all duration-200"><Icon name="chevron-right" size={16} /></button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {MONTHS_SHORT.map((m, i) => {
              const on = !yearMode && anchor.getFullYear() === year && anchor.getMonth() === i
              const isNow = now.getFullYear() === year && now.getMonth() === i
              return (
                <button key={m} type="button" onClick={() => { onPick(new Date(year, i, 1)); setOpen(false) }} aria-pressed={on}
                  className={`min-h-[40px] rounded-xl text-sm font-extrabold transition-colors ${on ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))]' : isNow ? 'bg-primary-light text-primary-dark ring-2 ring-inset ring-primary/40' : 'bg-warm-50 text-ink hover:bg-primary-light'}`}>
                  {m}
                </button>
              )
            })}
          </div>
          <button type="button" onClick={() => { onPick(new Date(now.getFullYear(), now.getMonth(), 1)); setOpen(false) }} className="mt-2 w-full min-h-[36px] rounded-xl text-sm font-extrabold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
            Về tháng này
          </button>
        </div>
      )}
    </div>
  )
}

function MemoryCard({ memory, onClick }: { memory: RangeMemory; onClick: () => void }) {
  const src = memory.cover_photo_url ?? memory.thumbnails[0] ?? null
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 bg-warm-50 rounded-2xl p-2.5 text-left hover:brightness-[0.98] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
      {src ? (
        <img src={src} alt="" loading="lazy" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
      ) : (
        <span className="w-12 h-12 rounded-xl bg-primary-light flex items-center justify-center flex-shrink-0 text-primary-dark"><Icon name="image" size={22} /></span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink truncate">{memory.title}</span>
        <span className="block text-xs text-ink-soft">{memory.photo_count} ảnh</span>
      </span>
    </button>
  )
}

/** Hàng sự kiện trong ô "Ngày đang chọn": loại · tên · ngày dương + âm · còn mấy ngày · xoá. */
function EventRow({ ev, currentFamilyId, onOpen, onDelete }: { ev: CalendarEvent; currentFamilyId?: string; onOpen: () => void; onDelete: () => void }) {
  const et = EVENT_TYPES[ev.event_type]
  const holiday = isHolidayEvent(ev)
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border p-3">
      <span className={`inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${TYPE_CHIP[ev.event_type]}`}><Icon name={et.iconName} size={20} /></span>
      <button type="button" onClick={onOpen} className="flex-1 min-w-0 text-left">
        <span className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
          <span className="truncate">{ev.title}</span>
          {ev.is_private && <Icon name="lock" size={14} className="text-ink-soft flex-shrink-0" />}
        </span>
        <span className="block text-xs text-ink-soft">
          {ev.category_name || et.label} · {new Date(`${dayKey(ev)}T00:00:00`).toLocaleDateString('vi-VN')} · {eventLunarLabel(ev)}
          {ev.family_id && ev.family_id !== currentFamilyId && ev.family_name ? ` · ${ev.family_name}` : ''}
        </span>
        <span className={`block text-xs font-bold ${ev.days_until === 0 ? 'text-danger' : 'text-primary-dark'}`}>
          {ev.days_until === 0 ? 'Hôm nay' : ev.days_until < 0 ? `Đã qua ${Math.abs(ev.days_until)} ngày` : `Còn ${ev.days_until} ngày`}
        </span>
      </button>
      {!holiday && (
        <button type="button" onClick={onDelete} aria-label="Xoá sự kiện" className="w-8 h-8 rounded-full flex items-center justify-center text-ink-soft hover:bg-danger-light hover:text-danger hover:scale-110 flex-shrink-0 transition-all duration-150">
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  )
}

/**
 * "Đang tải" theo thiết kế `Lịch tháng — Đang tải`: đúng lưới tháng đang mở (hàng thứ T2…CN, số tuần thật),
 * mỗi ô là khung kem bo 16 với 2 vạch số dương/âm + 1 vạch sự kiện; ô ngoài tháng mờ đi.
 * Cột phải: 2 thẻ (ngày đang chọn, sắp tới) mỗi thẻ 1 tiêu đề + 3 dòng.
 */
function CalendarSkeleton({ weeks, anchor }: { weeks: Date[][]; anchor: Date }) {
  const rows = weeks.length > 0 ? weeks : Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => anchor))
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start" aria-busy="true" aria-label="Đang tải lịch">
      <div className="bg-surface border border-border rounded-4xl p-3 md:p-5 space-y-3">
        <p className="text-xs font-bold text-ink-soft">Đang tải lịch tháng {anchor.getMonth() + 1}…</p>
        <div className="grid grid-cols-7 gap-1 md:gap-2">
          {WEEKDAYS.map(d => (
            <div key={d} className={`text-center text-xs font-extrabold py-1 ${d === 'CN' ? 'text-danger' : 'text-ink-soft'}`}>{d}</div>
          ))}
        </div>
        <div className="space-y-1 md:space-y-2">
          {rows.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-1 md:gap-2">
              {week.map((day, di) => (
                <div key={di} aria-hidden className={`rounded-2xl border border-border bg-warm-50 p-1 md:p-1.5 min-h-[58px] md:min-h-[100px] space-y-1.5 ${isSameMonth(day, anchor) ? '' : 'opacity-40'}`}>
                  <div className="flex justify-between">
                    <Skeleton className="h-3 md:h-4 w-3 md:w-5" />
                    <Skeleton className="h-2.5 md:h-3 w-2 md:w-3" />
                  </div>
                  <Skeleton className="hidden md:block h-3 w-full" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        {[0, 1].map(i => (
          <div key={i} className="bg-surface border border-border rounded-4xl p-5 space-y-3">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        ))}
      </div>
    </div>
  )
}
