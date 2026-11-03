import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Select, Textarea } from '../../components/Input'
import { Icon } from '../../components/Icon'
import { StateError } from '../../components/StateBlocks'
import { Skeleton } from '../../components/Skeleton'
import { eventLunarLabel } from '../../components/EventDateBadge'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { calendarService, CalendarEvent, EventType, Recurrence } from '../../services/calendarService'
import { memoryService } from '../../services/memoryService'
import { uploadPhotoToMemory } from '../../services/photoUpload'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { isoToLunar, lunarToISO, getCanChiYear } from '../../utils/lunarCalendar'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { toast } from '../../store/useToastStore'

const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: 'yearly', label: 'Hằng năm' },
  { value: 'lunar_yearly', label: 'Hằng năm (âm lịch)' },
  { value: 'monthly', label: 'Hằng tháng' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'none', label: 'Không lặp lại' },
]

const REMIND_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'Không nhắc' },
  { value: 1, label: 'Trước 1 ngày' },
  { value: 3, label: 'Trước 3 ngày' },
  { value: 7, label: 'Trước 1 tuần' },
]

const EVENT_MONTH_LIMITS: Partial<Record<PlanId, number>> = { free: 3, basic: 10 }

/** Không có ô chọn loại sự kiện — suy ra từ tiêu đề (đặc tả cụm 4). */
function inferEventType(title: string): EventType {
  const t = title.toLowerCase()
  if (/(^|\s)giỗ(\s|$)|tưởng niệm/.test(t)) return 'death_anniversary'
  if (/sinh nhật/.test(t)) return 'birthday'
  if (/cưới|kỷ niệm|hôn lễ|ngày quen/.test(t)) return 'anniversary'
  if (/tết|lễ |trung thu|giáng sinh|noel/.test(t)) return 'holiday'
  return 'other'
}

const pad = (n: number) => String(n).padStart(2, '0')
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const lunarText = (iso: string) => {
  const l = isoToLunar(iso)
  return `Ngày ${l.lunarDay} tháng ${l.lunarMonth}${l.isLeapMonth ? ' nhuận' : ''} âm lịch · năm ${getCanChiYear(l.lunarYear)}`
}

type Tab = 'event' | 'memory'

/**
 * Thiết kế `06 · Lịch & Sự kiện` → "Thêm ngày đặc biệt" và `05 · Timeline & Kỷ niệm` → "Tạo kỷ niệm"
 * (cùng một trang, `?tab=memory`; `/memories/create` chuyển hướng sang đây). `?edit=<id>` = sửa sự kiện.
 * Ngày dương luôn kèm ngày âm (ràng buộc iv).
 */
export default function AddEventPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const editId = searchParams.get('edit')
  const tab: Tab = !editId && searchParams.get('tab') === 'memory' ? 'memory' : 'event'
  const setTab = (t: Tab) => {
    const next = new URLSearchParams(searchParams)
    if (t === 'memory') next.set('tab', 'memory'); else next.delete('tab')
    setSearchParams(next, { replace: true })
  }

  const tabClass = (on: boolean) => `px-4 py-2 rounded-full text-sm font-bold transition-colors ${on ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`

  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <div className="space-y-3">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
          <Icon name="arrow-left" size={18} /> Quay lại
        </button>
        <h1 className="font-display text-[28px] md:text-[36px] font-extrabold text-ink leading-tight animate-slide-down">
          {editId ? 'Sửa ngày đặc biệt' : 'Thêm vào nhà mình'}
        </h1>
        {!editId && (
          <div role="tablist" aria-label="Loại cần thêm" className="inline-flex gap-1 p-1 rounded-full bg-primary-light animate-scale-in" style={{ animationDelay: '80ms', opacity: 0 }}>
            <button role="tab" aria-selected={tab === 'event'} onClick={() => setTab('event')} className={tabClass(tab === 'event')}>Sự kiện lịch</button>
            <button role="tab" aria-selected={tab === 'memory'} onClick={() => setTab('memory')} className={tabClass(tab === 'memory')}>Kỷ niệm có ảnh</button>
          </div>
        )}
      </div>

      <div className="animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
        {tab === 'event' ? <EventForm editId={editId} /> : <MemoryForm />}
      </div>
    </div>
  )
}

// ─── Sự kiện lịch ────────────────────────────────────────────────────────────────────────────────────

