import { useState } from 'react'
import { Card } from '../../components/Card'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { useFamilyStore } from '../../store/useFamilyStore'
import { memoryService } from '../../services/memoryService'

export default function CreateMemoryPage() {
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const [title, setTitle] = useState('')
  // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
  const [date, setDate] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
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

      <Card padding="lg" className="bg-wood-soft">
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
