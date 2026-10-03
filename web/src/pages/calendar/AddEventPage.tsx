import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea, Select } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, EventType, Recurrence, EventCategory } from '../../services/calendarService'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { UpgradePrompt } from '../../components/UpgradePrompt'
import { palette } from '../../config/theme'
import { isoToLunar, lunarToISO } from '../../utils/lunarCalendar'

const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: 'none', label: 'Không lặp lại' },
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'monthly', label: 'Hằng tháng' },
  { value: 'yearly', label: 'Hằng năm (Dương lịch)' },
  { value: 'lunar_yearly', label: 'Hằng năm (Âm lịch)' },
]

const EVENT_MONTH_LIMITS: Partial<Record<PlanId, number>> = { free: 3, basic: 10 }

export default function AddEventPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const currentPlan = useCurrentPlan()
  const monthLimit = EVENT_MONTH_LIMITS[currentPlan]
  const [monthEventCount, setMonthEventCount] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState<EventType>('birthday')
  // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
  const nowLocal = new Date()
  const todayIso = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`
  const todayLunar = isoToLunar(todayIso)
  const [solarDate, setSolarDate] = useState(todayIso)
  const [lunarMonth, setLunarMonth] = useState(String(todayLunar.lunarMonth))
  const [lunarDay, setLunarDay] = useState(String(todayLunar.lunarDay))
  const [isLeap, setIsLeap] = useState(todayLunar.isLeapMonth)
  const [recurrence, setRecurrence] = useState<Recurrence>('yearly')
  const [remindDays, setRemindDays] = useState('3')
  const [notes, setNotes] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  // ADR-0011: 'group' = cả dòng họ xem được (giỗ tổ, họp mặt), mặc định 'family' (chỉ nhà mình).
  const [scope, setScope] = useState<'family' | 'group'>('family')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [categories, setCategories] = useState<EventCategory[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [showCatForm, setShowCatForm] = useState(false)
  const [catName, setCatName] = useState('')
  const [catIcon, setCatIcon] = useState('📅')
  const [catColor, setCatColor] = useState<string>(palette.primary.DEFAULT)

  useEffect(() => {
    if (!currentFamily) return
    calendarService.getCategories(currentFamily.id)
      .then(r => setCategories(r.data.data.categories)).catch(() => {})
  }, [currentFamily])

  // Đếm số sự kiện đã tạo trong tháng này nếu gói có giới hạn
  useEffect(() => {
    if (!currentFamily || monthLimit === undefined) return
    const now = new Date()
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    calendarService.getEventsByMonth(currentFamily.id, month)
      .then(r => setMonthEventCount(r.data.data.events.length))
      .catch(() => {})
  }, [currentFamily, monthLimit])

  // Tự chuyển đổi Âm ↔ Dương khi nhập.
  const onSolarChange = (iso: string) => {
    setSolarDate(iso)
    if (!iso) return
    const l = isoToLunar(iso)
    setLunarMonth(String(l.lunarMonth))
    setLunarDay(String(l.lunarDay))
    setIsLeap(l.isLeapMonth)
  }
  const applyLunar = (month: number, day: number, leap: boolean) => {
    if (!month || !day || !solarDate) return
    const ly = isoToLunar(solarDate).lunarYear
    const iso = lunarToISO(ly, month, day, leap)
    if (iso) setSolarDate(iso)
  }
  const onLunarMonth = (v: string) => {
    setLunarMonth(v)
    const m = parseInt(v)
    if (m >= 1 && m <= 12) applyLunar(m, parseInt(lunarDay) || 0, isLeap)
  }
  const onLunarDay = (v: string) => {
    setLunarDay(v)
    const d = parseInt(v)
    if (d >= 1 && d <= 30) applyLunar(parseInt(lunarMonth) || 0, d, isLeap)
  }
  const onLeapChange = (v: boolean) => {
    setIsLeap(v)
    applyLunar(parseInt(lunarMonth) || 0, parseInt(lunarDay) || 0, v)
  }

  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState('')

  const handleCreateCategory = async () => {
    if (!currentFamily || !catName.trim()) return
    setCatSaving(true)
    setCatError('')
    try {
      const r = await calendarService.createCategory(currentFamily.id, {
        name: catName.trim(), color: catColor, icon: catIcon || '📅',
      })
      const cat = r.data.data.category
      setCategories(prev => [...prev, cat])
      setCategoryId(cat.id)
      setShowCatForm(false)
      setCatName('')
    } catch {
      setCatError('Không lưu được phân loại. Kiểm tra server đã chạy và đã chạy "npm run migrate".')
    } finally {
      setCatSaving(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setErrors({ title: 'Vui lòng nhập tên sự kiện' }); return }
    if (!currentFamily) return
    setLoading(true)
    try {
      const res = await calendarService.createEvent(currentFamily.id, {
        title: title.trim(), event_type: eventType,
        solar_date: solarDate,
        lunar_month: lunarMonth ? parseInt(lunarMonth) : undefined,
        lunar_day: lunarDay ? parseInt(lunarDay) : undefined,
        is_leap_month: isLeap,
        recurrence,
        category_id: categoryId || null,
        is_private: isPrivate,
        remind_days_before: parseInt(remindDays) || 3,
        notes: notes.trim() || undefined,
        visibility_scope: scope,
      })
      navigate(`/calendar/event/${res.data.data.event.id}`)
    } catch {
      setErrors({ form: 'Không thể thêm sự kiện' })
    } finally {
      setLoading(false)
    }
  }

  const eventTypeOptions = Object.entries(EVENT_TYPES).map(([k, v]) => ({ value: k, label: `${v.icon} ${v.label}` }))
  const categoryOptions = [
    { value: '', label: '— Không phân loại —' },
    ...categories.map(c => ({ value: c.id, label: `${c.icon} ${c.name}` })),
  ]

  const atEventLimit = monthLimit !== undefined && monthEventCount !== null && monthEventCount >= monthLimit

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="calendar" size={22} />}
        title="Thêm sự kiện"
        subtitle="Tạo ngày kỷ niệm, ngày lễ hoặc ngày giỗ nhắc nhở gia đình"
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
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input
            label="Tên sự kiện *"
            placeholder="Sinh nhật ông, ngày giỗ bà..."
            value={title}
            onChange={e => setTitle(e.target.value)}
            error={errors.title}
            autoFocus
          />
          <Select
            label="Loại sự kiện"
            value={eventType}
            onChange={e => setEventType(e.target.value as EventType)}
            options={eventTypeOptions}
          />

          <div>
            <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Ngày Dương lịch *</label>
            <input
              type="date"
              value={solarDate}
              onChange={e => onSolarChange(e.target.value)}
              className="w-full border border-border rounded-2xl py-3 px-4 text-sm bg-surface/70 backdrop-blur-sm text-ink transition-[border-color,box-shadow] duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm outline-none"
            />
            {solarDate && (
              <p className="text-xs text-ink-faint ml-0.5 mt-1.5">
                <Icon name="yin-yang" size={12} className="inline -mt-0.5" /> Tương ứng Âm lịch: <span className="font-bold text-secondary-dark">{lunarDay}/{lunarMonth}{isLeap ? ' (nhuận)' : ''}</span> — tự động tính
              </p>
            )}
          </div>

          <div>
            <Select
              label={<span className="inline-flex items-center gap-1"><Icon name="refresh" size={13} /> Lặp lại</span>}
              value={recurrence}
              onChange={e => setRecurrence(e.target.value as Recurrence)}
              options={RECURRENCE_OPTIONS}
            />
            <p className="text-xs text-ink-faint ml-0.5 mt-1.5">
              Giỗ theo Âm lịch → chọn "Hằng năm (Âm lịch)" và điền ngày Âm bên dưới.
            </p>
          </div>

          {/* Phân loại dùng chung cả gia đình */}
          <div>
            <div className="flex items-end justify-between mb-2">
              <label className="text-sm font-bold text-ink-soft ml-0.5">Phân loại</label>
              <button type="button" onClick={() => setShowCatForm(s => !s)} className="text-xs font-bold text-primary hover:text-primary-dark">
                {showCatForm ? 'Đóng' : '+ Tạo phân loại'}
              </button>
            </div>
            <Select value={categoryId} onChange={e => setCategoryId(e.target.value)} options={categoryOptions} />
            {showCatForm && (
              <div className="mt-3 p-3 rounded-2xl bg-warm-50 border border-border/70 flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-3">
                  <Input label="Tên" placeholder="Họp mặt" value={catName} onChange={e => setCatName(e.target.value)} />
                  <Input label="Icon" placeholder="🎉" value={catIcon} onChange={e => setCatIcon(e.target.value)} />
                  <div>
                    <label className="text-sm font-bold text-ink-soft block mb-2 ml-0.5">Màu</label>
                    <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)}
                      className="w-full h-[46px] rounded-2xl border border-border cursor-pointer" />
                  </div>
                </div>
                {catError && <p className="text-xs font-semibold text-danger">{catError}</p>}
                <Button type="button" size="sm" onClick={handleCreateCategory} disabled={!catName.trim()} loading={catSaving}>
                  Lưu phân loại
                </Button>
              </div>
            )}
          </div>

          <div className="bg-secondary-light/50 p-4 rounded-2xl border border-dashed border-secondary/40 space-y-4">
            <p className="text-xs font-bold text-secondary-dark flex items-center gap-1.5 uppercase tracking-wide">
              <Icon name="yin-yang" size={14} /> Ngày Âm lịch — sửa ở đây sẽ tự tính lại ngày Dương
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Tháng Âm" type="number" min="1" max="12" placeholder="6" value={lunarMonth} onChange={e => onLunarMonth(e.target.value)} />
              <Input label="Ngày Âm" type="number" min="1" max="30" placeholder="15" value={lunarDay} onChange={e => onLunarDay(e.target.value)} />
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer ml-0.5">
              <input type="checkbox" checked={isLeap} onChange={e => onLeapChange(e.target.checked)} className="rounded border-border w-4 h-4 text-primary focus:ring-primary/20" />
              <span className="text-sm font-bold text-ink-soft">Đây là tháng nhuận</span>
            </label>
          </div>

          <Select
            label="Nhắc nhở trước"
            value={remindDays}
            onChange={e => setRemindDays(e.target.value)}
            options={[
              { value: '1', label: 'Trước 1 ngày' },
              { value: '3', label: 'Trước 3 ngày' },
              { value: '7', label: 'Trước 1 tuần' },
              { value: '14', label: 'Trước 2 tuần' },
            ]}
          />

          {/* Riêng tư (Commad.md #6) */}
          <label className="flex items-start gap-3 cursor-pointer p-4 rounded-2xl border border-border/70 bg-surface">
            <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="mt-1 rounded border-border w-4 h-4 text-primary focus:ring-primary/20" />
            <span>
              <span className="text-sm font-bold text-ink-soft block">Chỉ riêng tôi thấy</span>
              <span className="text-xs text-muted">Tắt = cả gia đình cùng thấy lịch này. Bật = chỉ mình bạn thấy.</span>
            </span>
          </label>

          <Textarea label="Ghi chú thêm" placeholder="Mô tả công việc chuẩn bị, người phụ trách..." value={notes} onChange={e => setNotes(e.target.value)} rows={3} />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-ink-soft ml-0.5">Ai xem được sự kiện này?</label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setScope('family')}
                className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition-colors ${scope === 'family' ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-soft'}`}>
                Chỉ gia đình mình
              </button>
              <button type="button" onClick={() => setScope('group')}
                className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition-colors ${scope === 'group' ? 'border-primary bg-primary-light text-primary' : 'border-border text-ink-soft'}`}>
                Cả dòng họ
              </button>
            </div>
          </div>

          {errors.form && <p className="text-sm font-semibold text-danger">{errors.form}</p>}

          <div className="flex gap-4 pt-4">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Hủy bỏ</Button>
            <Button type="submit" loading={loading} disabled={atEventLimit} className="flex-1">Lưu sự kiện</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
