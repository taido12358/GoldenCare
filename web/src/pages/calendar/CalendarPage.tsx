import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  addMonths, addWeeks, addYears, eachDayOfInterval, endOfMonth, endOfWeek,
  format, getYear, isSameMonth, isToday, startOfMonth, startOfWeek,
} from 'date-fns'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent, EventType } from '../../services/calendarService'
import { memoryService, Memory } from '../../services/memoryService'
import { greetingService } from '../../services/greetingService'
import { Button } from '../../components/Button'
import { Badge } from '../../components/Badge'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Icon, IconName } from '../../components/Icon'
import { EVENT_TYPES } from '../../config/constants'
import { solarToLunar } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

type ViewMode = 'week' | 'month' | 'year'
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

export default function CalendarPage() {
  const navigate = useNavigate()
  // Ông bà (role: elder) cũng vào được trang này qua menu "Lịch" — QA phản hồi cụm nút đầu trang
  // (Tìm/Sắp tới/Thêm sự kiện + Âm-Dương + Tuần/Tháng/Năm) quá dày, dễ bấm nhầm với người lớn
  // tuổi. Với elder: nới khoảng cách + phóng to nút, không bớt chức năng.
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const { currentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<ViewMode>('month')
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [calMode, setCalMode] = useState<CalMode>('lunar') // mặc định hiển thị Âm lịch
  // Memory dots: {date: count} cho tháng/tuần đang xem
  const [memoryDots, setMemoryDots] = useState<Record<string, number>>({})
  // Medication dots: {date: count} — tổng lần uống thuốc của thành viên gia đình theo ngày
  const [medDots, setMedDots] = useState<Record<string, number>>({})
  // Greeting dots: {date: {sent, received}}
  const [greetingDots, setGreetingDots] = useState<Record<string, { sent: number; received: number }>>({})
  // Kỷ niệm của ngày đang chọn — hiển thị bên dưới danh sách sự kiện
  const [selectedDayMemories, setSelectedDayMemories] = useState<Memory[]>([])
  // Toàn bộ kỷ niệm trong kỳ đang xem (month/week) — để hiển thị trong list + view tuần
  const [periodMemories, setPeriodMemories] = useState<Memory[]>([])

  // Khoảng thời gian đang xem (dạng key 'yyyy-MM-dd')
  const range = useMemo(() => {
    if (view === 'week') {
      return { start: fmtKey(startOfWeek(anchor, { weekStartsOn: 1 })), end: fmtKey(endOfWeek(anchor, { weekStartsOn: 1 })) }
    }
    if (view === 'year') {
      return { start: `${getYear(anchor)}-01-01`, end: `${getYear(anchor)}-12-31` }
    }
    return { start: fmtKey(startOfMonth(anchor)), end: fmtKey(endOfMonth(anchor)) }
  }, [view, anchor])

  // Bỏ qua phản hồi cũ hơn nếu đã có phản hồi mới hơn về trước — chuyển tháng/tuần liên tục trước
  // đây có thể khiến kết quả của khoảng thời gian CŨ hiện đè lên khoảng MỚI.
  const requestSeqRef = useRef(0)

  // Tải memory dots khi range thay đổi (song song với events)
  useEffect(() => {
    if (!currentFamily) return
    memoryService.getCalendarDots(currentFamily.id, range.start, range.end)
      .then(r => setMemoryDots(r.data.data.dots))
      .catch(() => {})
  }, [currentFamily, range.start, range.end])

  // Tải medication dots — tổng lịch thuốc của thành viên gia đình theo ngày
  useEffect(() => {
    if (!currentFamily) return
    calendarService.getMedicationDots(currentFamily.id, range.start, range.end)
      .then(r => setMedDots(r.data.data.dots))
      .catch(() => {})
  }, [currentFamily, range.start, range.end])

  // Tải greeting dots — lời chúc gửi/nhận của người dùng theo ngày
  useEffect(() => {
    greetingService.getCalendarDots(range.start, range.end)
      .then(r => setGreetingDots(r.data.data.dots))
      .catch(() => {})
  }, [range.start, range.end])

  // Tải kỷ niệm của ngày đang chọn
  useEffect(() => {
    if (!currentFamily || !selectedKey) { setSelectedDayMemories([]); return }
    const month = selectedKey.slice(0, 7) // YYYY-MM
    memoryService.getMemories(currentFamily.id, 1, 20, month)
      .then(r => {
        const dayMemories = r.data.data.memories.filter(m => m.event_date === selectedKey)
        setSelectedDayMemories(dayMemories)
      })
      .catch(() => setSelectedDayMemories([]))
  }, [currentFamily, selectedKey])

  // Tải toàn bộ kỷ niệm trong kỳ đang xem (month/week) — dùng cho list + view tuần
  useEffect(() => {
    if (!currentFamily || view === 'year') { setPeriodMemories([]); return }
    const m1 = range.start.slice(0, 7)
    const m2 = range.end.slice(0, 7)
    const months = m1 === m2 ? [m1] : [m1, m2]
    Promise.all(months.map(m =>
      memoryService.getMemories(currentFamily.id, 1, 50, m, 'oldest').then(r => r.data.data.memories)
    ))
      .then(results => setPeriodMemories(results.flat()))
      .catch(() => setPeriodMemories([]))
  }, [currentFamily, range.start, range.end, view])

  useEffect(() => {
    if (!currentFamily) { setLoading(false); return }
    const seq = ++requestSeqRef.current
    setLoading(true)
    calendarService.getAllEvents(currentFamily.id, range.start, range.end)
      .then(r => { if (seq === requestSeqRef.current) setEvents(r.data.data.events) })
      // Bug thật: trước đây lỗi bị nuốt hoàn toàn, không báo gì — lịch hiện ra TRỐNG TRƠN cho
      // tháng/tuần mới y hệt như tháng đó thật sự không có sự kiện nào, không có cách nào phân biệt
      // với lỗi tải dữ liệu thật. Báo lỗi rõ ràng bằng toast thay vì âm thầm hiện lịch rỗng sai.
      .catch(err => {
        if (seq !== requestSeqRef.current) return
        setEvents([])
        toast.error(getFriendlyErrorMessage(err, 'Không tải được sự kiện. Vui lòng thử lại.'))
      })
      .finally(() => { if (seq === requestSeqRef.current) setLoading(false) })
  }, [currentFamily, range.start, range.end])

  // Bug thật: trước đây dùng `confirm()` gốc trình duyệt — không đồng bộ với mọi xác nhận xoá khác
  // trong app (đều dùng `ConfirmModal`), và chặn hoàn toàn tương tác trình duyệt cho tới khi tự đóng
  // — phát hiện khi test tay qua Chrome ở MemoryDetailPage.tsx (cùng lớp lỗi), sửa luôn ở đây.
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const handleDelete = (id: string) => setPendingDeleteId(id)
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

  // Kỷ niệm nhóm theo ngày (dùng cho week view + list)
  const memoryByDay = useMemo(() => {
    const m = new Map<string, Memory[]>()
    for (const mem of periodMemories) {
      const k = (mem.event_date ?? '').slice(0, 10)
      if (!k || k < range.start || k > range.end) continue
      const arr = m.get(k); if (arr) arr.push(mem); else m.set(k, [mem])
    }
    return m
  }, [periodMemories, range.start, range.end])

  // Tổng kỷ niệm theo tháng (dùng cho year view — từ memoryDots)
  const yearMemoryCount = useMemo(() => {
    const acc: Record<string, number> = {}
    for (const [date, count] of Object.entries(memoryDots)) {
      const mk = date.slice(0, 7)
      acc[mk] = (acc[mk] ?? 0) + count
    }
    return acc
  }, [memoryDots])

  // Tổng lịch thuốc theo tháng (dùng cho year view)
  const yearMedCount = useMemo(() => {
    const acc: Record<string, number> = {}
    for (const [date, count] of Object.entries(medDots)) {
      const mk = date.slice(0, 7)
      acc[mk] = (acc[mk] ?? 0) + count
    }
    return acc
  }, [medDots])

  // Tổng lời chúc theo tháng (dùng cho year view)
  const yearGreetingCount = useMemo(() => {
    const acc: Record<string, number> = {}
    for (const [date, g] of Object.entries(greetingDots)) {
      const mk = date.slice(0, 7)
      acc[mk] = (acc[mk] ?? 0) + g.sent + g.received
    }
    return acc
  }, [greetingDots])

  // Kỷ niệm trong kỳ đã lọc theo range (dùng cho danh sách dưới)
  const periodMemoriesInRange = useMemo(() =>
    periodMemories.filter(m => {
      const k = (m.event_date ?? '').slice(0, 10)
      return k >= range.start && k <= range.end
    })
  , [periodMemories, range.start, range.end])

  const stats = useMemo(() => {
    const byType = {} as Record<EventType, number>
    let upcoming = 0, past = 0
    for (const ev of visible) {
      byType[ev.event_type] = (byType[ev.event_type] ?? 0) + 1
      if (ev.days_until >= 0) upcoming++; else past++
    }
    return { total: visible.length, byType, upcoming, past }
  }, [visible])

  // Ngày hiển thị trong lưới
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

  const weekDays = useMemo(
    () => view === 'week'
      ? eachDayOfInterval({ start: startOfWeek(anchor, { weekStartsOn: 1 }), end: endOfWeek(anchor, { weekStartsOn: 1 }) })
      : [],
    [view, anchor],
  )

  const yearMonths = useMemo(
    () => view === 'year' ? Array.from({ length: 12 }, (_, m) => new Date(getYear(anchor), m, 1)) : [],
    [view, anchor],
  )

  const step = (dir: number) => {
    setSelectedKey(null)
    setAnchor(a => view === 'week' ? addWeeks(a, dir) : view === 'year' ? addYears(a, dir) : addMonths(a, dir))
  }

  const periodLabel = view === 'week'
    ? `${format(startOfWeek(anchor, { weekStartsOn: 1 }), 'dd/MM')} – ${format(endOfWeek(anchor, { weekStartsOn: 1 }), 'dd/MM/yyyy')}`
    : view === 'year'
      ? `Năm ${getYear(anchor)}`
      : `Tháng ${format(anchor, 'M · yyyy')}`

  const periodNoun = view === 'week' ? 'trong tuần' : view === 'month' ? 'trong tháng' : 'trong năm'
  const listEvents = selectedKey ? (byDay.get(selectedKey) ?? []) : visible

  return (
    <div className="page-container space-y-6 animate-fade-in">
      <PageHeader
        variant="hero"
        tone="gold"
        icon={<Icon name="calendar" size={26} />}
        eyebrow="Gìn giữ truyền thống"
        title="Lịch Âm & Sự kiện"
        subtitle="Quản lý ngày giỗ, lễ tết và nhắc nhở gia đình"
        actions={
          <>
            <Button variant="outline" size={isElder ? 'md' : 'sm'} onClick={() => navigate('/calendar/search')} className="!bg-white/15 !border-white/40 !text-white hover:!bg-white/25">
              <Icon name="search" size={14} /> Tìm
            </Button>
            <Button variant="outline" size={isElder ? 'md' : 'sm'} onClick={() => navigate('/calendar/upcoming')} className="!bg-white/15 !border-white/40 !text-white hover:!bg-white/25">
              Sắp tới
            </Button>
            <Button size={isElder ? 'md' : 'sm'} onClick={() => navigate('/calendar/add')} className="!bg-white !text-secondary-dark hover:!brightness-100 hover:!bg-white">
              <span>+</span> Thêm sự kiện
            </Button>
          </>
        }
      />

      {/* Thanh điều khiển: điều hướng kỳ + chuyển chế độ xem.
          Với người thân (elder): xếp thành 2 hàng riêng biệt + nút to hơn, đỡ dày đặc/dễ bấm nhầm
          (QA phản hồi: "6-7 nút nhỏ sát nhau ở đầu trang"). */}
      <div className={`bg-surface rounded-2xl border border-border/70 shadow-sm p-3 sm:p-4 flex gap-3 ${isElder ? 'flex-col' : 'flex-col sm:flex-row sm:items-center justify-between'}`}>
        <div className={`flex items-center gap-2 ${isElder ? 'justify-center' : ''}`}>
          <button onClick={() => step(-1)} aria-label="Trước" className={`rounded-xl bg-warm-50 hover:bg-warm-100 flex items-center justify-center font-bold text-muted hover:text-ink active:scale-90 transition-[background-color,color,transform] ${isElder ? 'w-12 h-12 text-2xl' : 'w-10 h-10 text-xl'}`}>‹</button>
          <p className={`font-extrabold text-ink capitalize tracking-tight text-center ${isElder ? 'text-lg min-w-[11rem]' : 'text-base sm:text-lg min-w-[10rem]'}`}>{periodLabel}</p>
          <button onClick={() => step(1)} aria-label="Sau" className={`rounded-xl bg-warm-50 hover:bg-warm-100 flex items-center justify-center font-bold text-muted hover:text-ink active:scale-90 transition-[background-color,color,transform] ${isElder ? 'w-12 h-12 text-2xl' : 'w-10 h-10 text-xl'}`}>›</button>
          <button onClick={() => { setSelectedKey(null); setAnchor(new Date()) }} className={`rounded-xl font-bold text-primary hover:bg-primary-light active:scale-95 transition-[background-color,transform] ${isElder ? 'ml-1 px-4 h-12 text-base' : 'ml-1 px-3 h-10 text-sm'}`}>
            Hôm nay
          </button>
        </div>

        <div className={`flex flex-wrap items-center gap-2 ${isElder ? 'justify-center' : 'self-start sm:self-auto'}`}>
          {/* Chuyển Âm / Dương lịch (mặc định Âm) */}
          <div className="flex bg-warm-100 rounded-2xl p-1">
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

          <div className="flex bg-warm-100 rounded-2xl p-1">
            {([['week', 'Tuần'], ['month', 'Tháng'], ['year', 'Năm']] as [ViewMode, string][]).map(([v, label]) => (
              <button
                key={v}
                onClick={() => { setSelectedKey(null); setView(v) }}
                className={`rounded-xl font-bold active:scale-95 transition-[background-color,color,box-shadow,transform] ${isElder ? 'px-5 py-3 text-base' : 'px-4 py-2 text-sm'} ${view === v ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <>
          {/* Thống kê ngày kỉ niệm theo kỳ đang xem */}
          <Card padding="md" className="bg-surface">
            <p className="eyebrow mb-4 inline-flex items-center gap-1.5"><Icon name="chart-bar" size={14} /> Thống kê {periodNoun}</p>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <StatTile icon="map-pin" label="Tổng sự kiện" value={stats.total} valueClass="text-ink" />
              <StatTile icon="clock" label="Sắp tới" value={stats.upcoming} valueClass="text-primary" />
              <StatTile icon="check" label="Đã qua" value={stats.past} valueClass="text-muted" />
            </div>
            <div className="flex flex-wrap gap-2 pt-4 border-t border-warm-100">
              {stats.total === 0 ? (
                <span className="text-sm font-medium text-muted italic">Không có ngày kỉ niệm nào {periodNoun}.</span>
              ) : (
                (Object.keys(EVENT_TYPES) as EventType[]).map(t => {
                  const c = stats.byType[t] ?? 0
                  if (!c) return null
                  return (
                    <span key={t} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${TYPE_CHIP[t]}`}>
                      <span>{EVENT_TYPES[t].icon}</span>{EVENT_TYPES[t].label}
                      <span className="opacity-60">· {c}</span>
                    </span>
                  )
                })
              )}
            </div>
          </Card>

          {/* ── VIEW: TUẦN ── */}
          {view === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2.5">
              {weekDays.map(day => {
                const k = fmtKey(day)
                const evs = byDay.get(k) ?? []
                const today = isToday(day)
                return (
                  <div key={k} className={`bg-surface rounded-2xl border p-3 min-h-[8rem] ${today ? 'border-primary ring-1 ring-primary/20' : 'border-border/70'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-muted uppercase">{WEEKDAYS[(day.getDay() + 6) % 7]}</span>
                      <span className={`text-sm font-extrabold ${today ? 'text-primary' : 'text-ink'}`}>
                        {dayLabel(day, calMode)}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {evs.length === 0 && (memoryByDay.get(k) ?? []).length === 0 ? (
                        <p className="text-xs text-ink-faint/70">—</p>
                      ) : (
                        <>
                          {evs.map(ev => (
                            <button
                              key={ev.id}
                              onClick={() => navigate(`/calendar/event/${ev.id}`)}
                              className={`block w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg truncate ${TYPE_CHIP[ev.event_type]}`}
                              style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}
                            >
                              {(ev.category_icon || EVENT_TYPES[ev.event_type].icon)} {ev.title}{ev.is_private && <Icon name="lock" size={10} className="inline ml-0.5 align-text-bottom" />}
                            </button>
                          ))}
                          {(memoryByDay.get(k) ?? []).map(mem => (
                            <button
                              key={mem.id}
                              onClick={e => { e.stopPropagation(); navigate(`/memories/${mem.id}`) }}
                              className="block w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg truncate bg-danger-light text-danger"
                            >
                              📷 {mem.title}
                            </button>
                          ))}
                          {(medDots[k] ?? 0) > 0 && (
                            <button
                              onClick={e => { e.stopPropagation(); navigate('/health/medications') }}
                              className="block w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg truncate bg-info-light text-info"
                            >
                              💊 {medDots[k]} lần uống thuốc
                            </button>
                          )}
                          {((greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0)) > 0 && (
                            <button
                              onClick={e => { e.stopPropagation(); navigate('/greetings') }}
                              className="block w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg truncate bg-secondary-light text-secondary-dark"
                            >
                              💌 {(greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0)} lời chúc
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* ── VIEW: THÁNG ── */}
          {view === 'month' && (
            <Card padding="sm" className="bg-surface">
              <div className="grid grid-cols-7 mb-1">
                {WEEKDAYS.map(d => (
                  <div key={d} className="text-center text-xs font-extrabold text-muted uppercase py-2">{d}</div>
                ))}
              </div>
              <div className="space-y-1">
                {monthWeeks.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 gap-1">
                    {week.map(day => {
                      const k = fmtKey(day)
                      const evs = byDay.get(k) ?? []
                      const inMonth = isSameMonth(day, anchor)
                      const today = isToday(day)
                      const selected = selectedKey === k
                      const hasHoliday = evs.some(ev => ev.event_type === 'holiday')
                      return (
                        <button
                          key={k}
                          onClick={() => setSelectedKey(selected ? null : k)}
                          className={`relative text-left rounded-2xl border p-1.5 min-h-[4.5rem] sm:min-h-[5.5rem] transition-[border-color,box-shadow,background-color] hover:border-primary/40
                            ${selected ? 'border-primary ring-2 ring-primary/30' : today ? 'border-primary/40 bg-primary-light/40' : 'border-border/50'}
                            ${inMonth ? 'bg-surface' : 'bg-warm-50/40'}`}
                        >
                          {hasHoliday && <Icon name="confetti" size={12} className="absolute top-1 right-1.5 text-secondary" />}
                          {/* Chấm chỉ thị: kỷ niệm · thuốc · lời chúc */}
                          {((memoryDots[k] ?? 0) > 0 || (medDots[k] ?? 0) > 0 || (greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0) > 0) && (
                            <div className="absolute top-0.5 left-0.5 flex items-center gap-0.5">
                              {(memoryDots[k] ?? 0) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-danger/70 flex-shrink-0" title={`${memoryDots[k]} kỷ niệm`} />}
                              {(medDots[k] ?? 0) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-info/70 flex-shrink-0" title={`${medDots[k]} lần uống thuốc`} />}
                              {((greetingDots[k]?.sent ?? 0) + (greetingDots[k]?.received ?? 0)) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-secondary/70 flex-shrink-0" title="Lời chúc" />}
                            </div>
                          )}
                          <div className="flex items-baseline gap-1">
                            <span
                              className={`inline-flex items-center justify-center text-sm font-extrabold rounded-full transition-colors ${
                                today ? 'bg-primary text-white w-6 h-6' : inMonth ? 'text-ink' : 'text-ink-faint/40'
                              }`}
                            >
                              {dayLabel(day, calMode)}
                            </span>
                          </div>
                          <div className="mt-1 space-y-0.5">
                            {evs.slice(0, 2).map(ev => (
                              <div
                                key={ev.id}
                                className={`text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded truncate ${TYPE_CHIP[ev.event_type]}`}
                                style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}
                              >
                                {(ev.category_icon || EVENT_TYPES[ev.event_type].icon)} {ev.title}
                              </div>
                            ))}
                            {evs.length > 2 && <div className="text-[10px] font-bold text-muted pl-1">+{evs.length - 2} nữa</div>}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* ── VIEW: NĂM ── */}
          {view === 'year' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {yearMonths.map(mDate => {
                const mk = format(mDate, 'yyyy-MM')
                const evs = events.filter(e => dayKey(e).startsWith(mk)).sort((a, b) => dayKey(a).localeCompare(dayKey(b)))
                return (
                  <button
                    key={mk}
                    onClick={() => { setView('month'); setAnchor(mDate); setSelectedKey(null) }}
                    className="text-left bg-surface rounded-3xl border border-border/70 p-4 shadow-card hover-lift min-h-[8rem] flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-extrabold text-ink">Tháng {format(mDate, 'M')}</span>
                      <div className="flex items-center gap-1">
                        {evs.length > 0 && <Badge color="yellow">{evs.length}</Badge>}
                        {(yearMemoryCount[mk] ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-danger-light text-danger text-[10px] font-bold">
                            📷 {yearMemoryCount[mk]}
                          </span>
                        )}
                        {(yearMedCount[mk] ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-info-light text-info text-[10px] font-bold" title="Có lịch thuốc">💊</span>
                        )}
                        {(yearGreetingCount[mk] ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-[10px] font-bold" title="Có lời chúc">💌</span>
                        )}
                      </div>
                    </div>
                    {evs.length === 0 && !(yearMemoryCount[mk] > 0) && !(yearMedCount[mk] > 0) && !(yearGreetingCount[mk] > 0) ? (
                      <p className="text-xs font-medium text-ink-faint/70 mt-auto">Không có sự kiện</p>
                    ) : (
                      <div className="space-y-1 flex-1">
                        {evs.slice(0, 3).map(ev => (
                          <div
                            key={ev.id}
                            className={`text-[11px] font-bold px-2 py-1 rounded-lg truncate ${TYPE_CHIP[ev.event_type]}`}
                            style={ev.category_color ? { backgroundColor: ev.category_color + '22', color: ev.category_color } : undefined}
                          >
                            {(ev.category_icon || EVENT_TYPES[ev.event_type].icon)} {ev.title}
                          </div>
                        ))}
                        {evs.length > 3 && <p className="text-[11px] font-bold text-muted pl-1">+{evs.length - 3} sự kiện nữa</p>}
                        {evs.length === 0 && (yearMemoryCount[mk] ?? 0) > 0 && (
                          <p className="text-[11px] font-bold text-danger/70">📷 {yearMemoryCount[mk]} kỷ niệm</p>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {/* Danh sách chi tiết (tuần & tháng) */}
          {view !== 'year' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="eyebrow">
                  {selectedKey ? `Ngày ${format(new Date(selectedKey), 'dd/MM/yyyy')}` : `Sự kiện ${periodNoun}`} · {listEvents.length}
                </p>
                {selectedKey && (
                  <button onClick={() => setSelectedKey(null)} className="text-sm font-bold text-primary hover:text-primary-dark">Xem cả kỳ →</button>
                )}
              </div>
              {listEvents.length === 0 ? (
                <EmptyState
                  icon={<Icon name="calendar" size={36} />}
                  title="Không có sự kiện nào"
                  message={`Chưa có sự kiện ${periodNoun}. Thêm ngày giỗ, lễ tết để được nhắc nhở.`}
                  action={<Button onClick={() => navigate('/calendar/add')} size="sm">Thêm sự kiện mới</Button>}
                />
              ) : (
                <div className="grid gap-4 stagger-list">
                  {listEvents.map(ev => (
                    <EventCard
                      key={ev.id}
                      ev={ev}
                      currentFamilyId={currentFamily?.id}
                      onDelete={handleDelete}
                      onOpen={id => navigate(`/calendar/event/${id}`)}
                    />
                  ))}
                </div>
              )}

              {/* Kỷ niệm của ngày đang chọn */}
              {selectedKey && selectedDayMemories.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-warm-100">
                  <div className="flex items-center justify-between">
                    <p className="eyebrow flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-danger/70 inline-block" />
                      Kỷ niệm ngày này · {selectedDayMemories.length}
                    </p>
                    <button onClick={() => navigate(`/memories?month=${selectedKey.slice(0,7)}`)} className="text-sm font-bold text-primary hover:text-primary-dark">
                      Xem tất cả →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedDayMemories.map(m => (
                      <button
                        key={m.id}
                        onClick={() => navigate(`/memories/${m.id}`)}
                        className="flex items-center gap-3 bg-warm-50/80 hover:bg-primary-light/40 rounded-2xl border border-border/60 p-3 text-left transition-colors group"
                      >
                        {m.cover_photo_url ? (
                          <img src={m.cover_photo_url} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-primary-light flex items-center justify-center flex-shrink-0">
                            <Icon name="image" size={20} className="text-primary/50" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-ink group-hover:text-primary truncate transition-colors">{m.title}</p>
                          {m.photo_count > 0 && <p className="text-xs text-muted">{m.photo_count} ảnh</p>}
                        </div>
                      </button>
                    ))}
                  </div>
                  <Button size="sm" onClick={() => navigate(`/memories/create?date=${selectedKey}`)} className="w-full sm:w-auto">
                    <Icon name="camera" size={14} /> Thêm kỷ niệm cho ngày này
                  </Button>
                </div>
              )}

              {/* Khi chọn ngày nhưng chưa có kỷ niệm — CTA gợi ý thêm */}
              {selectedKey && selectedDayMemories.length === 0 && listEvents.length > 0 && (
                <button
                  onClick={() => navigate(`/memories/create?date=${selectedKey}&title=${encodeURIComponent(listEvents[0]?.title ?? '')}`)}
                  className="flex items-center gap-2 text-sm font-bold text-primary hover:text-primary-dark transition-colors mt-1"
                >
                  <Icon name="camera" size={14} /> Thêm kỷ niệm cho ngày này
                </button>
              )}

              {/* Lịch thuốc trong kỳ — tóm tắt khi không chọn ngày */}
              {!selectedKey && Object.keys(medDots).filter(k => k >= range.start && k <= range.end).length > 0 && (
                <div className="pt-4 border-t border-warm-100">
                  <div className="flex items-center justify-between mb-3">
                    <p className="eyebrow flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-info/70 inline-block" />
                      Lịch thuốc {periodNoun}
                    </p>
                    <button onClick={() => navigate('/health/medications')} className="text-sm font-bold text-primary hover:text-primary-dark">
                      Xem lịch thuốc →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(medDots)
                      .filter(([k]) => k >= range.start && k <= range.end)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .slice(0, 7)
                      .map(([date, count]) => (
                        <div key={date} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-info-light rounded-2xl text-xs font-bold text-info">
                          <span className="font-mono">{new Date(date + 'T00:00:00').toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                          <span>· {count} lần</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Lời chúc trong kỳ — tóm tắt khi không chọn ngày */}
              {!selectedKey && Object.keys(greetingDots).filter(k => k >= range.start && k <= range.end).length > 0 && (
                <div className="pt-4 border-t border-warm-100">
                  <div className="flex items-center justify-between mb-3">
                    <p className="eyebrow flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-secondary/70 inline-block" />
                      Lời chúc {periodNoun}
                    </p>
                    <button onClick={() => navigate('/greetings')} className="text-sm font-bold text-primary hover:text-primary-dark">
                      Xem tất cả →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(greetingDots)
                      .filter(([k]) => k >= range.start && k <= range.end)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([date, g]) => {
                        const total = g.sent + g.received
                        return (
                          <div key={date} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary-light rounded-2xl text-xs font-bold text-secondary-dark">
                            <span className="font-mono">{new Date(date + 'T00:00:00').toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                            <span>· {total} lời chúc</span>
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}

              {/* Kỷ niệm trong kỳ — hiện khi không có ngày cụ thể được chọn */}
              {!selectedKey && periodMemoriesInRange.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-warm-100">
                  <div className="flex items-center justify-between">
                    <p className="eyebrow flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-danger/70 inline-block" />
                      Kỷ niệm {periodNoun} · {periodMemoriesInRange.length}
                    </p>
                    <button onClick={() => navigate('/memories')} className="text-sm font-bold text-primary hover:text-primary-dark">
                      Xem tất cả →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {periodMemoriesInRange.map(mem => (
                      <MemoryCard key={mem.id} memory={mem} onClick={() => navigate(`/memories/${mem.id}`)} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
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

function MemoryCard({ memory, onClick }: { memory: Memory; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 bg-warm-50/80 hover:bg-primary-light/40 rounded-2xl border border-border/60 p-3 text-left transition-colors group"
    >
      {memory.cover_photo_url ? (
        <img src={memory.cover_photo_url} alt="" className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
      ) : (
        <div className="w-14 h-14 rounded-xl bg-primary-light flex items-center justify-center flex-shrink-0">
          <Icon name="image" size={22} className="text-primary/50" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold text-sm text-ink group-hover:text-primary truncate transition-colors">{memory.title}</p>
        <p className="text-xs text-muted mt-0.5">{new Date(memory.event_date + 'T00:00:00').toLocaleDateString('vi-VN')}</p>
        {memory.photo_count > 0 && (
          <p className="text-xs text-ink-soft mt-0.5 flex items-center gap-1">
            <Icon name="image" size={11} /> {memory.photo_count} ảnh
          </p>
        )}
      </div>
    </button>
  )
}

function StatTile({ icon, label, value, valueClass }: { icon: IconName; label: string; value: number; valueClass: string }) {
  return (
    <div className="bg-warm-50/70 rounded-2xl border border-border/50 p-3 text-center">
      <p className={`text-2xl font-black ${valueClass} leading-none`}>{value}</p>
      <p className="text-[11px] font-bold text-muted mt-1.5 uppercase tracking-wide inline-flex items-center justify-center gap-1"><Icon name={icon} size={12} /> {label}</p>
    </div>
  )
}

function EventCard({ ev, currentFamilyId, onDelete, onOpen }: { ev: CalendarEvent; currentFamilyId?: string; onDelete: (id: string) => void; onOpen: (id: string) => void }) {
  const et = EVENT_TYPES[ev.event_type]
  const isHoliday = ev.id.startsWith('holiday:')
  return (
    <div
      onClick={() => onOpen(ev.id)}
      className="bg-surface rounded-3xl border border-border/70 p-5 shadow-card hover:border-primary/20 flex items-start gap-4 hover-lift cursor-pointer"
    >
      <div className="w-14 h-14 rounded-2xl bg-secondary-light/60 flex items-center justify-center text-3xl flex-shrink-0">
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
          <span className="text-primary">{ev.category_name || et.label}</span>
          <span>•</span>
          <span>Dương: {new Date(ev.solar_date).toLocaleDateString('vi-VN')}</span>
        </div>
        {ev.lunar_month && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-secondary-light text-secondary-dark text-xs font-bold rounded-lg border border-secondary/20">
            <Icon name="yin-yang" size={14} /> Âm lịch: {ev.lunar_day}/{ev.lunar_month}
            {ev.is_leap_month ? ' (nhuận)' : ''}
          </div>
        )}
        {ev.notes && (
          <p className="text-xs text-ink-soft bg-warm-50 p-2.5 rounded-xl border border-dashed border-border/60 mt-2 leading-relaxed">
            {ev.notes}
          </p>
        )}
      </div>
      {!isHoliday && (
        <button
          onClick={e => { e.stopPropagation(); onDelete(ev.id) }}
          className="w-8 h-8 rounded-lg bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors duration-200 flex-shrink-0 font-bold"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  )
}
