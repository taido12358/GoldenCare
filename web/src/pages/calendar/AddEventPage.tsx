import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, EventType, Recurrence } from '../../services/calendarService'
import { PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { isoToLunar, lunarToISO } from '../../utils/lunarCalendar'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

// Chỉ giữ những kiểu lặp người dùng thật sự cần; hằng ngày không còn ở đây.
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

/** Đoán loại sự kiện từ tên để các màn khác vẫn hiện đúng biểu tượng — người dùng không phải chọn. */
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

/**
 * Thêm ngày đặc biệt — chỉ hỏi 3 thứ: TÊN, LẶP LẠI, NHẮC TRƯỚC (ngày lấy sẵn từ ô vừa chọn trên lịch).
 * Mọi thứ khác (loại, phân loại, riêng tư, ghi chú…) dùng giá trị mặc định hợp lý; sửa thêm ở trang chi tiết.
 */
export default function AddEventPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const currentPlan = useCurrentPlan()
  const monthLimit = EVENT_MONTH_LIMITS[currentPlan]
  const [monthEventCount, setMonthEventCount] = useState<number | null>(null)

  // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
  const todayIso = localIso(new Date())
  const paramDate = searchParams.get('date')
  const initialDate = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : todayIso

  const [title, setTitle] = useState('')
  const [solarDate, setSolarDate] = useState(initialDate)
  const [recurrence, setRecurrence] = useState<Recurrence>('yearly')
  const [recurrenceTouched, setRecurrenceTouched] = useState(false)
  const [remindDays, setRemindDays] = useState(3)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const lunar = useMemo(() => isoToLunar(solarDate || todayIso), [solarDate, todayIso])
  const [lunarDay, setLunarDay] = useState(String(lunar.lunarDay))
  const [lunarMonth, setLunarMonth] = useState(String(lunar.lunarMonth))
  const [isLeap, setIsLeap] = useState(lunar.isLeapMonth)

  // "Giỗ" thường theo âm lịch: gợi ý sẵn nếu người dùng chưa tự chọn kiểu lặp.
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

  // Đồng bộ Âm ↔ Dương (chỉ hiện ô âm khi chọn lặp theo âm lịch)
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
    setLoading(true)
    setError('')
    try {
      const l = isoToLunar(solarDate)
      const res = await calendarService.createEvent(currentFamily.id, {
        title: title.trim(),
        event_type: inferEventType(title),
        solar_date: solarDate,
        lunar_month: l.lunarMonth,
        lunar_day: l.lunarDay,
        is_leap_month: l.isLeapMonth,
        recurrence,
        remind_days_before: remindDays,
      })
      navigate(`/calendar?date=${res.data.data.event.solar_date ?? solarDate}`)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Chưa thêm được, bạn thử lại nhé'))
    } finally {
      setLoading(false)
    }
  }

  const atEventLimit = monthLimit !== undefined && monthEventCount !== null && monthEventCount >= monthLimit
  const chip = (on: boolean) => `px-4 py-3 rounded-2xl border-2 text-sm font-bold transition-[border-color,background-color,color] active:scale-95 ${on ? 'border-primary bg-primary-light/60 text-primary' : 'border-border bg-surface text-ink-soft hover:border-ink-faint/50'}`

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="calendar" size={22} />}
        title="Thêm ngày đặc biệt"
        subtitle="Chỉ cần tên, kiểu lặp lại và nhắc trước"
        backTo="/calendar"
        backLabel="Quay lại Lịch"
      />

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
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <Input
            label="Tên ngày đặc biệt"
            placeholder="Sinh nhật mẹ, giỗ ông nội…"
            value={title}
            onChange={e => { setTitle(e.target.value); setError('') }}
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

          {error && <p className="text-sm font-semibold text-danger" role="alert">{error}</p>}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Hủy</Button>
            <Button type="submit" loading={loading} disabled={atEventLimit} className="flex-[2]">Lưu</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
