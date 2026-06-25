import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { healthService, HealthRecord } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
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
    { label: 'Bước chân', value: steps.toLocaleString(), unit: `/ ${stepGoal.toLocaleString()} bước`, color: '#0d9488', pct: steps / stepGoal, icon: '🚶', to: '/health/steps' },
    { label: 'Nước uống', value: `${water}`, unit: `/ ${waterGoal} ml`, color: '#0ea5e9', pct: water / waterGoal, icon: '💧', to: '/health/water' },
  ]

  return (
    <div className="page-container space-y-8 animate-fade-in">
      <PageHeader
        variant="hero"
        icon="❤️"
        eyebrow="Chăm sóc mỗi ngày"
        title="Theo dõi Sức khỏe"
        subtitle={new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      />

      {/* Progress rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {tiles.map(t => (
          <Card 
            key={t.to} 
            hoverLift 
            className="cursor-pointer bg-white border border-border/60 hover:border-primary/20 transition-all p-6"
            onClick={() => navigate(t.to)}
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-muted uppercase tracking-wider">{t.label}</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-ink">{t.value}</span>
                  <span className="text-xs font-bold text-muted">{t.unit}</span>
                </div>
                <p className="text-xs font-bold text-primary">
                  Đã đạt {Math.min(Math.round(t.pct * 100), 100)}% mục tiêu
                </p>
              </div>
              <div className="relative flex items-center justify-center">
                <ProgressRing value={t.pct * 100} max={100} color={t.color} />
                <span className="absolute text-2xl filter drop-shadow-sm">{t.icon}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Quản lý uống thuốc', icon: '💊', to: '/health/medications', color: 'bg-tint-green border-emerald-100 hover:bg-emerald-50/50' },
          { label: 'Chỉ số cơ thể BMI', icon: '⚖️', to: '/health/bmi', color: 'bg-tint-yellow border-amber-100 hover:bg-amber-50/50' },
        ].map(item => (
          <button 
            key={item.to} 
            onClick={() => navigate(item.to)}
            className={`rounded-3xl p-5 flex items-center gap-4 border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-98 cursor-pointer ${item.color}`}
          >
            <span className="text-3xl filter drop-shadow-sm">{item.icon}</span>
            <span className="text-base font-extrabold text-ink-soft text-left leading-snug">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Weight / height info */}
      {(record?.weight_kg || record?.height_cm) && (
        <Card padding="lg" className="bg-white border border-border/60">
          <h3 className="text-sm font-extrabold text-ink-soft mb-5 flex items-center gap-1.5 uppercase tracking-wider">
            <span>📊</span> Chỉ số cơ thể gần nhất
          </h3>
          <div className="flex justify-around items-center divide-x divide-slate-100">
            {record?.weight_kg && (
              <div className="text-center w-full">
                <p className="text-3xl font-black text-ink">{record.weight_kg}</p>
                <p className="text-xs font-bold text-muted mt-1 uppercase tracking-wide">Cân nặng (kg)</p>
              </div>
            )}
            {record?.height_cm && (
              <div className="text-center w-full">
                <p className="text-3xl font-black text-ink">{record.height_cm}</p>
                <p className="text-xs font-bold text-muted mt-1 uppercase tracking-wide">Chiều cao (cm)</p>
              </div>
            )}
            {record?.weight_kg && record?.height_cm && (
              <div className="text-center w-full">
                <p className="text-3xl font-black text-primary">
                  {(record.weight_kg / ((record.height_cm / 100) ** 2)).toFixed(1)}
                </p>
                <p className="text-xs font-bold text-muted mt-1 uppercase tracking-wide">Chỉ số BMI</p>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
