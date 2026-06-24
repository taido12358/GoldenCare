import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea, Select } from '../../components/Input'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, EventType } from '../../services/calendarService'
import { EVENT_TYPES } from '../../config/constants'

export default function AddEventPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [title, setTitle] = useState('')
  const [eventType, setEventType] = useState<EventType>('birthday')
  const [solarDate, setSolarDate] = useState(new Date().toISOString().split('T')[0])
  const [lunarMonth, setLunarMonth] = useState('')
  const [lunarDay, setLunarDay] = useState('')
  const [isLeap, setIsLeap] = useState(false)
  const [remindDays, setRemindDays] = useState('3')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setErrors({ title: 'Vui lòng nhập tên sự kiện' }); return }
    if (!currentFamily) return
    setLoading(true)
    try {
      await calendarService.createEvent(currentFamily.id, {
        title: title.trim(), event_type: eventType,
        solar_date: solarDate,
        lunar_month: lunarMonth ? parseInt(lunarMonth) : undefined,
        lunar_day: lunarDay ? parseInt(lunarDay) : undefined,
        is_leap_month: isLeap,
        remind_days_before: parseInt(remindDays) || 3,
        notes: notes.trim() || undefined,
      })
      navigate('/calendar')
    } catch {
      setErrors({ form: 'Không thể thêm sự kiện' })
    } finally {
      setLoading(false)
    }
  }

  const eventTypeOptions = Object.entries(EVENT_TYPES).map(([k, v]) => ({ value: k, label: `${v.icon} ${v.label}` }))

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">Thêm sự kiện</h1>

      <div className="bg-surface rounded-2xl border border-border p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Tên sự kiện *" placeholder="Sinh nhật ông" value={title} onChange={e => setTitle(e.target.value)} error={errors.title} autoFocus />
          <Select label="Loại sự kiện" value={eventType} onChange={e => setEventType(e.target.value as EventType)} options={eventTypeOptions} />

          <div>
            <label className="text-sm font-medium text-ink block mb-2">Ngày Dương lịch *</label>
            <input type="date" value={solarDate} onChange={e => setSolarDate(e.target.value)}
              className="w-full border border-border rounded-xl py-2.5 px-3.5 text-sm bg-white text-ink focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Tháng Âm lịch" type="number" min="1" max="12" placeholder="6" value={lunarMonth} onChange={e => setLunarMonth(e.target.value)} />
            <Input label="Ngày Âm lịch" type="number" min="1" max="30" placeholder="15" value={lunarDay} onChange={e => setLunarDay(e.target.value)} />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isLeap} onChange={e => setIsLeap(e.target.checked)} className="rounded border-border" />
            <span className="text-sm text-ink">Tháng nhuận</span>
          </label>

          <Select label="Nhắc trước (ngày)" value={remindDays} onChange={e => setRemindDays(e.target.value)}
            options={[{ value: '1', label: '1 ngày' }, { value: '3', label: '3 ngày' }, { value: '7', label: '7 ngày' }, { value: '14', label: '2 tuần' }]} />

          <Textarea label="Ghi chú" placeholder="Thêm ghi chú..." value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
          {errors.form && <p className="text-sm text-danger">{errors.form}</p>}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Huỷ</Button>
            <Button type="submit" loading={loading} className="flex-1">Lưu sự kiện</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
