import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Textarea, Select } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { useFamilyStore } from '../../store/useFamilyStore'
import { greetingService, GreetingTemplate } from '../../services/greetingService'
import { GREETING_OCCASIONS, GREETING_STYLES } from '../../config/constants'

export default function SendGreetingPage() {
  const navigate = useNavigate()
  const { currentFamily, members } = useFamilyStore()
  const [receiverId, setReceiverId] = useState('')
  const [content, setContent] = useState('')
  const [occasion, setOccasion] = useState('')
  const [templates, setTemplates] = useState<GreetingTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    greetingService.getTemplates().then(r => setTemplates(r.data.data.templates)).catch(() => {})
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!receiverId) errs.receiver = 'Chọn người nhận'
    if (!content.trim()) errs.content = 'Vui lòng nhập nội dung'
    setErrors(errs)
    if (Object.keys(errs).length > 0 || !currentFamily) return

    setLoading(true)
    try {
      await greetingService.sendGreeting(currentFamily.id, { receiver_id: receiverId, content: content.trim(), occasion: occasion || undefined })
      navigate('/greetings')
    } catch {
      setErrors({ form: 'Không thể gửi lời chúc' })
    } finally { setLoading(false) }
  }

  const memberOptions = members.map(m => ({ value: m.user_id, label: m.name }))
  memberOptions.unshift({ value: '', label: '— Chọn người nhận —' })

  const occasionOptions = ['', ...GREETING_OCCASIONS].map(o => ({ value: o, label: o || '— Dịp lễ (tuỳ chọn) —' }))

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">Gửi lời chúc</h1>

      <div className="bg-surface rounded-2xl border border-border p-6 space-y-4">
        <Select label="Người nhận *" value={receiverId} onChange={e => setReceiverId(e.target.value)} options={memberOptions} error={errors.receiver} />
        <Select label="Dịp lễ" value={occasion} onChange={e => setOccasion(e.target.value)} options={occasionOptions} />

        {/* Templates */}
        {templates.length > 0 && (
          <div>
            <label className="text-sm font-medium text-ink block mb-2">Mẫu lời chúc</label>
            <div className="flex flex-wrap gap-2">
              {GREETING_STYLES.map(s => (
                <button key={s.id} type="button" onClick={() => {
                  const t = templates.find(t => t.style === s.id)
                  if (t) setContent(t.content)
                }}
                  className="px-3 py-1.5 rounded-full border border-border text-xs hover:bg-primary-light hover:border-primary hover:text-primary transition-colors">
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <Textarea label="Nội dung *" placeholder="Viết lời chúc của bạn..." value={content} onChange={e => setContent(e.target.value)} rows={5} error={errors.content} />

        {/* Preview receiver */}
        {receiverId && (
          <div className="flex items-center gap-3 p-3 bg-bg rounded-xl">
            <Avatar name={members.find(m => m.user_id === receiverId)?.name} size="sm" />
            <p className="text-sm text-ink">Gửi tới <strong>{members.find(m => m.user_id === receiverId)?.name}</strong></p>
          </div>
        )}

        {errors.form && <p className="text-sm text-danger">{errors.form}</p>}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Huỷ</Button>
          <Button type="button" loading={loading} className="flex-1" onClick={handleSubmit}>💌 Gửi</Button>
        </div>
      </div>
    </div>
  )
}
