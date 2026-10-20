import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  addMonths, addYears, eachDayOfInterval, endOfMonth, endOfWeek,
  format, getYear, isSameMonth, isToday, startOfMonth, startOfWeek,
} from 'date-fns'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent, EventType } from '../../services/calendarService'
import { memoryService, RangeMemory } from '../../services/memoryService'
import { greetingService } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Icon, IconName } from '../../components/Icon'
import { EVENT_TYPES } from '../../config/constants'
import { solarToLunar } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'

const eventsKey = (fid: string, start: string, end: string) => `cal:ev:${fid}:${start}:${end}`

type ViewMode = 'month' | 'year'
type CalMode = 'lunar' | 'solar'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Số ngày hiển thị cho 1 ô theo chế độ Âm/Dương — CHỈ số của lịch đang chọn, không kèm lịch kia.
 *  Ở chế độ Âm, ngày mùng 1 hiện dạng `1/<tháng>` để đánh dấu đầu tháng Âm. */
function dayLabel(day: Date, mode: CalMode): string {
  if (mode === 'lunar') {
    const l = solarToLunar(day.getFullYear(), day.getMonth() + 1, day.getDate())
    return l.lunarDay === 1 ? `${l.lunarDay}/${l.lunarMonth}` : String(l.lunarDay)
  }
  return String(day.getDate())
}

// Màu chip theo loại sự kiện — Giỗ=nâu/xám, Sinh nhật=hồng/cam, Lễ=vàng đồng, Kỷ niệm=sage
const TYPE_CHIP: Record<EventType, string> = {
  death_anniversary: 'bg-warm-100 text-ink-soft',
  birthday: 'bg-danger-light text-danger',
  anniversary: 'bg-sage-light text-sage',
  holiday: 'bg-secondary-light text-secondary-dark',
  other: 'bg-primary-light text-primary',
}

const dayKey = (ev: CalendarEvent) => (ev.solar_date ?? '').slice(0, 10)
const fmtKey = (d: Date) => format(d, 'yyyy-MM-dd')
const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const isHolidayEvent = (ev: CalendarEvent) => ev.id.startsWith('holiday:')

/**
 * "Quản lý những ngày đặc biệt": mở ra là xem cả NĂM (12 tháng), bấm một tháng để xem chi tiết tháng.
 * Sự kiện + ngày đặc biệt (8/3, 20/10, Tết…) liệt kê ngay phía trên ô lịch; ảnh kỷ niệm hiện thẳng trên ngày;
 * gõ tay "15/3" hoặc "15/03/2026" để nhảy tới ngày cần tìm.
 */
