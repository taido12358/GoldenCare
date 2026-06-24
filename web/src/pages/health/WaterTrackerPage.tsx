import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { HEALTH_DEFAULTS } from '../../config/constants'

export default function WaterTrackerPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const today = new Date().toISOString().split('T')[0]
  const [intake, setIntake] = useState(0)
  const [goal, setGoal] = useState<number>(HEALTH_DEFAULTS.waterGoalMl)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!user) return
    healthService.getRecord(today, user.id).then(r => {
      setIntake(r.data.data.water_intake_ml)
      setGoal(r.data.data.water_goal_ml)
    }).catch(() => {})
  }, [user, today])

  const add = async (ml: number) => {
    const next = Math.min(intake + ml, goal * 1.5)
    setLoading(true)
    try {
      await healthService.upsertRecord(today, { water_intake_ml: next, water_goal_ml: goal })
      setIntake(next)
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  const pct = Math.min((intake / goal) * 100, 100)
  const glasses = Math.round(intake / HEALTH_DEFAULTS.waterPortionMl)
  const goalGlasses = Math.round(goal / HEALTH_DEFAULTS.waterPortionMl)

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate('/health')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">💧 Nước uống hôm nay</h1>

      <div className="bg-surface rounded-2xl border border-border p-6 space-y-5">
        <div className="text-center">
          <p className="text-5xl font-bold text-info">{intake}</p>
          <p className="text-sm text-muted mt-1">/ {goal} ml · {glasses}/{goalGlasses} ly</p>
        </div>

        <div className="w-full bg-border rounded-full h-4 overflow-hidden">
          <div className="h-full bg-info rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-sm text-center text-muted">{pct.toFixed(0)}% mục tiêu hàng ngày</p>

        {/* Glass icons */}
        <div className="flex flex-wrap gap-2 justify-center">
          {Array.from({ length: goalGlasses }).map((_, i) => (
            <span key={i} className={`text-2xl transition-opacity ${i < glasses ? 'opacity-100' : 'opacity-20'}`}>💧</span>
          ))}
        </div>

        {/* Quick add */}
        <div>
          <p className="text-sm font-medium text-ink mb-3">Thêm nhanh</p>
          <div className="grid grid-cols-4 gap-2">
            {[150, 200, 250, 500].map(ml => (
              <Button key={ml} variant="outline" size="sm" loading={loading} onClick={() => add(ml)}>+{ml}ml</Button>
            ))}
          </div>
        </div>

        {intake > 0 && (
          <Button variant="ghost" size="sm" className="w-full text-danger" onClick={async () => {
            await healthService.upsertRecord(today, { water_intake_ml: Math.max(0, intake - HEALTH_DEFAULTS.waterPortionMl) })
            setIntake(prev => Math.max(0, prev - HEALTH_DEFAULTS.waterPortionMl))
          }}>
            Bỏ ly vừa thêm
          </Button>
        )}
      </div>
    </div>
  )
}
