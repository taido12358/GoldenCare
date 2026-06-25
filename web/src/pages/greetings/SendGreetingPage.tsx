import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Textarea, Select } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { PageHeader } from '../../components/PageHeader'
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
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="💌"
        title="Gửi lời chúc"
        subtitle="Gửi những thông điệp yêu thương, ấm áp tới người thân yêu"
        backTo="/greetings"
        backLabel="Quay lại Lời chúc"
      />

      <Card padding="lg" className="bg-white space-y-5">
        <Select 
          label="Người nhận *" 
          value={receiverId} 
          onChange={e => setReceiverId(e.target.value)} 
          options={memberOptions} 
          error={errors.receiver} 
        />
        <Select 
          label="Dịp lễ (tùy chọn)" 
          value={occasion} 
          onChange={e => setOccasion(e.target.value)} 
          options={occasionOptions} 
        />

        {/* Templates */}
        {templates.length > 0 && (
          <div className="space-y-2.5">
            <label className="text-sm font-bold text-ink-soft block ml-0.5">💡 Chọn mẫu lời chúc nhanh</label>
            <div className="flex flex-wrap gap-2">
              {GREETING_STYLES.map(s => (
                <button 
                  key={s.id} 
                  type="button" 
                  onClick={() => {
                    const t = templates.find(t => t.style === s.id)
                    if (t) setContent(t.content)
                  }}
                  className="px-3.5 py-2 rounded-xl border border-border/80 text-xs font-bold text-ink-soft bg-slate-50 hover:bg-primary-light hover:border-primary hover:text-primary transition-all active:scale-95 cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <Textarea 
          label="Nội dung lời chúc *" 
          placeholder="Hãy viết những lời chúc đong đầy yêu thương..." 
          value={content} 
          onChange={e => setContent(e.target.value)} 
          rows={5} 
          error={errors.content} 
        />

        {/* Preview receiver card */}
        {receiverId && (
          <div className="flex items-center gap-3.5 p-4 bg-gradient-to-r from-primary-light/50 to-primary-light/20 rounded-2xl border border-primary/10">
            <Avatar name={members.find(m => m.user_id === receiverId)?.name} size="sm" />
            <p className="text-sm font-medium text-ink-soft">
              Lời chúc sẽ được gửi tới <strong>{members.find(m => m.user_id === receiverId)?.name}</strong>
            </p>
          </div>
        )}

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
            type="button" 
            loading={loading} 
            className="flex-1" 
            onClick={handleSubmit}
          >
            💌 Gửi lời chúc
          </Button>
        </div>
      </Card>
    </div>
  )
}
