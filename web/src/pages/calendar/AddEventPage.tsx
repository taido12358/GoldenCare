import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, EventType, Recurrence } from '../../services/calendarService'
import { memoryService } from '../../services/memoryService'
import { subscriptionService } from '../../services/subscriptionService'
import { PersonPicker } from '../../components/familyTree/PersonPicker'
import { memoryPeopleService, type PersonBrief } from '../../services/familyTreeService'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { useAppConfig } from '../../hooks/useAppConfig'
import { isoToLunar, lunarToISO } from '../../utils/lunarCalendar'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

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

type Tab = 'event' | 'memory'

export default function AddEventPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const appConfig = useAppConfig()

  const [tab, setTab] = useState<Tab>(searchParams.get('tab') === 'memory' ? 'memory' : 'event')

  const todayIso = localIso(new Date())
  const paramDate = searchParams.get('date')
  const initialDate = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayIso

  // ── Event tab state ──────────────────────────────────────────────────────
  const currentPlan = useCurrentPlan()
  const monthLimit = EVENT_MONTH_LIMITS[currentPlan]
  const [monthEventCount, setMonthEventCount] = useState<number | null>(null)

  const [evTitle, setEvTitle] = useState('')
  const [solarDate, setSolarDate] = useState(initialDate)
  const [recurrence, setRecurrence] = useState<Recurrence>('yearly')
  const [recurrenceTouched, setRecurrenceTouched] = useState(false)
  const [remindDays, setRemindDays] = useState(3)
  const [evLoading, setEvLoading] = useState(false)
  const [evError, setEvError] = useState('')

  const lunar = useMemo(() => isoToLunar(solarDate || todayIso), [solarDate, todayIso])
  const [lunarDay, setLunarDay] = useState(String(lunar.lunarDay))
  const [lunarMonth, setLunarMonth] = useState(String(lunar.lunarMonth))
  const [isLeap, setIsLeap] = useState(lunar.isLeapMonth)

  useEffect(() => {
    if (!recurrenceTouched && /(^|\s)giỗ(\s|$)/i.test(evTitle)) setRecurrence('lunar_yearly')
  }, [evTitle, recurrenceTouched])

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

  const handleEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evTitle.trim()) { setEvError('Bạn đặt tên cho ngày này nhé'); return }
    if (!solarDate) { setEvError('Chọn ngày giúp mình nhé'); return }
    if (!currentFamily) return
    setEvLoading(true); setEvError('')
    try {
      const l = isoToLunar(solarDate)
      const res = await calendarService.createEvent(currentFamily.id, {
        title: evTitle.trim(),
        event_type: inferEventType(evTitle),
        solar_date: solarDate,
        lunar_month: l.lunarMonth,
        lunar_day: l.lunarDay,
        is_leap_month: l.isLeapMonth,
        recurrence,
        remind_days_before: remindDays,
      })
      navigate(`/calendar?date=${res.data.data.event.solar_date ?? solarDate}`)
    } catch (err) {
      setEvError(getFriendlyErrorMessage(err, 'Chưa thêm được, bạn thử lại nhé'))
    } finally {
      setEvLoading(false)
    }
  }

  // ── Memory tab state ─────────────────────────────────────────────────────
  const prefillEventId = searchParams.get('event_id') ?? ''
  const prefillTitle = searchParams.get('title') ?? ''

  const [memTitle, setMemTitle] = useState(prefillTitle)
  const [memDate, setMemDate] = useState(() => {
    if (initialDate !== todayIso) return initialDate
    const d = new Date()
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  })
  const [memDesc, setMemDesc] = useState('')
  const [memScope, setMemScope] = useState<'family' | 'group'>('family')
  const [memPeople, setMemPeople] = useState<PersonBrief[]>([])
  const [storageFull, setStorageFull] = useState(false)
  const [memLoading, setMemLoading] = useState(false)
  const [memErrors, setMemErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!currentFamily) return
    subscriptionService.getCurrentSubscription(currentFamily.id)
      .then(r => {
        const s = r.data.data
        if (s.storage_limit_bytes > 0 && s.storage_used_bytes >= s.storage_limit_bytes) setStorageFull(true)
      })
      .catch(() => {})
  }, [currentFamily])

  const handleMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!memTitle.trim()) errs.title = 'Vui lòng nhập tên kỷ niệm'
    if (!memDate) errs.date = 'Vui lòng chọn ngày'
    setMemErrors(errs)
    if (Object.keys(errs).length > 0 || !currentFamily) return
    setMemLoading(true)
    try {
      const res = await memoryService.createMemory(currentFamily.id, {
        title: memTitle.trim(),
        event_date: memDate,
        description: memDesc.trim() || undefined,
        visibility_scope: memScope,
        event_id: prefillEventId || undefined,
      })
      if (memPeople.length > 0) {
        await memoryPeopleService.setMemoryPersons(currentFamily.id, res.data.data.memory.id, memPeople.map(p => p.id)).catch(() => {})
      }
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch {
      setMemErrors({ form: 'Không thể tạo kỷ niệm. Vui lòng thử lại.' })
    } finally {
      setMemLoading(false)
    }
  }

  // ── Shared ───────────────────────────────────────────────────────────────
  const atEventLimit = monthLimit !== undefined && monthEventCount !== null && monthEventCount >= monthLimit
  const chip = (on: boolean) => `px-4 py-3 rounded-2xl border-2 text-sm font-bold transition-[border-color,background-color,color] active:scale-95 ${on ? 'border-primary bg-primary-light/60 text-primary' : 'border-border bg-surface text-ink-soft hover:border-ink-faint/50'}`
  const tabBtn = (active: boolean) => `flex-1 py-2.5 text-sm font-bold rounded-xl transition-colors ${active ? 'bg-white text-primary shadow-sm' : 'text-ink-soft hover:text-ink'}`

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name={tab === 'event' ? 'calendar' : 'camera'} size={22} />}
        title={tab === 'event' ? 'Thêm ngày đặc biệt' : 'Tạo kỷ niệm mới'}
        subtitle={tab === 'event' ? 'Chỉ cần tên, kiểu lặp lại và nhắc trước' : 'Lưu giữ khoảnh khắc ấm áp bên người thân'}
        backTo="/calendar"
        backLabel="Quay lại Lịch"
      />

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 bg-warm-50 rounded-2xl border border-border">
        <button type="button" className={tabBtn(tab === 'event')} onClick={() => setTab('event')}>
          <Icon name="calendar" size={14} className="inline mr-1.5" />Ngày đặc biệt
        </button>
        <button type="button" className={tabBtn(tab === 'memory')} onClick={() => setTab('memory')}>
          <Icon name="camera" size={14} className="inline mr-1.5" />Kỷ niệm
        </button>
      </div>

      {/* ── Event tab ── */}
      {tab === 'event' && (
        <>
          {atEventLimit && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3">
              <Icon name="warning" size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm font-semibold text-amber-800 flex-1">
                Đã đạt {monthLimit} sự kiện/tháng (gói {PLANS[currentPlan]?.label}).{' '}
                <button onClick={() => navigate('/subscription')} className="underline">Nâng cấp gói</button> để tạo thêm.
              </p>
            </div>
          )}

          <Card padding="lg" className="bg-surface">
            <form onSubmit={handleEventSubmit} className="flex flex-col gap-6">
              <Input
                label="Tên ngày đặc biệt"
                placeholder="Sinh nhật mẹ, giỗ ông nội…"
                value={evTitle}
                onChange={e => { setEvTitle(e.target.value); setEvError('') }}
                autoFocus
              />

              <div>
                <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Ngày</label>
                <input
                  type="date"
                  value={solarDate}
                  onChange={e => onSolarChange(e.target.value)}
                  aria-label="Ngày dương lịch"
                  className="w-full border border-border rounded-2xl py-3 px-4 text-sm bg-surface text-ink transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm outline-none"
                />
                {solarDate && recurrence !== 'lunar_yearly' && (
                  <p className="text-xs text-ink-faint ml-0.5 mt-1.5">Âm lịch: <span className="font-bold text-secondary-dark">{lunar.lunarDay}/{lunar.lunarMonth}{lunar.isLeapMonth ? ' (nhuận)' : ''}</span></p>
                )}
              </div>

              <div>
                <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Lặp lại</label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Lặp lại">
                  {RECURRENCE_OPTIONS.map(o => (
                    <button key={o.value} type="button" role="radio" aria-checked={recurrence === o.value}
                      onClick={() => { setRecurrence(o.value); setRecurrenceTouched(true) }} className={chip(recurrence === o.value)}>
                      {o.label}
                    </button>
                  ))}
                </div>
                {recurrence === 'lunar_yearly' && (
                  <div className="mt-3 p-3 rounded-2xl bg-secondary-light/50 border border-dashed border-secondary/40">
                    <p className="text-xs font-bold text-secondary-dark mb-2 flex items-center gap-1.5"><Icon name="yin-yang" size={14} /> Ngày âm lịch (sửa ở đây sẽ tự đổi ngày ở trên)</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="Ngày âm" type="number" min="1" max="30" value={lunarDay}
                        onChange={e => { setLunarDay(e.target.value); const d = parseInt(e.target.value); if (d >= 1 && d <= 30) applyLunar(d, parseInt(lunarMonth) || 0, isLeap) }} />
                      <Input label="Tháng âm" type="number" min="1" max="12" value={lunarMonth}
                        onChange={e => { setLunarMonth(e.target.value); const m = parseInt(e.target.value); if (m >= 1 && m <= 12) applyLunar(parseInt(lunarDay) || 0, m, isLeap) }} />
                    </div>
                    <label className="flex items-center gap-2.5 cursor-pointer mt-3 ml-0.5">
                      <input type="checkbox" checked={isLeap} onChange={e => { setIsLeap(e.target.checked); applyLunar(parseInt(lunarDay) || 0, parseInt(lunarMonth) || 0, e.target.checked) }}
                        className="rounded border-border w-4 h-4 text-primary focus:ring-primary/20" />
                      <span className="text-sm font-bold text-ink-soft">Tháng nhuận</span>
                    </label>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Nhắc trước</label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Nhắc trước">
                  {REMIND_OPTIONS.map(o => (
                    <button key={o.value} type="button" role="radio" aria-checked={remindDays === o.value}
                      onClick={() => setRemindDays(o.value)} className={chip(remindDays === o.value)}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {evError && <p className="text-sm font-semibold text-danger" role="alert">{evError}</p>}

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Hủy</Button>
                <Button type="submit" loading={evLoading} disabled={atEventLimit} className="flex-[2]">Lưu</Button>
              </div>
            </form>
          </Card>
        </>
      )}

      {/* ── Memory tab ── */}
      {tab === 'memory' && (
        <>
          {prefillEventId && (
            <div className="rounded-2xl bg-primary-light border border-primary/30 px-4 py-3 flex items-center gap-3">
              <Icon name="calendar" size={18} className="text-primary flex-shrink-0" />
              <p className="text-sm font-semibold text-primary flex-1">
                Kỷ niệm này sẽ được gắn với sự kiện: <span className="font-bold">{prefillTitle || 'Sự kiện lịch'}</span>
              </p>
            </div>
          )}

          {storageFull && (
            <div className="rounded-2xl bg-danger-light border border-danger/30 px-4 py-3 flex items-start gap-3">
              <Icon name="warning" size={18} className="text-danger flex-shrink-0 mt-0.5" />
              <p className="text-sm font-semibold text-danger flex-1">
                Đã đầy dung lượng lưu trữ. Bạn vẫn có thể tạo kỷ niệm nhưng không thể tải ảnh lên.{' '}
                <button onClick={() => navigate('/subscription')} className="underline">Nâng cấp gói</button> để có thêm dung lượng.
              </p>
            </div>
          )}

          <Card padding="lg" className="bg-surface">
            <form onSubmit={handleMemorySubmit} className="flex flex-col gap-5">
              <Input
                label="Tên kỷ niệm *"
                placeholder="Sinh nhật ông 80 tuổi"
                value={memTitle}
                onChange={e => setMemTitle(e.target.value)}
                error={memErrors.title}
                autoFocus={tab === 'memory'}
              />
              <Input
                label="Ngày diễn ra *"
                type="date"
                value={memDate}
                onChange={e => setMemDate(e.target.value)}
                error={memErrors.date}
              />
              <Textarea
                label="Mô tả kỷ niệm (tùy chọn)"
                placeholder="Kể về câu chuyện, cảm xúc hoặc những điều đặc biệt diễn ra..."
                value={memDesc}
                onChange={e => setMemDesc(e.target.value)}
                rows={4}
              />

              {appConfig?.family_tree && currentFamily?.family_group_id && (
                <PersonPicker gid={currentFamily.family_group_id} value={memPeople} onChange={setMemPeople} />
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-ink-soft ml-0.5">Ai xem được kỷ niệm này?</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setMemScope('family')}
                    className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition-colors ${memScope === 'family' ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-soft'}`}>
                    Chỉ gia đình mình
                  </button>
                  <button type="button" onClick={() => setMemScope('group')}
                    className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition-colors ${memScope === 'group' ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-soft'}`}>
                    Cả dòng họ
                  </button>
                </div>
              </div>

              {memErrors.form && <p className="text-sm font-semibold text-danger">{memErrors.form}</p>}

              <div className="flex gap-4 pt-4">
                <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Hủy bỏ</Button>
                <Button type="submit" loading={memLoading} className="flex-1">Lưu & thêm ảnh</Button>
              </div>
            </form>
          </Card>
        </>
      )}
    </div>
  )
}
