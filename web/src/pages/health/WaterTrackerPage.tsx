import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { healthService } from '../../services/healthService'
import { useAuthStore } from '../../store/useAuthStore'
import { Button } from '../../components/Button'
import { PageHeader } from '../../components/PageHeader'
import { HEALTH_DEFAULTS } from '../../config/constants'

export default function WaterTrackerPage() {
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
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon="💧"
        title="Nước uống hôm nay"
        subtitle="Cung cấp đủ nước để duy trì năng lượng và thanh lọc cơ thể"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
      />

      <Card padding="lg" className="bg-white space-y-6">
        <div className="text-center space-y-1">
          <p className="text-6xl font-black text-gradient-primary leading-none">{intake}</p>
          <p className="text-sm font-bold text-muted mt-2 tracking-wide uppercase">
            Mục tiêu: {goal} ml • {glasses} / {goalGlasses} cốc nước
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden shadow-inner">
            <div 
              className="h-full bg-gradient-to-r from-cyan-400 to-info rounded-full transition-all duration-500" 
              style={{ width: `${pct}%` }} 
            />
          </div>
          <div className="flex justify-between items-center text-xs font-bold text-muted px-0.5">
            <span>0%</span>
            <span>Đã hoàn thành {pct.toFixed(0)}%</span>
            <span>100%</span>
          </div>
        </div>

        {/* Cup visual icons */}
        <div className="bg-slate-50/50 p-4 rounded-2xl border border-dashed border-border/80 flex flex-wrap gap-2.5 justify-center">
          {Array.from({ length: goalGlasses }).map((_, i) => (
            <span 
              key={i} 
              className={`text-3xl transition-all duration-300 filter drop-shadow-sm ${
                i < glasses ? 'opacity-100 scale-105' : 'opacity-15 grayscale'
              }`}
            >
              🥤
            </span>
          ))}
        </div>

        {/* Quick add */}
        <div className="space-y-3">
          <label className="text-sm font-bold text-ink-soft block ml-0.5">Thêm nhanh lượng nước uống</label>
          <div className="grid grid-cols-4 gap-3">
            {[150, 200, 250, 500].map(ml => (
              <Button 
                key={ml} 
                variant="outline" 
                size="sm" 
                loading={loading} 
                onClick={() => add(ml)}
                className="hover-lift rounded-xl"
              >
                +{ml}ml
              </Button>
            ))}
          </div>
        </div>

        {intake > 0 && (
          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full text-danger border-t border-slate-50 pt-4 hover:bg-danger-light" 
            onClick={async () => {
              await healthService.upsertRecord(today, { water_intake_ml: Math.max(0, intake - HEALTH_DEFAULTS.waterPortionMl) })
              setIntake(prev => Math.max(0, prev - HEALTH_DEFAULTS.waterPortionMl))
            }}
          >
            ↩️ Hoàn tác cốc nước vừa uống
          </Button>
        )}
      </Card>
    </div>
  )
}
