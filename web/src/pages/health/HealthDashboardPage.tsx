import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { HEALTH_DEFAULTS } from '../../config/constants'

function ProgressRing({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.min(value / max, 1)
  const r = 36, c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
      <circle cx="40" cy="40" r={r} stroke="#E2E8F0" strokeWidth="6" fill="none" />
      <circle cx="40" cy="40" r={r} stroke={color} strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" />
    </svg>
  )
}

export default function HealthDashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const today = new Date().toISOString().split('T')[0]
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }
    healthService.getRecord(today, user.id).then(r => setRecord(r.data.data)).catch(() => setRecord(null)).finally(() => setLoading(false))
  }, [user, today])

  if (loading) return <PageLoader />

  const steps = record?.steps ?? 0
  const stepGoal = record?.step_goal ?? HEALTH_DEFAULTS.stepGoal
  const water = record?.water_intake_ml ?? 0
  const waterGoal = record?.water_goal_ml ?? HEALTH_DEFAULTS.waterGoalMl

  const tiles = [
    { label: 'Bước chân', value: steps.toLocaleString(), unit: `/ ${stepGoal.toLocaleString()}`, color: '#2563EB', pct: steps / stepGoal, icon: '🚶', to: '/health/steps' },
    { label: 'Nước uống', value: `${water}`, unit: `/ ${waterGoal} ml`, color: '#06B6D4', pct: water / waterGoal, icon: '💧', to: '/health/water' },
  ]

  return (
    <div className="page-container space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Sức khỏe</h1>
          <p className="text-sm text-muted">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </div>

      {/* Progress rings */}
      <div className="grid grid-cols-2 gap-4">
        {tiles.map(t => (
          <Card key={t.to} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate(t.to)}>
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                <ProgressRing value={t.pct * 100} max={100} color={t.color} />
                <span className="absolute inset-0 flex items-center justify-center text-xl">{t.icon}</span>
              </div>
              <p className="font-bold text-ink">{t.value}</p>
              <p className="text-xs text-muted">{t.unit}</p>
              <p className="text-sm font-medium text-ink">{t.label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Quản lý thuốc', icon: '💊', to: '/health/medications', color: 'bg-tint-green' },
          { label: 'Chỉ số BMI', icon: '⚖️', to: '/health/bmi', color: 'bg-tint-yellow' },
        ].map(item => (
          <button key={item.to} onClick={() => navigate(item.to)}
            className={`${item.color} rounded-2xl p-4 flex items-center gap-3 border border-border hover:shadow-md transition-shadow`}>
            <span className="text-2xl">{item.icon}</span>
            <span className="text-sm font-medium text-ink">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Weight / height info */}
      {(record?.weight_kg || record?.height_cm) && (
        <Card>
          <div className="flex justify-around">
            {record?.weight_kg && <div className="text-center"><p className="text-2xl font-bold text-ink">{record.weight_kg}</p><p className="text-xs text-muted">kg</p></div>}
            {record?.height_cm && <div className="text-center"><p className="text-2xl font-bold text-ink">{record.height_cm}</p><p className="text-xs text-muted">cm</p></div>}
            {record?.weight_kg && record?.height_cm && (
              <div className="text-center">
                <p className="text-2xl font-bold text-ink">{(record.weight_kg / ((record.height_cm / 100) ** 2)).toFixed(1)}</p>
                <p className="text-xs text-muted">BMI</p>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
