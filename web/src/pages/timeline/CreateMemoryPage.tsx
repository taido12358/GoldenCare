import { useState, useEffect } from 'react'
import { Card } from '../../components/Card'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService } from '../../services/memoryService'
import { subscriptionService } from '../../services/subscriptionService'
import { PersonPicker } from '../../components/familyTree/PersonPicker'
import { memoryPeopleService, type PersonBrief } from '../../services/familyTreeService'
import { useAppConfig } from '../../hooks/useAppConfig'

export default function CreateMemoryPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily } = useFamilyStore()
  const [storageFull, setStorageFull] = useState(false)

  // Pre-fill từ URL params khi navigate từ Calendar hoặc EventDetail
  const prefillEventId = searchParams.get('event_id') ?? ''
  const prefillTitle = searchParams.get('title') ?? ''
  const prefillDate = searchParams.get('date') ?? ''

  const [title, setTitle] = useState(prefillTitle)
  // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
  const [date, setDate] = useState(() => {
    if (prefillDate) return prefillDate
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
  const [desc, setDesc] = useState('')
  const appConfig = useAppConfig()
  const [people, setPeople] = useState<PersonBrief[]>([])
  // ADR-0011: 'group' = cả dòng họ xem được (giỗ tổ, họp mặt), mặc định 'family' (chỉ nhà mình —
  // hành vi cũ, không đổi). Mọi gia đình đều có family_group_id từ migration 026 nên luôn hiện lựa
  // chọn này (không cần điều kiện ẩn/hiện theo có dòng họ hay không).
  const [scope, setScope] = useState<'family' | 'group'>('family')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!currentFamily) return
    subscriptionService.getCurrentSubscription(currentFamily.id)
      .then(r => {
        const s = r.data.data
        if (s.storage_limit_bytes > 0 && s.storage_used_bytes >= s.storage_limit_bytes) setStorageFull(true)
      })
      .catch(() => {})
  }, [currentFamily])

  const validate = () => {
    const e: Record<string, string> = {}
    if (!title.trim()) e.title = 'Vui lòng nhập tên kỷ niệm'
    if (!date) e.date = 'Vui lòng chọn ngày'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !currentFamily) return
    setLoading(true)
    try {
      const res = await memoryService.createMemory(currentFamily.id, { title: title.trim(), event_date: date, description: desc.trim() || undefined, visibility_scope: scope, event_id: prefillEventId || undefined })
      // Cây dòng họ (TASK-046): gắn người có mặt; lỗi không làm hỏng việc tạo kỷ niệm.
      if (people.length > 0) await memoryPeopleService.setMemoryPersons(currentFamily.id, res.data.data.memory.id, people.map(p => p.id)).catch(() => {})
      // Theo góp ý Gemini UI/UX: form này chỉ tạo phần chữ, ảnh phải thêm riêng ở trang chi tiết
      // (2 bước tách rời) — người dùng dễ tưởng đã "xong" sau khi bấm lưu rồi quên quay lại thêm
      // ảnh. Truyền cờ justCreated để trang chi tiết chủ động nhắc thêm ảnh ngay khi vừa điều
      // hướng tới, thay vì im lặng hiện 1 trang trống.
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch {
      setErrors({ form: 'Không thể tạo kỷ niệm. Vui lòng thử lại.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="camera" size={22} />}
        title="Tạo kỷ niệm mới"
        subtitle="Lưu giữ khoảnh khắc ấm áp bên người thân"
        backTo="/memories"
        backLabel="Quay lại Dòng thời gian"
      />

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
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Input 
            label="Tên kỷ niệm *" 
            placeholder="Sinh nhật ông 80 tuổi" 
            value={title} 
            onChange={e => setTitle(e.target.value)} 
            error={errors.title} 
            autoFocus 
          />
          <Input 
            label="Ngày diễn ra *" 
            type="date" 
            value={date} 
            onChange={e => setDate(e.target.value)} 
            error={errors.date} 
          />
          <Textarea
            label="Mô tả kỷ niệm (tùy chọn)"
            placeholder="Kể về câu chuyện, cảm xúc hoặc những điều đặc biệt diễn ra..."
            value={desc}
            onChange={e => setDesc(e.target.value)}
            rows={5}
          />

          {appConfig?.family_tree && currentFamily?.family_group_id && (<PersonPicker gid={currentFamily.family_group_id} value={people} onChange={setPeople} />)}


          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-ink-soft ml-0.5">Ai xem được kỷ niệm này?</label>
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
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => navigate(-1)} 
              className="flex-1"
            >
              Hủy bỏ
            </Button>
            {/* "Lưu & thêm ảnh" thay vì "Lưu kỷ niệm" — định hình trước kỳ vọng rằng bước tiếp
                theo là thêm ảnh, tránh cảm giác "đã xong" ngay sau khi bấm (góp ý Gemini UI/UX). */}
            <Button
              type="submit"
              loading={loading}
              className="flex-1"
            >
              Lưu & thêm ảnh
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
