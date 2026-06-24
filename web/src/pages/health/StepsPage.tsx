import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { HEALTH_DEFAULTS } from '../../config/constants'

export default function StepsPage() {
  const navigate = useNavigate()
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
    <div className="page-container max-w-xl">
      <button onClick={() => navigate('/health')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">🚶 Bước chân hôm nay</h1>

      <div className="bg-surface rounded-2xl border border-border p-6 space-y-5">
        <div className="text-center">
          <p className="text-5xl font-bold text-primary">{(record?.steps ?? 0).toLocaleString()}</p>
          <p className="text-sm text-muted mt-1">/ {(record?.step_goal ?? HEALTH_DEFAULTS.stepGoal).toLocaleString()} bước</p>
        </div>

        <div className="w-full bg-border rounded-full h-3">
          <div className="h-3 bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-sm text-center text-muted">{pct.toFixed(0)}% mục tiêu</p>

        <div className="grid grid-cols-2 gap-3">
          <Input label="Số bước" type="number" min="0" value={steps} onChange={e => setSteps(e.target.value)} />
          <Input label="Mục tiêu" type="number" min="1000" step="500" value={goal} onChange={e => setGoal(e.target.value)} />
        </div>

        <Button onClick={handleSave} loading={loading} className="w-full">Lưu dữ liệu</Button>
      </div>
    </div>
  )
}