function EventForm({ editId }: { editId: string | null }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const isElder = useAuthStore(s => s.user?.role === 'elder')
  const currentPlan = useCurrentPlan()
  const monthLimit = editId ? undefined : EVENT_MONTH_LIMITS[currentPlan]
  const [monthEventCount, setMonthEventCount] = useState<number | null>(null)

  const todayIso = localIso(new Date())
  const paramDate = searchParams.get('date')
  const initialDate = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayIso

  const [title, setTitle] = useState('')
  const [solarDate, setSolarDate] = useState(initialDate)
  // Từ "Việc của tôi" (?private=1): việc riêng, mặc định không lặp lại.
  const fromMine = searchParams.get('private') === '1'
  const [isPrivate, setIsPrivate] = useState(fromMine)
  const [recurrence, setRecurrence] = useState<Recurrence>(fromMine ? 'none' : 'yearly')
  const [recurrenceTouched, setRecurrenceTouched] = useState(false)
  const [remindDays, setRemindDays] = useState(3)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadingEdit, setLoadingEdit] = useState(!!editId)
  const [editFailed, setEditFailed] = useState(false)

  const lunar = useMemo(() => isoToLunar(solarDate || todayIso), [solarDate, todayIso])
  const [lunarDay, setLunarDay] = useState(String(lunar.lunarDay))
  const [lunarMonth, setLunarMonth] = useState(String(lunar.lunarMonth))
  const [isLeap, setIsLeap] = useState(lunar.isLeapMonth)

  // Chế độ sửa: nạp sự kiện hiện có.
  useEffect(() => {
    if (!editId || !currentFamily) return
    let alive = true
    setLoadingEdit(true); setEditFailed(false)
    calendarService.getEvent(currentFamily.id, editId)
      .then(r => {
        if (!alive) return
        const ev = r.data.data.event
        setTitle(ev.title)
        const iso = (ev.solar_date ?? todayIso).slice(0, 10)
        setSolarDate(iso)
        const l = isoToLunar(iso)
        setLunarDay(String(ev.lunar_day ?? l.lunarDay)); setLunarMonth(String(ev.lunar_month ?? l.lunarMonth)); setIsLeap(!!ev.is_leap_month)
        setRecurrence(ev.recurrence ?? 'none'); setRecurrenceTouched(true)
        setRemindDays(ev.remind_days_before ?? 3)
        setIsPrivate(!!ev.is_private)
      })
      .catch(() => { if (alive) setEditFailed(true) })
      .finally(() => { if (alive) setLoadingEdit(false) })
    return () => { alive = false }
  }, [editId, currentFamily, todayIso])

  useEffect(() => {
    if (!recurrenceTouched && /(^|\s)giỗ(\s|$)/i.test(title)) setRecurrence('lunar_yearly')
  }, [title, recurrenceTouched])

  useEffect(() => {
    if (!currentFamily || monthLimit === undefined) return
    const now = new Date()
    calendarService.getEventsByMonth(currentFamily.id, `${now.getFullYear()}-${pad(now.getMonth() + 1)}`)
      .then(r => setMonthEventCount(r.data.data.events.length))
      .catch(() => {})
  }, [currentFamily, monthLimit])

  const onSolarChange = (iso: string) => {
    setSolarDate(iso)
    if (!iso) return
    const l = isoToLunar(iso)
    setLunarDay(String(l.lunarDay)); setLunarMonth(String(l.lunarMonth)); setIsLeap(l.isLeapMonth)
  }
  const applyLunar = (d: number, m: number, leap: boolean) => {
    if (!d || !m) return
    const iso = lunarToISO(isoToLunar(solarDate || todayIso).lunarYear, m, d, leap)
    if (iso) setSolarDate(iso)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Bạn đặt tên cho ngày này nhé'); return }
    if (!solarDate) { setError('Chọn ngày giúp mình nhé'); return }
    if (!currentFamily) return
    setSaving(true); setError('')
    try {
      const l = isoToLunar(solarDate)
      const payload = {
        title: title.trim(),
        event_type: inferEventType(title),
        solar_date: solarDate,
        lunar_month: l.lunarMonth,
        lunar_day: l.lunarDay,
        is_leap_month: l.isLeapMonth,
        recurrence,
        remind_days_before: remindDays,
        is_private: isPrivate,
      }
      if (editId) {
        await calendarService.updateEvent(currentFamily.id, editId, payload)
        toast.success('Đã lưu thay đổi')
        navigate(`/calendar/event/${editId}`, { replace: true })
      } else {
        const res = await calendarService.createEvent(currentFamily.id, payload)
        navigate(`/calendar?date=${res.data.data.event.solar_date ?? solarDate}`)
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, editId ? 'Chưa lưu được, bạn thử lại nhé' : 'Chưa thêm được, bạn thử lại nhé'))
    } finally {
      setSaving(false)
    }
  }

  const atEventLimit = monthLimit !== undefined && monthEventCount !== null && monthEventCount >= monthLimit
  const chip = (on: boolean) => `px-4 py-2.5 rounded-2xl border-2 text-sm font-bold transition-colors ${on ? 'border-primary bg-primary-light text-primary-dark' : 'border-border bg-surface text-ink-soft hover:border-ink-soft/40'}`

  if (loadingEdit) {
    return (
      <div className="max-w-[720px] bg-surface border border-border rounded-4xl p-6 space-y-4" aria-busy="true">
        {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full !rounded-full" />)}
      </div>
    )
  }
  if (editFailed) return <StateError title="Chưa tải được sự kiện" onRetry={() => window.location.reload()} />

  // Màn "Đã đạt giới hạn gói" — ràng buộc (i): không bao giờ render cho ông bà (route cũng chặn ông bà).
  if (atEventLimit && !isElder) {
    return (
      <div className="max-w-[720px] bg-surface border border-border rounded-4xl p-6 md:p-8 space-y-4 text-center">
        <span className="mx-auto inline-flex h-12 w-16 items-center justify-center rounded-full bg-secondary-light text-secondary-dark"><Icon name="calendar" size={28} /></span>
        <h2 className="font-display text-xl font-extrabold text-ink">Tháng này đã đủ {monthLimit} ngày đặc biệt</h2>
        <p className="text-sm text-ink-soft max-w-md mx-auto">
          Gói {PLANS[currentPlan]?.label} cho thêm {monthLimit} ngày đặc biệt mỗi tháng. Các ngày đã thêm vẫn nhắc bình thường. Sang tháng sau bạn thêm tiếp được, hoặc xem các gói để thêm không giới hạn.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/calendar')}>Về Lịch</Button>
          <Button onClick={() => navigate('/subscription')}>Xem các gói</Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-[720px] bg-surface border border-border rounded-4xl p-5 md:p-8 flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary-dark"><Icon name="calendar" size={24} /></span>
        <div>
          <h2 className="font-display text-lg font-extrabold text-ink">{editId ? 'Sửa ngày đặc biệt' : 'Thêm ngày đặc biệt'}</h2>
          <p className="text-sm text-ink-soft">Chỉ cần tên, ngày, kiểu lặp lại và nhắc trước.</p>
        </div>
      </div>

      <Input
        label="Tên ngày đặc biệt"
        placeholder="Sinh nhật mẹ, giỗ ông nội…"
        value={title}
        onChange={e => { setTitle(e.target.value); setError('') }}
        autoFocus
      />

      <div className="space-y-1.5">
        <Input label="Ngày (dương lịch)" type="date" value={solarDate} onChange={e => onSolarChange(e.target.value)} />
        {solarDate && <p className="ml-1 text-sm font-bold text-primary-dark">{lunarText(solarDate)}</p>}
      </div>

      <fieldset>
        <legend className="text-sm font-bold text-ink mb-2 ml-1">Lặp lại</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {RECURRENCE_OPTIONS.map(o => (
            <button key={o.value} type="button" role="radio" aria-checked={recurrence === o.value}
              onClick={() => { setRecurrence(o.value); setRecurrenceTouched(true) }} className={chip(recurrence === o.value)}>
              {o.label}
            </button>
          ))}
        </div>
        {recurrence === 'lunar_yearly' && (
          <div className="mt-3 p-4 rounded-2xl bg-secondary-light space-y-3">
            <p className="text-xs font-bold text-secondary-dark">Ngày âm lịch — sửa ở đây sẽ tự đổi ngày dương ở trên</p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Ngày âm" type="number" min="1" max="30" value={lunarDay}
                onChange={e => { setLunarDay(e.target.value); const d = parseInt(e.target.value); if (d >= 1 && d <= 30) applyLunar(d, parseInt(lunarMonth) || 0, isLeap) }} />
              <Input label="Tháng âm" type="number" min="1" max="12" value={lunarMonth}
                onChange={e => { setLunarMonth(e.target.value); const m = parseInt(e.target.value); if (m >= 1 && m <= 12) applyLunar(parseInt(lunarDay) || 0, m, isLeap) }} />
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer ml-1">
              <input type="checkbox" checked={isLeap} onChange={e => { setIsLeap(e.target.checked); applyLunar(parseInt(lunarDay) || 0, parseInt(lunarMonth) || 0, e.target.checked) }}
                className="rounded border-border w-4 h-4 text-primary focus:ring-primary/20" />
              <span className="text-sm font-bold text-ink">Tháng nhuận</span>
            </label>
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-bold text-ink mb-2 ml-1">Nhắc trước</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {REMIND_OPTIONS.map(o => (
            <button key={o.value} type="button" role="radio" aria-checked={remindDays === o.value}
              onClick={() => setRemindDays(o.value)} className={chip(remindDays === o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex items-start gap-3 rounded-2xl bg-warm-50 px-4 py-3 cursor-pointer">
        <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-primary" />
        <span>
          <span className="block text-sm font-bold text-ink">Việc riêng của tôi</span>
          <span className="block text-xs text-ink-soft">Chỉ mình bạn thấy; hiện trong mục “Việc của tôi” ở Lịch.</span>
        </span>
      </label>

      {error && <p className="text-sm font-semibold text-danger" role="alert">{error}</p>}

      <div className="flex gap-3 pt-1">
        <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Huỷ</Button>
        <Button type="submit" loading={saving} className="flex-[2]">{editId ? 'Lưu thay đổi' : 'Lưu'}</Button>
      </div>
    </form>
  )
}

// ─── Kỷ niệm có ảnh ──────────────────────────────────────────────────────────────────────────────────

interface PickedPhoto { file: File; url: string }

function MemoryForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const todayIso = localIso(new Date())
  const paramDate = searchParams.get('date')

  const [title, setTitle] = useState('')
  const [date, setDate] = useState(paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayIso)
  const [description, setDescription] = useState('')
  const [scope, setScope] = useState<'family' | 'group'>('family')
  const [eventId, setEventId] = useState(searchParams.get('event_id') ?? '')
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [photos, setPhotos] = useState<PickedPhoto[]>([])
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Sự kiện để gắn: các ngày đặc biệt trong 1 năm tới (gồm ngày giỗ, sinh nhật lặp lại).
  useEffect(() => {
    if (!currentFamily) return
    calendarService.getUpcomingEvents(currentFamily.id, 365)
      .then(r => setEvents(r.data.data.events.filter(e => !e.id.startsWith('holiday:'))))
      .catch(() => setEvents([]))
  }, [currentFamily])

  // Giải phóng URL xem trước khi rời trang.
  const photosRef = useRef(photos)
  photosRef.current = photos
  useEffect(() => () => photosRef.current.forEach(p => URL.revokeObjectURL(p.url)), [])

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const images = Array.from(list).filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    setPhotos(prev => [...prev, ...images.map(file => ({ file, url: URL.createObjectURL(file) }))])
  }
  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url)
    setPhotos(prev => prev.filter(p => p.url !== url))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Bạn đặt tên cho kỷ niệm này nhé'); return }
    if (!date) { setError('Chọn ngày giúp mình nhé'); return }
    if (!currentFamily) return
    setSaving(true); setError('')
    try {
      const res = await memoryService.createMemory(currentFamily.id, {
        title: title.trim(),
        event_date: date,
        description: description.trim() || undefined,
        visibility_scope: scope,
        event_id: eventId || undefined,
      })
      const mid = res.data.data.memory.id
      const failed: string[] = []
      setProgress({ done: 0, total: photos.length })
      for (let i = 0; i < photos.length; i++) {
        try { await uploadPhotoToMemory(currentFamily.id, mid, photos[i].file) } catch { failed.push(photos[i].file.name) }
        setProgress({ done: i + 1, total: photos.length })
      }
      if (failed.length > 0) toast.error(`${failed.length} ảnh chưa tải được — bạn thêm lại trong trang kỷ niệm nhé.`)
      else toast.success('Đã lưu kỷ niệm')
      navigate(`/memories/${mid}`, { replace: true, state: { justCreated: true } })
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Chưa lưu được kỷ niệm, bạn thử lại nhé'))
      setSaving(false)
      setProgress(null)
    }
  }

  const card = 'bg-surface border border-border rounded-3xl p-5 md:p-6 space-y-4'

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      <div className="space-y-5 min-w-0">
        <section className={`${card} animate-slide-up`} style={{ animationDelay: '60ms', opacity: 0 }}>
          <h2 className="font-display text-lg font-extrabold text-ink">Kỷ niệm này là gì?</h2>
          <Input label="Tên kỷ niệm" placeholder="Tết ở nhà ông bà, sinh nhật 70 tuổi của bà…" value={title} onChange={e => { setTitle(e.target.value); setError('') }} autoFocus />
          <div className="space-y-1.5">
            <Input label="Ngày (dương lịch)" type="date" value={date} max={todayIso} onChange={e => setDate(e.target.value)} />
            {date && <p className="ml-1 text-sm font-bold text-primary-dark">{lunarText(date)}</p>}
          </div>
          <Textarea label="Mô tả (không bắt buộc)" rows={4} placeholder="Hôm đó cả nhà làm gì, ai kể chuyện gì…" value={description} onChange={e => setDescription(e.target.value)} />
        </section>

        <section className={`${card} animate-slide-up`} style={{ animationDelay: '120ms', opacity: 0 }}>
          <h2 className="font-display text-lg font-extrabold text-ink">Ảnh</h2>
          <div
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}
            className={`rounded-3xl border-2 border-dashed px-4 py-8 text-center space-y-2 transition-colors ${dragging ? 'border-primary bg-primary-light' : 'border-border bg-bg'}`}
          >
            <Icon name="image" size={32} className="mx-auto text-primary-dark" />
            <p className="text-sm font-bold text-ink">Kéo thả ảnh vào đây</p>
            <p className="text-xs text-ink-soft">hoặc</p>
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Chọn ảnh</Button>
            <input ref={fileRef} type="file" multiple accept="image/*,image/heic,image/heif,.heic,.heif" className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
          </div>
          {photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3">
              {photos.map(p => (
                <li key={p.url} className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-primary-light">
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => removePhoto(p.url)} aria-label={`Bỏ ảnh ${p.file.name}`} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-scrim/60 text-white flex items-center justify-center hover:bg-scrim/80">
                    <Icon name="x" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} animate-slide-up`} style={{ animationDelay: '180ms', opacity: 0 }}>
          <h2 className="font-display text-lg font-extrabold text-ink">Ghi âm câu chuyện</h2>
          <p className="text-sm text-ink-soft">Sau khi lưu, trang kỷ niệm mở ra để bạn ghi âm giọng ông bà kể lại — chữ tự chuyển từ giọng nói và sửa được.</p>
        </section>
      </div>

      <div className="space-y-5 min-w-0">
        <section className={`${card} animate-slide-up`} style={{ animationDelay: '100ms', opacity: 0 }}>
          <h2 className="font-display text-lg font-extrabold text-ink">Ai có trong ảnh?</h2>
          <p className="text-sm text-ink-soft">Gắn tên người trong ảnh ở trang kỷ niệm sau khi lưu — kỷ niệm sẽ hiện trên dòng thời gian của từng người.</p>
        </section>

        <section className={`${card} animate-slide-up`} style={{ animationDelay: '160ms', opacity: 0 }}>
          <h2 className="font-display text-lg font-extrabold text-ink">Ai được xem?</h2>
          <div className="space-y-2" role="radiogroup">
            {([['family', 'Nhà mình', 'Chỉ các thành viên trong gia đình nhỏ'], ['group', 'Cả dòng họ', 'Mọi nhánh trong dòng họ cùng xem']] as const).map(([v, label, hint]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={scope === v}
                onClick={() => setScope(v)}
                className={`w-full flex items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${scope === v ? 'border-primary bg-primary-light' : 'border-border hover:border-ink-soft/40'}`}
              >
                <span className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 ${scope === v ? 'border-primary bg-primary' : 'border-border'}`} aria-hidden />
                <span>
                  <span className="block text-sm font-bold text-ink">{label}</span>
                  <span className="block text-xs text-ink-soft">{hint}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-extrabold text-ink">Gắn vào sự kiện</h2>
          <Select
            aria-label="Gắn vào sự kiện"
            value={eventId}
            onChange={e => setEventId(e.target.value)}
            options={[
              { value: '', label: 'Không gắn sự kiện' },
              ...events.map(ev => ({ value: ev.id, label: `${ev.title} — ${ev.solar_date.slice(8, 10)}/${ev.solar_date.slice(5, 7)} · ${eventLunarLabel(ev)}` })),
            ]}
          />
        </section>

        {error && <p className="text-sm font-semibold text-danger" role="alert">{error}</p>}
        {progress && progress.total > 0 && (
          <p className="text-sm font-semibold text-ink-soft" aria-live="polite">Đang tải ảnh {progress.done}/{progress.total}…</p>
        )}
        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1" disabled={saving}>Huỷ</Button>
          <Button type="submit" loading={saving} className="flex-[2]">Lưu kỷ niệm</Button>
        </div>
        <p className="text-xs text-ink-soft">Cần thêm sự kiện mới? <Link to="/calendar/add" className="font-bold text-primary-dark hover:underline">Thêm ngày đặc biệt</Link></p>
      </div>
    </form>
  )
}