export default function CalendarPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  // Quay lại tab Lịch: hiện ngay dữ liệu lần trước (nếu có) rồi làm mới ở nền — không bắt chờ vòng xoay.
  const firstEventsKey = currentFamily ? eventsKey(currentFamily.id, `${getYear(new Date())}-01-01`, `${getYear(new Date())}-12-31`) : ''
  const [events, setEvents] = useState<CalendarEvent[]>(() => cacheGet<CalendarEvent[]>(firstEventsKey) ?? [])
  const [loading, setLoading] = useState(() => cacheGet(firstEventsKey) === undefined)
  const [view, setView] = useState<ViewMode>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [calMode, setCalMode] = useState<CalMode>('lunar') // mặc định hiển thị Âm lịch
  const [memories, setMemories] = useState<RangeMemory[]>([])
  // Medication dots: {date: count} — tổng lần uống thuốc của thành viên gia đình theo ngày
  const [medDots, setMedDots] = useState<Record<string, number>>({})
  // Greeting dots: {date: {sent, received}}
  const [greetingDots, setGreetingDots] = useState<Record<string, { sent: number; received: number }>>({})
  const [showAllStrip, setShowAllStrip] = useState(false)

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
    calendarService.getAllEvents(currentFamily.id, range.start, range.end)
      .then(r => { if (seq === requestSeqRef.current) { cacheSet(key, r.data.data.events); setEvents(r.data.data.events) } })
      // Báo lỗi rõ ràng thay vì để lịch hiện TRỐNG TRƠN y hệt như tháng thật sự không có sự kiện.
      .catch(err => {
        if (seq !== requestSeqRef.current) return
        if (!cached) setEvents([])
        toast.error(getFriendlyErrorMessage(err, 'Không tải được sự kiện. Vui lòng thử lại.'))
      })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, range.start, range.end])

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

  const visible = useMemo(
    () => events.filter(ev => { const k = dayKey(ev); return k >= range.start && k <= range.end })
      .sort((a, b) => dayKey(a).localeCompare(dayKey(b))),
    [events, range],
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

  const [navDir, setNavDir] = useState(0)
  const step = (dir: number) => {
    setNavDir(dir)
    setSelectedKey(null)
    setAnchor(a => view === 'year' ? addYears(a, dir) : addMonths(a, dir))
  }

  const goToday = () => { setSelectedKey(null); setAnchor(new Date()) }


  const addUrl = (dateKey?: string | null) => `/calendar/add${dateKey ? `?date=${dateKey}` : ''}`
  const periodLabel = view === 'year' ? `Năm ${getYear(anchor)}` : `Tháng ${format(anchor, 'M · yyyy')}`

  // Dải sự kiện ngay trên ô lịch: tháng → mọi sự kiện + ngày đặc biệt trong tháng; năm → những ngày sắp tới của năm.
  const todayKey = fmtKey(new Date())
  const stripEvents = useMemo(() => {
    if (view === 'month') return visible
    const upcoming = visible.filter(ev => dayKey(ev) >= todayKey)
    return upcoming.length > 0 ? upcoming : visible
  }, [view, visible, todayKey])
  const stripLimit = showAllStrip ? stripEvents.length : 6
  const stripTitle = view === 'month' ? `Trong tháng ${format(anchor, 'M')}` : (getYear(anchor) === new Date().getFullYear() ? 'Sắp tới trong năm' : `Năm ${getYear(anchor)}`)

  const selectedEvents = selectedKey ? (byDay.get(selectedKey) ?? []) : []
  const selectedMemories = selectedKey ? (memoriesByDay.get(selectedKey) ?? []) : []
  const selectedGreetings = selectedKey ? (greetingDots[selectedKey]?.sent ?? 0) + (greetingDots[selectedKey]?.received ?? 0) : 0
  const selectedMeds = selectedKey ? (medDots[selectedKey] ?? 0) : 0

  const iconBtn = `rounded-xl bg-warm-100 hover:bg-primary-light hover:text-primary flex items-center justify-center font-extrabold text-ink-soft active:scale-90 transition-[background-color,color,transform] ${isElder ? 'w-14 h-14 text-2xl' : 'w-11 h-11 text-xl'}`

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="gold"
        icon={<Icon name="calendar" size={26} />}
        eyebrow="Gìn giữ truyền thống"
        title="Quản lý những ngày đặc biệt"
        subtitle="Sinh nhật, ngày giỗ, lễ Tết và ảnh kỷ niệm — tất cả ở một nơi"
        actions={
          <>
            <Button variant="outline" size={isElder ? 'md' : 'sm'} onClick={() => navigate('/calendar/search')} className="!bg-white/15 !border-white/40 !text-white hover:!bg-white/25">
              <Icon name="search" size={14} /> Tìm
            </Button>
            <Button size={isElder ? 'md' : 'sm'} onClick={() => navigate(addUrl(selectedKey))} className="!bg-white !text-secondary-dark hover:!brightness-100 hover:!bg-white">
              <Icon name="plus" size={14} weight="bold" /> Thêm ngày đặc biệt
            </Button>
          </>
        }
      />

      {/* Thanh điều khiển: quay về Năm · đổi kỳ · nhảy tới ngày · Âm/Dương */}
      <div className="bg-surface rounded-2xl border border-border/70 shadow-sm p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {view === 'month' && (
            <button
              onClick={() => { setView('year'); setSelectedKey(null) }}
              className={`inline-flex items-center gap-1 rounded-xl font-bold text-primary hover:bg-primary-light active:scale-95 transition-[background-color,transform] ${isElder ? 'px-4 h-12 text-base' : 'px-3 h-10 text-sm'}`}
            >
              <Icon name="arrow-left" size={14} weight="bold" /> Năm {getYear(anchor)}
            </button>
          )}
          <button onClick={() => step(-1)} aria-label="Trước" className={iconBtn}>‹</button>
          <p className={`font-extrabold text-ink capitalize tracking-tight text-center ${isElder ? 'text-lg min-w-[10rem]' : 'text-base sm:text-lg min-w-[8.5rem]'}`}>{periodLabel}</p>
          <button onClick={() => step(1)} aria-label="Sau" className={iconBtn}>›</button>
          <button onClick={goToday} className={`rounded-xl font-bold text-primary hover:bg-primary-light active:scale-95 transition-[background-color,transform] ${isElder ? 'px-4 h-12 text-base' : 'px-3 h-10 text-sm'}`}>
            Hôm nay
          </button>

          {view === 'month' && (
            <div className="flex bg-warm-100 rounded-2xl p-1 ml-auto">
              {([['lunar', 'moon', 'Âm'], ['solar', 'sun', 'Dương']] as [CalMode, IconName, string][]).map(([m, icon, label]) => (
                <button
                  key={m}
                  onClick={() => setCalMode(m)}
                  className={`rounded-xl font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] inline-flex items-center gap-1.5 ${isElder ? 'px-4 py-3 text-base' : 'px-3.5 py-2 text-sm'} ${calMode === m ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
                >
                  <Icon name={icon} size={isElder ? 16 : 14} /> {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Icon name="calendar" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
            <input
              type="date"
              aria-label="Nhảy tới ngày"
              className={`w-full rounded-xl border border-border bg-surface pl-10 pr-3.5 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 ${isElder ? 'h-12 text-base' : 'h-10 text-sm'}`}
              onChange={e => {
                const v = e.target.value
                if (!v) return
                const [y, m, d] = v.split('-').map(Number)
                setView('month'); setAnchor(new Date(y, m - 1, d)); setSelectedKey(v)
              }}
            />
          </div>
          <span className={`text-sm font-semibold text-muted ${isElder ? 'text-base' : ''}`}>Nhảy tới ngày</span>
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <>
          {/* Sự kiện + ngày đặc biệt — ngay trên ô lịch */}
          <section aria-label={stripTitle} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-ink">{stripTitle} · {stripEvents.length}</h2>
              {stripEvents.length > 6 && (
                <button onClick={() => setShowAllStrip(v => !v)} className="text-sm font-bold text-primary hover:text-primary-dark px-1 py-1">
                  {showAllStrip ? 'Thu gọn' : 'Xem hết'}
                </button>
              )}
            </div>
            {stripEvents.length === 0 ? (
              <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted">Chưa có ngày đặc biệt nào ở đây.</p>
                <Button size="sm" onClick={() => navigate(addUrl(selectedKey))}><Icon name="plus" size={14} weight="bold" /> Thêm ngày đặc biệt</Button>
              </Card>
            ) : (
              <div className="relative flex flex-col">
                <div className="absolute left-[31px] top-5 bottom-5 w-0.5 bg-border/40 rounded-full pointer-events-none" />
                {stripEvents.slice(0, stripLimit).map(ev => (
                  <StripItem key={ev.id + dayKey(ev)} ev={ev} onOpen={() => navigate(`/calendar/event/${ev.id}`)} onPick={() => { setAnchor(parseKey(dayKey(ev))); setView('month'); setSelectedKey(dayKey(ev)) }} />
                ))}
              </div>
            )}
          </section>

          {/* ── VIEW: THÁNG — 2-col on lg+ ── */}
          {view === 'month' && (
            <div className="flex flex-col lg:flex-row gap-4">
            <Card padding="sm" className="bg-surface flex-1 overflow-hidden">
              <div className="grid grid-cols-7 mb-1">
                {WEEKDAYS.map(d => (
                  <div key={d} className="text-center text-xs font-extrabold text-muted uppercase py-2">{d}</div>
                ))}
              </div>
              <AnimatePresence mode="popLayout" custom={navDir}>
              <motion.div key={format(anchor, 'yyyy-MM')} custom={navDir}
                variants={{
                  enter: (d: number) => ({ x: d >= 0 ? '100%' : '-100%', opacity: 0 }),
                  center: { x: 0, opacity: 1 },
                  exit: (d: number) => ({ x: d >= 0 ? '-100%' : '100%', opacity: 0 }),
                }}
                initial="enter" animate="center" exit="exit"
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-1"
              >
                {monthWeeks.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 gap-1">
                    {week.map(day => {
                      const k = fmtKey(day)
                      const inMonth = isSameMonth(day, anchor)
                      const evs = inMonth ? (byDay.get(k) ?? []) : []
                      const mems = inMonth ? (memoriesByDay.get(k) ?? []) : []
                      const photo = mems[0] ? (mems[0].thumbnails[0] ?? mems[0].cover_photo_url) : null
                      const photoTotal = mems.reduce((s, m) => s + Math.max(1, m.photo_count), 0)
                      const today = isToday(day)
                      const selected = selectedKey === k
                      const hasHoliday = evs.some(ev => ev.event_type === 'holiday')
                      const greetN = (greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0)
                      return (
                        <button
                          key={k}
                          onClick={() => setSelectedKey(selected ? null : k)}
                          aria-label={`${format(day, 'dd/MM/yyyy')}${evs.length ? `, ${evs.length} sự kiện` : ''}${photoTotal ? `, ${photoTotal} ảnh` : ''}`}
                          className={`relative text-left rounded-2xl border p-1.5 min-h-[4.75rem] sm:min-h-[6rem] overflow-hidden transition-[border-color,box-shadow,background-color] hover:border-primary/40
                            ${selected ? 'border-primary ring-2 ring-primary/30' : today ? 'border-primary/40 bg-primary-light/40' : 'border-border/50'}
                            ${inMonth ? 'bg-surface' : 'bg-warm-50/40'}`}
                        >
                          {hasHoliday && <Icon name="confetti" size={12} className="absolute top-1 right-1.5 text-secondary" />}
                          {inMonth && ((medDots[k] ?? 0) > 0 || greetN > 0) && (
                            <div className="absolute top-0.5 left-0.5 flex items-center gap-0.5">
                              {(medDots[k] ?? 0) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-info/70 flex-shrink-0" title={`${medDots[k]} lần uống thuốc`} />}
                              {greetN > 0 && <span className="w-1.5 h-1.5 rounded-full bg-secondary/70 flex-shrink-0" title="Lời chúc" />}
                            </div>
                          )}
                          <span
                            className={`inline-flex items-center justify-center text-sm font-extrabold rounded-full transition-colors ${
                              today ? 'bg-primary text-white w-6 h-6' : inMonth ? 'text-ink' : 'text-ink-faint/40'
                            }`}
                          >
                            {dayLabel(day, calMode)}
                          </span>
                          <div className="mt-1 space-y-0.5">
                            {evs.slice(0, photo ? 1 : 2).map(ev => (
                              <div
                                key={ev.id}
                                className={`text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded truncate ${TYPE_CHIP[ev.event_type]}`}
                                style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}
                              >
                                {(ev.category_icon || EVENT_TYPES[ev.event_type].icon)} {ev.title}
                              </div>
                            ))}
                            {evs.length > (photo ? 1 : 2) && <div className="text-[10px] font-bold text-muted pl-1">+{evs.length - (photo ? 1 : 2)} nữa</div>}
                          </div>
                          {photo && (
                            <span className="absolute right-1 bottom-1 w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden border-2 border-white shadow-sm bg-primary-light">
                              <img src={photo} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                              {photoTotal > 1 && (
                                <span className="absolute right-0 bottom-0 min-w-[14px] h-[14px] px-0.5 rounded-tl-md bg-black/60 text-white text-[9px] font-extrabold flex items-center justify-center">{photoTotal}</span>
                              )}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </motion.div>
              </AnimatePresence>
            </Card>

            {/* Day detail panel — sticky on desktop */}
            <aside className="lg:w-[320px] lg:flex-shrink-0">
              <AnimatePresence mode="wait">
              {selectedKey ? (
                <motion.div key={selectedKey}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="bg-surface rounded-3xl border border-border/70 shadow-sm p-4 space-y-3 lg:sticky lg:top-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className={`font-extrabold text-ink ${isElder ? 'text-base' : 'text-sm'}`}>
                      {format(parseKey(selectedKey), 'dd/MM/yyyy')}
                      <span className="ml-2 text-xs font-medium text-muted">
                        {(() => { const l = solarToLunar(...(selectedKey.split('-').map(Number) as [number, number, number])); return `AL ${l.lunarDay}/${l.lunarMonth}` })()}
                      </span>
                    </h2>
                    <div className="flex gap-1.5 flex-wrap">
                      <Button size="sm" onClick={() => navigate(addUrl(selectedKey))}>
                        <Icon name="plus" size={13} weight="bold" /> Thêm
                      </Button>
                      <Button size="sm" variant="outline" loading={creatingPhoto} onClick={() => quickAddPhoto(selectedKey)}>
                        <Icon name="camera" size={13} /> Ảnh
                      </Button>
                    </div>
                  </div>

                  {selectedEvents.length === 0 && selectedMemories.length === 0 && selectedGreetings === 0 && selectedMeds === 0 && (
                    <p className="text-sm font-medium text-muted bg-warm-50 rounded-2xl px-3 py-4 text-center">Ngày này trống. Thêm ngày đặc biệt nhé!</p>
                  )}

                  {selectedEvents.length > 0 && (
                    <div className="space-y-2">
                      {selectedEvents.map(ev => (
                        <EventCard key={ev.id} ev={ev} currentFamilyId={currentFamily?.id} onDelete={setPendingDeleteId} onOpen={id => navigate(`/calendar/event/${id}`)} />
                      ))}
                    </div>
                  )}

                  {selectedMemories.length > 0 && (
                    <div className="space-y-2">
                      <p className="eyebrow flex items-center gap-1.5"><Icon name="camera" size={13} /> Ảnh · {selectedMemories.length}</p>
                      {selectedMemories.map(m => <MemoryCard key={m.id} memory={m} onClick={() => navigate(`/memories/${m.id}`)} />)}
                    </div>
                  )}

                  {(selectedGreetings > 0 || selectedMeds > 0) && (
                    <div className="flex flex-wrap gap-2">
                      {selectedGreetings > 0 && (
                        <button onClick={() => navigate('/greetings')} className="inline-flex items-center gap-1.5 px-3 py-2 bg-secondary-light rounded-2xl text-xs font-bold text-secondary-dark">
                          <Icon name="mail-heart" size={13} /> {selectedGreetings} lời chúc
                        </button>
                      )}
                      {selectedMeds > 0 && (
                        <button onClick={() => navigate('/health/medications')} className="inline-flex items-center gap-1.5 px-3 py-2 bg-info-light rounded-2xl text-xs font-bold text-info">
                          <Icon name="bandaids" size={13} /> {selectedMeds} thuốc
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div key="empty"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="hidden lg:flex bg-surface rounded-3xl border border-border/70 p-6 items-center justify-center h-40 text-center"
                >
                  <p className="text-sm text-muted">Chọn một ngày để xem chi tiết</p>
                </motion.div>
              )}
              </AnimatePresence>
            </aside>
            </div>
          )}

          {/* ── VIEW: NĂM ── */}
          {view === 'year' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {yearMonths.map(mDate => {
                const mk = format(mDate, 'yyyy-MM')
                const evs = events.filter(e => dayKey(e).startsWith(mk)).sort((a, b) => dayKey(a).localeCompare(dayKey(b)))
                const isThisMonth = isSameMonth(mDate, new Date())
                const photos = memoryCountByMonth[mk] ?? 0
                return (
                  <button
                    key={mk}
                    ref={isThisMonth ? currentMonthRef : undefined}
                    onClick={() => { setView('month'); setAnchor(mDate); setSelectedKey(null) }}
                    aria-label={`Tháng ${format(mDate, 'M')}: ${evs.length} sự kiện${photos ? `, ${photos} ảnh` : ''}`}
                    className={`text-left bg-surface rounded-3xl border p-4 shadow-card hover-lift min-h-[8.5rem] flex flex-col ${isThisMonth ? 'border-primary/50 ring-2 ring-primary/15' : 'border-border/70'}`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-extrabold text-ink">Tháng {format(mDate, 'M')}</span>
                      <div className="flex items-center gap-1">
                        {evs.length > 0 && <Badge color="yellow">{evs.length}</Badge>}
                        {photos > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-danger-light text-danger text-[10px] font-bold">
                            <Icon name="camera" size={10} /> {photos}
                          </span>
                        )}
                      </div>
                    </div>
                    {evs.length === 0 && photos === 0 ? (
                      <p className="text-xs font-medium text-ink-faint/70 mt-auto">Trống</p>
                    ) : (
                      <div className="space-y-1 flex-1">
                        {evs.slice(0, 3).map(ev => (
                          <div
                            key={ev.id}
                            className={`text-[11px] font-bold px-2 py-1 rounded-lg truncate ${TYPE_CHIP[ev.event_type]}`}
                            style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}
                          >
                            <span className="opacity-70">{dayKey(ev).slice(8, 10)}/{dayKey(ev).slice(5, 7)}</span> {ev.title}
                          </div>
                        ))}
                        {evs.length > 3 && <p className="text-[11px] font-bold text-muted pl-1">+{evs.length - 3} nữa</p>}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {/* Mobile day detail — shows below calendar on small screens */}
          {view === 'month' && selectedKey && (
            <section className="lg:hidden space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-ink">
                  {format(parseKey(selectedKey), 'dd/MM/yyyy')}
                  <span className="ml-2 text-xs font-medium text-muted">
                    {(() => { const l = solarToLunar(...(selectedKey.split('-').map(Number) as [number, number, number])); return `AL ${l.lunarDay}/${l.lunarMonth}` })()}
                  </span>
                </h2>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => navigate(addUrl(selectedKey))}><Icon name="plus" size={13} weight="bold" /> Thêm</Button>
                  <Button size="sm" variant="outline" loading={creatingPhoto} onClick={() => quickAddPhoto(selectedKey)}><Icon name="camera" size={13} /> Ảnh</Button>
                </div>
              </div>
              {selectedEvents.length === 0 && selectedMemories.length === 0 && selectedGreetings === 0 && selectedMeds === 0 && (
                <p className="text-sm font-medium text-muted bg-warm-50 rounded-2xl px-4 py-4 text-center">Ngày này trống.</p>
              )}
              {selectedEvents.map(ev => (
                <EventCard key={ev.id} ev={ev} currentFamilyId={currentFamily?.id} onDelete={setPendingDeleteId} onOpen={id => navigate(`/calendar/event/${id}`)} />
              ))}
              {selectedMemories.map(m => <MemoryCard key={m.id} memory={m} onClick={() => navigate(`/memories/${m.id}`)} />)}
            </section>
          )}
        </>
      )}

      {/* FAB mobile — nút Thêm cố định góc dưới phải khi màn nhỏ (header bị cuộn khỏi tầm nhìn) */}
      {!isElder && (
        <button
          onClick={() => navigate(addUrl(selectedKey))}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 sm:hidden z-40 w-14 h-14 rounded-full bg-primary text-white shadow-lg flex items-center justify-center hover:brightness-110 active:scale-95 transition-[filter,transform]"
          aria-label="Thêm ngày đặc biệt"
        >
          <Icon name="plus" size={26} weight="bold" />
        </button>
      )}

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

/** Một dòng trong dải "sắp tới / trong tháng": ngày · tên · còn mấy ngày. Bấm tên mở chi tiết, bấm ngày nhảy tới ô lịch. */
function StripItem({ ev, onOpen, onPick }: { ev: CalendarEvent; onOpen: () => void; onPick: () => void }) {
  const holiday = isHolidayEvent(ev)
  const k = dayKey(ev)
  const left = ev.days_until
  const isToday = left === 0
  return (
    <div className="relative flex items-center gap-3 py-1.5 z-10">
      {/* Date node — timeline anchor */}
      <button
        onClick={onPick}
        aria-label={`Xem ngày ${k.slice(8, 10)}/${k.slice(5, 7)} trên lịch`}
        className={`w-[62px] h-[62px] flex-shrink-0 flex flex-col items-center justify-center rounded-2xl shadow-sm z-10
          ${holiday ? 'bg-secondary-light text-secondary-dark' : isToday ? 'bg-primary text-white' : 'bg-primary-light text-primary'}`}
      >
        <span className="text-lg font-black leading-none">{k.slice(8, 10)}</span>
        <span className="text-[11px] font-bold mt-0.5">Th{Number(k.slice(5, 7))}</span>
      </button>
      {/* Content card */}
      <button
        onClick={onOpen}
        className={`flex-1 min-w-0 text-left px-3.5 py-2.5 rounded-2xl border transition-colors hover:bg-warm-50 active:scale-[0.98]
          ${holiday ? 'bg-secondary-light/40 border-secondary/20' : 'bg-surface border-border/70'}`}
      >
        <p className="text-sm font-bold text-ink truncate flex items-center gap-1.5">
          {holiday && <Icon name="confetti" size={13} className="text-secondary flex-shrink-0" />}
          <span className="truncate">{ev.title}</span>
        </p>
        <p className="text-xs font-medium text-ink-soft mt-0.5">
          {left === 0
            ? <span className="font-bold text-danger">Hôm nay</span>
            : left > 0
              ? <span className="font-bold text-primary">Còn {left} ngày</span>
              : <span>Đã qua {Math.abs(left)} ngày</span>
          }
          {holiday ? ' · Ngày đặc biệt chung' : ''}
        </p>
      </button>
    </div>
  )
}

function MemoryCard({ memory, onClick }: { memory: RangeMemory; onClick: () => void }) {
  const src = memory.cover_photo_url ?? memory.thumbnails[0] ?? null
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 bg-warm-50/80 hover:bg-primary-light/40 rounded-2xl border border-border/60 p-3 text-left transition-colors group"
    >
      {src ? (
        <img src={src} alt="" loading="lazy" className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
      ) : (
        <div className="w-14 h-14 rounded-xl bg-primary-light flex items-center justify-center flex-shrink-0">
          <Icon name="image" size={22} className="text-primary/50" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold text-sm text-ink group-hover:text-primary truncate transition-colors">{memory.title}</p>
        {memory.photo_count > 0 && (
          <p className="text-xs text-ink-soft mt-0.5 flex items-center gap-1">
            <Icon name="image" size={11} /> {memory.photo_count} ảnh
          </p>
        )}
      </div>
      {memory.thumbnails.length > 1 && (
        <div className="hidden sm:flex -space-x-2 flex-shrink-0">
          {memory.thumbnails.slice(1, 3).map((t, i) => (
            <img key={i} src={t} alt="" loading="lazy" className="w-9 h-9 rounded-lg object-cover border-2 border-white" />
          ))}
        </div>
      )}
    </button>
  )
}

function EventCard({ ev, currentFamilyId, onDelete, onOpen }: { ev: CalendarEvent; currentFamilyId?: string; onDelete: (id: string) => void; onOpen: (id: string) => void }) {
  const et = EVENT_TYPES[ev.event_type]
  const isHoliday = isHolidayEvent(ev)
  return (
    <div
      onClick={() => onOpen(ev.id)}
      className="bg-surface rounded-3xl border border-border/70 p-4 md:p-5 shadow-card hover:border-primary/20 flex items-start gap-4 hover-lift cursor-pointer"
    >
      <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-secondary-light/60 flex items-center justify-center text-2xl md:text-3xl flex-shrink-0">
        {ev.category_icon || et.icon}
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-extrabold text-ink text-base md:text-lg leading-snug flex items-center gap-2 flex-wrap">
            {ev.title}{ev.is_private && <Icon name="lock" size={14} className="text-muted" />}
            {ev.family_id !== currentFamilyId && ev.family_name && (
              <Badge color="gray">{ev.family_name}</Badge>
            )}
          </h3>
          <Badge color={ev.days_until === 0 ? 'red' : ev.days_until < 0 ? 'gray' : ev.days_until <= 7 ? 'yellow' : 'blue'}>
            {ev.days_until === 0
              ? 'Hôm nay'
              : ev.days_until < 0
                ? `Đã qua ${Math.abs(ev.days_until)} ngày`
                : `Còn ${ev.days_until} ngày`}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-muted">
          {(ev.category_name || ev.event_type !== 'other') && <><span className="text-primary">{ev.category_name || et.label}</span><span>•</span></>}
          <span>{new Date(ev.solar_date).toLocaleDateString('vi-VN')}</span>
          {ev.lunar_month && <><span>•</span><span className="inline-flex items-center gap-1"><Icon name="yin-yang" size={13} /> Âm {ev.lunar_day}/{ev.lunar_month}{ev.is_leap_month ? ' (nhuận)' : ''}</span></>}
        </div>
        {ev.notes && (
          <p className="text-xs text-ink-soft bg-warm-50 p-2.5 rounded-xl border border-dashed border-border/60 mt-2 leading-relaxed">
            {ev.notes}
          </p>
        )}
      </div>
      {!isHoliday && (
        <button
          onClick={e => { e.stopPropagation(); onDelete(ev.id) }}
          aria-label="Xoá sự kiện"
          className="w-9 h-9 rounded-lg bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors duration-200 flex-shrink-0 font-bold"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  )
}
