import { useState } from 'react'
import { Card } from '../../components/Card'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea, Select } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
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
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="📅"
        title="Thêm sự kiện"
        subtitle="Tạo ngày kỷ niệm, ngày lễ hoặc ngày giỗ nhắc nhở gia đình"
        backTo="/calendar"
        backLabel="Quay lại Lịch"
      />

      <Card padding="lg" className="bg-white">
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
              onChange={e => setSolarDate(e.target.value)}
              className="w-full border border-border rounded-2xl py-3 px-4 text-sm bg-white/70 backdrop-blur-sm text-ink transition-all duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm outline-none" 
            />
          </div>

          <div className="bg-amber-50/50 p-4 rounded-2xl border border-dashed border-amber-200/80 space-y-4">
            <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5 uppercase tracking-wide">
              <span>☯️</span> Thiết lập ngày Âm lịch (nếu có)
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Input 
                label="Tháng Âm" 
                type="number" 
                min="1" 
                max="12" 
                placeholder="6" 
                value={lunarMonth} 
                onChange={e => setLunarMonth(e.target.value)} 
              />
              <Input 
                label="Ngày Âm" 
                type="number" 
                min="1" 
                max="30" 
                placeholder="15" 
                value={lunarDay} 
                onChange={e => setLunarDay(e.target.value)} 
              />
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer ml-0.5">
              <input 
                type="checkbox" 
                checked={isLeap} 
                onChange={e => setIsLeap(e.target.checked)} 
                className="rounded border-border w-4 h-4 text-primary focus:ring-primary/20" 
              />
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
              { value: '14', label: 'Trước 2 tuần' }
            ]} 
          />

          <Textarea 
            label="Ghi chú thêm" 
            placeholder="Mô tả công việc chuẩn bị, người phụ trách..." 
            value={notes} 
            onChange={e => setNotes(e.target.value)} 
            rows={3} 
          />
          
          {errors.form && <p className="text-sm font-semibold text-danger">{errors.form}</p>}

          <div className="flex gap-4 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => navigate(-1)} 
              className="flex-1"
            >
              Hủy bỏ
            </Button>
            <Button 
              type="submit" 
              loading={loading} 
              className="flex-1"
            >
              Lưu sự kiện
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
