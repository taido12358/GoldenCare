import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService } from '../../services/memoryService'

export default function CreateMemoryPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [desc, setDesc] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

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
      const res = await memoryService.createMemory(currentFamily.id, { title: title.trim(), event_date: date, description: desc.trim() || undefined })
      navigate(`/memories/${res.data.data.memory.id}`)
    } catch {
      setErrors({ form: 'Không thể tạo kỷ niệm. Vui lòng thử lại.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6 transition-colors">
        ← Quay lại
      </button>
      <h1 className="text-2xl font-bold text-ink mb-6">Tạo kỷ niệm mới</h1>

      <div className="bg-surface rounded-2xl border border-border p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Tên kỷ niệm *" placeholder="Sinh nhật ông 80 tuổi" value={title} onChange={e => setTitle(e.target.value)} error={errors.title} autoFocus />
          <Input label="Ngày diễn ra *" type="date" value={date} onChange={e => setDate(e.target.value)} error={errors.date} />
          <Textarea label="Mô tả (tuỳ chọn)" placeholder="Kể về kỷ niệm này..." value={desc} onChange={e => setDesc(e.target.value)} rows={4} />
          {errors.form && <p className="text-sm text-danger">{errors.form}</p>}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Huỷ</Button>
            <Button type="submit" loading={loading} className="flex-1">Tạo kỷ niệm</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
