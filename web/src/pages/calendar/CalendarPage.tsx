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
import { Badge } from '../../components/Badge'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Icon, IconName } from '../../components/Icon'
import { EVENT_TYPES } from '../../config/constants'
import { solarToLunar } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { cacheGet, cacheSet } from '../../utils/pageCache'

const eventsKey = (fid: string, start: string, end: string) => `cal:ev:${fid}:${start}:${end}`

type ViewMode = 'month' | 'year'
type FamilyFilter = 'family' | 'mine'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const VI_WEEKDAY: Record<number, string> = {
  0: 'Chủ nhật', 1: 'Thứ Hai', 2: 'Thứ Ba',
  3: 'Thứ Tư', 4: 'Thứ Năm', 5: 'Thứ Sáu', 6: 'Thứ Bảy',
}

const STEMS  = ['Canh','Tân','Nhâm','Quý','Giáp','Ất','Bính','Đinh','Mậu','Kỷ']
const BRANCHES = ['Thân','Dậu','Tuất','Hợi','Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi']
const zodiacYear = (ly: number) => `${STEMS[ly % 10]} ${BRANCHES[ly % 12]}`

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

export default function CalendarPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const me = useAuthStore(s => s.user)
  const { currentFamily } = useFamilyStore()
  const firstEventsKey = currentFamily ? eventsKey(currentFamily.id, `${getYear(new Date())}-01-01`, `${getYear(new Date())}-12-31`) : ''
  const [events, setEvents] = useState<CalendarEvent[]>(() => cacheGet<CalendarEvent[]>(firstEventsKey) ?? [])
  const [loading, setLoading] = useState(() => cacheGet(firstEventsKey) === undefined)
  const [view, setView] = useState<ViewMode>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>('family')
  const [memories, setMemories] = useState<RangeMemory[]>([])
  const [medDots, setMedDots] = useState<Record<string, number>>({})
  const [greetingDots, setGreetingDots] = useState<Record<string, { sent: number; received: number }>>({})

  const openedFromParam = useRef(false)
  useEffect(() => {
    const d = searchParams.get('date')
    if (openedFromParam.current || !d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return
    openedFromParam.current = true
    setAnchor(parseKey(d)); setView('month'); setSelectedKey(d)
  }, [searchParams])

  const range = useMemo(() => {
    if (view === 'year') return { start: `${getYear(anchor)}-01-01`, end: `${getYear(anchor)}-12-31` }
    return { start: fmtKey(startOfMonth(anchor)), end: fmtKey(endOfMonth(anchor)) }
  }, [view, anchor])

  const requestSeqRef = useRef(0)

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
    if (cached) { setEvents(cached); setLoading(false) } else setLoading(true)
    calendarService.getAllEvents(currentFamily.id, range.start, range.end)
      .then(r => { if (seq === requestSeqRef.current) { cacheSet(key, r.data.data.events); setEvents(r.data.data.events) } })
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

  const quickAddPhoto = async (date: string) => {
    if (!currentFamily || creatingPhoto) return
    setCreatingPhoto(true)
    try {
      const [y, m, d] = date.split('-')
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${d}/${m}/${y}`, event_date: date, visibility_scope: 'family',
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
    } finally { setDeleting(false) }
  }

  const visible = useMemo(
    () => events.filter(ev => { const k = dayKey(ev); return k >= range.start && k <= range.end })
      .sort((a, b) => dayKey(a).localeCompare(dayKey(b))),
    [events, range],
  )

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>()
    for (const ev of visible) {
      const k = dayKey(ev); const arr = m.get(k)
      if (arr) arr.push(ev); else m.set(k, [ev])
    }
    return m
  }, [visible])

  const memoriesByDay = useMemo(() => {
    const m = new Map<string, RangeMemory[]>()
    for (const mem of memories) {
      const k = (mem.event_date ?? '').slice(0, 10); const arr = m.get(k)
      if (arr) arr.push(mem); else m.set(k, [mem])
    }
    return m
  }, [memories])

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
  const step = (dir: number) => { setNavDir(dir); setSelectedKey(null); setAnchor(a => view === 'year' ? addYears(a, dir) : addMonths(a, dir)) }
  const goToday = () => { setSelectedKey(null); setAnchor(new Date()) }

  const addUrl = (dateKey?: string | null) => `/calendar/add${dateKey ? `?date=${dateKey}` : ''}`

  const selectedDate = selectedKey ? parseKey(selectedKey) : null
  const selectedLunar = selectedKey ? solarToLunar(...(selectedKey.split('-').map(Number) as [number, number, number])) : null
  const selectedEvents = selectedKey ? (byDay.get(selectedKey) ?? []) : []
  const selectedMemories = selectedKey ? (memoriesByDay.get(selectedKey) ?? []) : []
  const selectedGreetings = selectedKey ? (greetingDots[selectedKey]?.sent ?? 0) + (greetingDots[selectedKey]?.received ?? 0) : 0
  const selectedMeds = selectedKey ? (medDots[selectedKey] ?? 0) : 0

  const shortName = me?.name ? (p => p[p.length - 1])(me.name.trim().split(/\s+/)) ?? me.name : '...'

  return (
    <div className="page-container animate-fade-in">

      {/* ── PAGE TITLE ── */}
      <div className="mb-5">
        <h1 className={`font-extrabold text-primary ${isElder ? 'text-3xl' : 'text-2xl'}`}>Lịch gia đình</h1>
        <p className="text-sm text-ink-soft mt-0.5">Chọn một ngày để xem và giao việc. Ai trong nhà cũng xem được.</p>
      </div>

      {loading ? <PageLoader /> : (
        <>
          {/* ── MONTH VIEW ── */}
          {view === 'month' && (
            <div className="flex flex-col xl:flex-row gap-5">

              {/* ── LEFT: CALENDAR CARD ── */}
              <div
                className="flex-1 bg-surface rounded-3xl border border-border/70 p-4 sm:p-5"
                style={{ boxShadow: '5px 5px 0 0 rgba(190,70,20,0.45)' }}
              >
                {/* Calendar header */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {/* Month title */}
                  <h2 className={`font-extrabold text-ink ${isElder ? 'text-xl' : 'text-lg'}`}>
                    Tháng {format(anchor, 'M')}, {getYear(anchor)}
                  </h2>

                  {/* Filter tabs */}
                  <div className="flex bg-warm-100 rounded-full p-0.5">
                    {([['family', 'Cả nhà'], ['mine', 'Việc của tôi']] as [FamilyFilter, string][]).map(([mode, label]) => (
                      <button key={mode} onClick={() => setFamilyFilter(mode)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${familyFilter === mode ? 'bg-primary text-white shadow-sm' : 'text-ink-soft hover:text-ink'}`}>
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Person pill */}
                  <div className="flex items-center gap-1 px-3 py-1.5 bg-warm-100 rounded-full text-xs font-bold text-ink-soft">
                    Bạn là: {shortName}
                  </div>

                  {/* Navigation — pushed right */}
                  <div className="flex items-center gap-1 ml-auto">
                    <button onClick={() => step(-1)} aria-label="Tháng trước"
                      className="w-7 h-7 rounded-full bg-warm-100 hover:bg-primary-light hover:text-primary flex items-center justify-center font-extrabold text-base text-ink-soft transition-colors">
                      ‹
                    </button>
                    <button onClick={() => step(1)} aria-label="Tháng sau"
                      className="w-7 h-7 rounded-full bg-warm-100 hover:bg-primary-light hover:text-primary flex items-center justify-center font-extrabold text-base text-ink-soft transition-colors">
                      ›
                    </button>
                    <button onClick={goToday}
                      className="px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-light rounded-full transition-colors">
                      Hôm nay
                    </button>
                    {/* Back to year view */}
                    <button onClick={() => { setView('year'); setSelectedKey(null) }}
                      className="ml-1 px-3 py-1.5 text-xs font-bold text-ink-soft hover:text-primary hover:bg-primary-light rounded-full transition-colors flex items-center gap-1">
                      <Icon name="layout" size={12} /> Năm
                    </button>
                  </div>
                </div>

                {/* Weekday headers */}
                <div className="grid grid-cols-7 mb-1.5">
                  {WEEKDAYS.map(d => (
                    <div key={d} className="text-center text-[11px] font-extrabold text-muted uppercase py-1.5">{d}</div>
                  ))}
                </div>

                {/* Month grid */}
                <AnimatePresence mode="popLayout" custom={navDir}>
                  <motion.div key={format(anchor, 'yyyy-MM')} custom={navDir}
                    variants={{
                      enter: (d: number) => ({ x: d >= 0 ? '100%' : '-100%', opacity: 0 }),
                      center: { x: 0, opacity: 1 },
                      exit: (d: number) => ({ x: d >= 0 ? '-100%' : '100%', opacity: 0 }),
                    }}
                    initial="enter" animate="center" exit="exit"
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {monthWeeks.map((week, wi) => (
                      <div key={wi} className="grid grid-cols-7 gap-1.5 mb-1.5">
                        {week.map(day => {
                          const k = fmtKey(day)
                          const inMonth = isSameMonth(day, anchor)
                          const evs = inMonth ? (byDay.get(k) ?? []) : []
                          const mems = inMonth ? (memoriesByDay.get(k) ?? []) : []
                          const today = isToday(day)
                          const selected = selectedKey === k
                          const dotCount = evs.length + ((greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0)) + ((medDots[k] ?? 0) > 0 ? 1 : 0)
                          const lunar = inMonth ? solarToLunar(day.getFullYear(), day.getMonth() + 1, day.getDate()) : null

                          return (
                            <button key={k}
                              disabled={!inMonth}
                              onClick={() => inMonth && setSelectedKey(selected ? null : k)}
                              aria-label={inMonth ? `${format(day, 'dd/MM/yyyy')}${evs.length ? `, ${evs.length} sự kiện` : ''}` : undefined}
                              className={`relative text-left rounded-xl p-1.5 flex flex-col justify-between overflow-hidden transition-all duration-150 focus-visible:ring-2 focus-visible:ring-primary/40
                                ${isElder ? 'min-h-[5.5rem]' : 'min-h-[4.25rem] sm:min-h-[5.5rem]'}
                                ${!inMonth ? 'pointer-events-none' : ''}
                                ${selected
                                  ? 'bg-primary shadow-md'
                                  : today
                                    ? 'bg-primary/10 ring-2 ring-primary/30'
                                    : inMonth
                                      ? 'bg-warm-50 hover:bg-warm-100'
                                      : 'bg-transparent opacity-0'}`}
                            >
                              {/* Top row: date + camera icon */}
                              <div className="flex items-start justify-between">
                                <span className={`${isElder ? 'text-lg' : 'text-sm sm:text-base'} font-extrabold leading-none
                                  ${selected ? 'text-white' : today ? 'text-primary' : 'text-ink'}`}>
                                  {inMonth ? day.getDate() : ''}
                                </span>
                                {mems.length > 0 && (
                                  <span className={`text-[11px] leading-none ${selected ? 'opacity-70' : 'opacity-50'}`}>📷</span>
                                )}
                              </div>

                              {/* Bottom row: dots + lunar */}
                              <div>
                                {dotCount > 0 && (
                                  <div className="flex gap-0.5 mb-0.5">
                                    {Array.from({ length: Math.min(dotCount, 3) }).map((_, i) => (
                                      <span key={i} className={`w-1.5 h-1.5 rounded-full ${selected ? 'bg-white/80' : 'bg-primary'}`} />
                                    ))}
                                  </div>
                                )}
                                {lunar && (
                                  <span className={`text-[10px] font-medium leading-none
                                    ${selected ? 'text-white/70' : 'text-muted'}`}>
                                    {lunar.lunarDay === 1 ? `${lunar.lunarDay}/${lunar.lunarMonth}` : lunar.lunarDay}
                                  </span>
                                )}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* ── RIGHT: DAY PANEL ── */}
              <aside className="xl:w-[380px] xl:flex-shrink-0">
                <AnimatePresence mode="wait">
                  {selectedKey && selectedDate ? (
                    <motion.div key={selectedKey}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="bg-surface rounded-3xl border border-border/70 p-5 space-y-4 xl:sticky xl:top-4"
                    >
                      {/* Day heading */}
                      <div>
                        <h2 className={`font-extrabold text-ink leading-tight ${isElder ? 'text-2xl' : 'text-xl'}`}>
                          {VI_WEEKDAY[selectedDate.getDay()]}, {selectedDate.getDate()} tháng {selectedDate.getMonth() + 1}
                        </h2>
                        {selectedLunar && (
                          <p className="text-sm text-muted mt-0.5">
                            Âm lịch: {selectedLunar.lunarDay}/{selectedLunar.lunarMonth} năm {zodiacYear(selectedLunar.lunarYear)}
                          </p>
                        )}
                      </div>

                      {/* Add button — dashed */}
                      <button onClick={() => navigate(addUrl(selectedKey))}
                        className="w-full py-3 rounded-2xl border-2 border-dashed border-primary/60 text-primary text-sm font-bold hover:bg-primary-light transition-colors flex items-center justify-center gap-1.5">
                        <Icon name="plus" size={14} weight="bold" /> Thêm việc cho ngày này
                      </button>

                      {/* Empty state */}
                      {selectedEvents.length === 0 && selectedMemories.length === 0 && selectedGreetings === 0 && selectedMeds === 0 && (
                        <p className="text-sm font-medium text-muted bg-warm-50 rounded-2xl px-4 py-5 text-center">
                          Ngày này chưa có sự kiện nào.
                        </p>
                      )}

                      {/* Event cards */}
                      {selectedEvents.length > 0 && (
                        <div className="space-y-3">
                          {selectedEvents.map(ev => (
                            <DayEventCard key={ev.id} ev={ev}
                              onOpen={() => navigate(`/calendar/event/${ev.id}`)}
                              onDelete={isHolidayEvent(ev) ? undefined : () => setPendingDeleteId(ev.id)}
                              currentFamilyId={currentFamily?.id}
                            />
                          ))}
                        </div>
                      )}

                      {/* Memory cards */}
                      {selectedMemories.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-extrabold text-muted uppercase tracking-wider flex items-center gap-1.5">
                            <Icon name="camera" size={12} /> Ảnh kỷ niệm · {selectedMemories.length}
                          </p>
                          {selectedMemories.map(m => <MemoryCard key={m.id} memory={m} onClick={() => navigate(`/memories/${m.id}`)} />)}
                        </div>
                      )}

                      {/* Greeting & medication badges */}
                      {(selectedGreetings > 0 || selectedMeds > 0) && (
                        <div className="flex flex-wrap gap-2">
                          {selectedGreetings > 0 && (
                            <button onClick={() => navigate('/greetings')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-secondary-light rounded-2xl text-xs font-bold text-secondary-dark">
                              <Icon name="mail-heart" size={13} /> {selectedGreetings} lời chúc
                            </button>
                          )}
                          {selectedMeds > 0 && (
                            <button onClick={() => navigate('/health/medications')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-info-light rounded-2xl text-xs font-bold text-info">
                              <Icon name="bandaids" size={13} /> {selectedMeds} thuốc
                            </button>
                          )}
                        </div>
                      )}

                      {/* Quick photo add */}
                      <button onClick={() => quickAddPhoto(selectedKey)}
                        className="w-full py-2.5 rounded-2xl border border-border/70 text-ink-soft text-sm font-bold hover:bg-warm-50 transition-colors flex items-center justify-center gap-1.5">
                        <Icon name="camera" size={14} /> Thêm ảnh kỷ niệm
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div key="empty"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="hidden xl:flex bg-surface rounded-3xl border border-dashed border-border/70 p-8 items-center justify-center min-h-[200px] text-center"
                    >
                      <div>
                        <div className="w-12 h-12 rounded-2xl bg-primary-light flex items-center justify-center mx-auto mb-3">
                          <Icon name="calendar" size={22} className="text-primary" />
                        </div>
                        <p className="text-sm font-semibold text-muted">Chọn một ngày để xem<br />và thêm sự kiện</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </aside>
            </div>
          )}

          {/* ── MOBILE: day detail below calendar ── */}
          {view === 'month' && selectedKey && selectedDate && (
            <section className="xl:hidden mt-4 space-y-3">
              <div>
                <h2 className="text-lg font-extrabold text-ink">
                  {VI_WEEKDAY[selectedDate.getDay()]}, {selectedDate.getDate()} tháng {selectedDate.getMonth() + 1}
                </h2>
                {selectedLunar && (
                  <p className="text-sm text-muted">Âm lịch: {selectedLunar.lunarDay}/{selectedLunar.lunarMonth}</p>
                )}
              </div>
              <button onClick={() => navigate(addUrl(selectedKey))}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-primary/60 text-primary text-sm font-bold hover:bg-primary-light transition-colors flex items-center justify-center gap-1.5">
                <Icon name="plus" size={14} weight="bold" /> Thêm việc cho ngày này
              </button>
              {selectedEvents.map(ev => (
                <DayEventCard key={ev.id} ev={ev}
                  onOpen={() => navigate(`/calendar/event/${ev.id}`)}
                  onDelete={isHolidayEvent(ev) ? undefined : () => setPendingDeleteId(ev.id)}
                  currentFamilyId={currentFamily?.id}
                />
              ))}
              {selectedMemories.map(m => <MemoryCard key={m.id} memory={m} onClick={() => navigate(`/memories/${m.id}`)} />)}
            </section>
          )}

          {/* ── YEAR VIEW ── */}
          {view === 'year' && (
            <>
              <div className="flex items-center gap-3 mb-4">
                <button onClick={() => step(-1)} className="w-9 h-9 rounded-full bg-warm-100 hover:bg-primary-light hover:text-primary flex items-center justify-center font-extrabold text-xl text-ink-soft transition-colors">‹</button>
                <h2 className="text-xl font-extrabold text-ink">Năm {getYear(anchor)}</h2>
                <button onClick={() => step(1)} className="w-9 h-9 rounded-full bg-warm-100 hover:bg-primary-light hover:text-primary flex items-center justify-center font-extrabold text-xl text-ink-soft transition-colors">›</button>
                <button onClick={goToday} className="px-4 py-2 text-sm font-bold text-primary hover:bg-primary-light rounded-full transition-colors">Hôm nay</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {yearMonths.map(mDate => {
                  const mk = format(mDate, 'yyyy-MM')
                  const evs = events.filter(e => dayKey(e).startsWith(mk)).sort((a, b) => dayKey(a).localeCompare(dayKey(b)))
                  const isThisMonth = isSameMonth(mDate, new Date())
                  const photos = memoryCountByMonth[mk] ?? 0
                  return (
                    <button key={mk} ref={isThisMonth ? currentMonthRef : undefined}
                      onClick={() => { setView('month'); setAnchor(mDate); setSelectedKey(null) }}
                      className={`text-left bg-surface rounded-3xl border p-4 shadow-card hover:shadow-lg hover:-translate-y-0.5 transition-all min-h-[8.5rem] flex flex-col ${isThisMonth ? 'border-primary/50 ring-2 ring-primary/15' : 'border-border/70'}`}>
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
                            <div key={ev.id}
                              className={`text-[11px] font-bold px-2 py-1 rounded-lg truncate ${TYPE_CHIP[ev.event_type]}`}
                              style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}>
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
            </>
          )}
        </>
      )}

      {/* FAB mobile */}
      {!isElder && (
        <button onClick={() => navigate(addUrl(selectedKey))}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 sm:hidden z-40 w-14 h-14 rounded-full bg-primary text-white shadow-lg flex items-center justify-center hover:brightness-110 active:scale-95 transition-[filter,transform]"
          aria-label="Thêm sự kiện">
          <Icon name="plus" size={26} weight="bold" />
        </button>
      )}

      <ConfirmModal
        open={pendingDeleteId !== null}
        title="Xoá sự kiện"
        message="Xoá sự kiện này? Không thể hoàn tác."
        confirmLabel="Xoá sự kiện"
        danger loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  )
}

/** Card sự kiện trong day panel — style Figma */
function DayEventCard({ ev, onOpen, onDelete, currentFamilyId }: {
  ev: CalendarEvent
  onOpen: () => void
  onDelete?: () => void
  currentFamilyId?: string
}) {
  const et = EVENT_TYPES[ev.event_type]
  return (
    <div className="border border-border/70 rounded-2xl overflow-hidden hover:border-primary/30 transition-colors">
      {/* Title row */}
      <div className="px-4 pt-3.5 pb-2 flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-extrabold text-ink text-sm leading-snug flex items-center gap-1.5 flex-wrap">
            {ev.title}
            {ev.is_private && <Icon name="lock" size={12} className="text-muted flex-shrink-0" />}
            {ev.family_id !== currentFamilyId && ev.family_name && (
              <Badge color="gray">{ev.family_name}</Badge>
            )}
          </h3>
          {ev.lunar_month && (
            <p className="text-xs text-muted mt-0.5 flex items-center gap-1">
              <Icon name="yin-yang" size={11} /> Âm lịch: {ev.lunar_day}/{ev.lunar_month}{ev.is_leap_month ? ' (nhuận)' : ''}
            </p>
          )}
        </div>
        <Badge color={ev.days_until === 0 ? 'red' : ev.days_until < 0 ? 'gray' : ev.days_until <= 7 ? 'yellow' : 'blue'}>
          {ev.days_until === 0 ? 'Hôm nay' : ev.days_until < 0 ? `${Math.abs(ev.days_until)} ngày trước` : `Còn ${ev.days_until} ngày`}
        </Badge>
      </div>

      {/* Type tag */}
      <div className="px-4 pb-2">
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${TYPE_CHIP[ev.event_type]}`}
          style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}>
          {ev.category_icon || et.icon} {ev.category_name || et.label}
        </span>
      </div>

      {/* Notes */}
      {ev.notes && (
        <div className="mx-4 mb-3 text-xs text-ink-soft bg-warm-50 rounded-xl px-3 py-2 border border-dashed border-border/60">
          {ev.notes}
        </div>
      )}

      {/* Action row */}
      <div className={`flex gap-2 px-4 pb-3.5 ${onDelete ? '' : ''}`}>
        <button onClick={onOpen}
          className="flex-1 py-2.5 rounded-xl bg-primary text-white text-xs font-extrabold hover:brightness-105 active:scale-[0.98] transition-[filter,transform] flex items-center justify-center gap-1.5">
          <Icon name="check" size={13} weight="bold" /> Xem chi tiết
        </button>
        {onDelete && (
          <button onClick={e => { e.stopPropagation(); onDelete() }}
            aria-label="Xoá sự kiện"
            className="w-10 h-10 rounded-xl bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors flex-shrink-0">
            <Icon name="x" size={15} />
          </button>
        )}
      </div>
    </div>
  )
}

function MemoryCard({ memory, onClick }: { memory: RangeMemory; onClick: () => void }) {
  const src = memory.cover_photo_url ?? memory.thumbnails[0] ?? null
  return (
    <button onClick={onClick}
      className="flex items-center gap-3 bg-warm-50/80 hover:bg-primary-light/40 rounded-2xl border border-border/60 p-3 text-left transition-colors group w-full">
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
    </button>
  )
}
