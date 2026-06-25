import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { PageHeader } from '../../components/PageHeader'
import { HEALTH_DEFAULTS } from '../../config/constants'

export default function StepsPage() {
  const { user } = useAuthStore()
  const today = new Date().toISOString().split('T')[0]
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [steps, setSteps] = useState('')
  const [goal, setGoal] = useState(String(HEALTH_DEFAULTS.stepGoal))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!user) return
    healthService.getRecord(today, user.id).then(r => {
      setRecord(r.data.data)
      setSteps(String(r.data.data.steps))
      setGoal(String(r.data.data.step_goal))
    }).catch(() => {})
  }, [user, today])

  const handleSave = async () => {
    if (!user) return
    setLoading(true)
    try {
      const res = await healthService.upsertRecord(today, { steps: parseInt(steps) || 0, step_goal: parseInt(goal) || HEALTH_DEFAULTS.stepGoal })
      setRecord(res.data.data)
      alert('Đã lưu!')
    } catch { alert('Lỗi lưu dữ liệu') }
    finally { setLoading(false) }
  }

  const pct = Math.min(((record?.steps ?? 0) / (record?.step_goal ?? HEALTH_DEFAULTS.stepGoal)) * 100, 100)

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="🚶"
        title="Bước chân hôm nay"
        subtitle="Đếm bước chân để rèn luyện tim mạch và tăng cường sức dẻo dai"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-white space-y-6">
        <div className="text-center space-y-1">
          <p className="text-6xl font-black text-gradient-primary leading-none">
            {(record?.steps ?? 0).toLocaleString()}
          </p>
          <p className="text-sm font-bold text-muted mt-2 tracking-wide uppercase">
            Mục tiêu của ngày: {(record?.step_goal ?? HEALTH_DEFAULTS.stepGoal).toLocaleString()} bước
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden shadow-inner">
            <div 
              className="h-full bg-gradient-to-r from-primary to-primary-mid rounded-full transition-all duration-500" 
              style={{ width: `${pct}%` }} 
            />
          </div>
          <div className="flex justify-between items-center text-xs font-bold text-muted px-0.5">
            <span>0%</span>
            <span>Đã hoàn thành {pct.toFixed(0)}%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-slate-50 pt-5">
          <Input 
            label="Số bước đi hôm nay" 
            type="number" 
            min="0" 
            value={steps} 
            onChange={e => setSteps(e.target.value)} 
          />
          <Input 
            label="Mục tiêu bước đi" 
            type="number" 
            min="1000" 
            step="500" 
            value={goal} 
            onChange={e => setGoal(e.target.value)} 
          />
        </div>

        <Button onClick={handleSave} loading={loading} className="w-full mt-2">
          Lưu dữ liệu vận động
        </Button>
      </Card>
    </div>
  )
}
